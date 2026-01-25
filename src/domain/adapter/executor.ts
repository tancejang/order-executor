import { binanceusdm } from "ccxt";
import { OrderExecutor } from "../../infrastructure/executor/executor.js";
import { Order, OrderSide } from "../model/order.js";
import { NotifierClient } from "../../infrastructure/notification/client.js";

export class BinanceOrderExecutor implements OrderExecutor {
    constructor(private readonly exchange: binanceusdm, private readonly notifier: NotifierClient) {}

    async initialize(): Promise<void> {
        await this.exchange.loadMarkets();
        await this.configurePositionMode();
    }

    private isHedgeMode(): boolean {
        const mode = (process.env.DEFAULT_POSITION_MODE ?? "hedge").toLowerCase();
        return mode === "hedge" || mode === "hedged" || mode === "dual" || mode === "dualside" || mode === "dual_side";
    }

    private async configurePositionMode(): Promise<void> {
        try {
            await this.exchange.setPositionMode(this.isHedgeMode());
        } catch (e) {
            if (this.isPositionModeNoopError(e)) {
                return;
            }
            console.warn("Failed to set position mode", e);
        }
    }

    private isPositionModeNoopError(error: unknown): boolean {
        const err = error as { code?: number | string; message?: string };
        if (err?.code === -4059 || err?.code === "-4059") {
            return true;
        }
        return typeof err?.message === "string" && err.message.includes("No need to change position side");
    }

    async prepareSymbol(symbol: string): Promise<boolean> {
        try {
            const exchangeSymbol = this.exchange.symbol(symbol);
            const marginMode = process.env.DEFAULT_MARGIN_MODE ?? 'cross'
            const leverage: number = (process.env.DEFAULT_LEVERAGE ?? "1") as unknown as number;

            await this.exchange.setMarginMode(marginMode, exchangeSymbol);
            await this.exchange.setLeverage(leverage, exchangeSymbol);
            return true;
        } catch (e) {
            console.error(e);
            return false;
        }
    }

    getTpQtyRatio(length: number): number[] {
        if (length == 1) {
            return [1.0];
        } else if (length == 2) {
            return [0.5, 0.5];
        } else if (length == 3) {
            return [0.4, 0.3, 0.3];
        } else if (length == 4) {
            return [0.4, 0.3, 0.2, 0.1];
        } else if (length == 5) {
            return [0.3, 0.2, 0.2, 0.2, 0.1];
        } else if (length == 6) {
            return [0.2, 0.2, 0.2, 0.2, 0.1, 0.1];
        } {
            return [0.2, 0.2, 0.2, 0.1, 0.1, 0.1, 0.1];
        }
    }

    getTpQty(length: number, size: number, precision: number): number[] {
        const ratios = this.getTpQtyRatio(length);
        const qty = [];
        let acc = 0;

        for(let i=0;i< ratios.length-1; i++) {
            const finalQty = Number((Number(ratios[i]) * size).toPrecision(precision));
            acc += finalQty;
            qty.push(finalQty);
        }
        const remaining = size - acc;
        qty.push(remaining);
        return qty.map((q) => q);
    }

    async notify(symbol: string, entry: number, breakEven: number, side: string, size: number, stopLoss: number, takeProfits: number[], takeProfitQtys: number[], originalMessage: string): Promise<void> {
        const arrow = side.toLowerCase() === 'buy' ? '🟢' : '🔴';
        const direction = side.toLowerCase() === 'buy' ? 'LONG' : 'SHORT';
        
        // combine TP lines
        const tpLines = takeProfits.map((tp, i) => {
            const qty = takeProfitQtys[i] ?? 0;
            return `• TP${i + 1} → ${tp} (${qty})`;
        }).join('\n');

        // assemble final message
        // const messageToSendInWa =
        // `📈 *NEW SIGNAL*
        // Side: *${direction}* 
        // Entry: ${entry}
        // Size: ${size}
        // Breakeven: ${breakEven}
        // Stop Loss: ${stopLoss} 
        // Take Profits:
        // ${tpLines}

        // 🧾 *Original Message:*
        // ${originalMessage}`;

        const title = `SIGNAL ${symbol} ${direction}`;
        const message = `Side: ${direction} Entry: ${entry} size: ${size} Breakeven: ${breakEven} Stop Loss: ${stopLoss} Take Profits: ${tpLines}`;

        await this.notifier.sendMessage(title, message);
    }

    breakevenPrice(
        side: OrderSide,
        entry: number,
        feeIn = 0.0002,         // entry fee rate (maker or taker you expect) e.g. 0.0002
        feeOut = 0.0002,        // exit fee rate (maker or taker) e.g. 0.0005
        fundingRatePer8h = 0.0001,  // e.g. 0.0001 = 1 bp per 8h
        hoursHeld = 6): number {
        if (entry <= 0) throw new Error("entry must be > 0");
        if (feeIn < 0 || feeOut < 0) throw new Error("fee rates must be >= 0");

        const effectiveFundingRate = fundingRatePer8h * (hoursHeld / 8);

        // Funding you *pay* (conservative: if you would receive funding, use 0).
        const payFundingRate =
            side === OrderSide.Buy
            ? Math.max(0, effectiveFundingRate)   // longs pay if FR > 0
            : Math.max(0, -effectiveFundingRate); // shorts pay if FR < 0

        // Funding cost per 1 qty, approximated on entry notional
        const Fq = entry * payFundingRate;

        if (side === OrderSide.Buy) {
            // P = [E*(1+fIn) + Fq] / (1 - fOut)
            const denom = 1 - feeOut;
            if (denom <= 0) throw new Error("feeOut too large; (1 - feeOut) <= 0");
            return (entry * (1 + feeIn) + Fq) / denom;
        } else {
            // SHORT → net >= 0 when price <= this breakeven
            // P = [E*(1 - fIn) - Fq] / (1 + fOut)
            const denom = 1 + feeOut;
            return (entry * (1 - feeIn) - Fq) / denom;
        }
    }

    async executeOrder(order: Order): Promise<void> {
        try {
            const exchangeSymbol = this.exchange.symbol(order.symbol);
            const orderSide = order.side === OrderSide.Buy ? "buy" : "sell";
            const oppSide = order.side === OrderSide.Buy ? "sell" : "buy";
            const exitReduceOnly = (process.env.EXIT_REDUCE_ONLY ?? "false").toLowerCase() === "true";
            const positionSide = this.isHedgeMode()
                ? (order.side === OrderSide.Buy ? "LONG" : "SHORT")
                : undefined;

            const precision = this.exchange.market(exchangeSymbol).precision;

            const amountPrecisionStep = precision.amount ?? 0.001;
            const amountPrecision =amountPrecisionStep < 1 ? Math.abs(Math.log10(amountPrecisionStep)) : amountPrecisionStep;

            const roundedSize = Number(order.size.toPrecision(amountPrecision));

            const tpQtys = this.getTpQty(order.takeProfits.length, roundedSize, amountPrecision);

            const breakEvenPrice = this.breakevenPrice(order.side, order.price);

            console.log(`Order to execute : entry: ${order.price} side: ${orderSide} size: ${roundedSize} stopLoss: ${order.stopLoss} takeProfits: ${order.takeProfits}, tpQtys: ${tpQtys}`);
            
            const tpReqs = order.takeProfits.map((tp, i) => {
                return this.exchange.createOrder(
                    exchangeSymbol,
                    'TAKE_PROFIT', 
                    oppSide,
                    tpQtys[i],
                    tp,
                    {
                        triggerPrice: tp,
                        workingType: 'MARK_PRICE',
                        timeInForce: 'GTC',
                        reduceOnly: exitReduceOnly,
                        ...(positionSide ? { positionSide } : {}),
                    }
                );
            });

            const reqs = [this.exchange.createOrder(
                exchangeSymbol,
                'limit',
                orderSide,
                roundedSize,
                order.price,
                { 
                    workingType: 'MARK_PRICE',
                    timeInForce: 'GTC',
                    ...(positionSide ? { positionSide } : {}),
                }
            ),
            this.exchange.createOrder(
                exchangeSymbol,
                'market',
                oppSide,
                roundedSize,
                undefined,
                {
                    stopPrice: order.stopLoss,          // trigger price
                    reduceOnly: exitReduceOnly,
                    workingType: 'MARK_PRICE',  // safer for futures; or 'CONTRACT_PRICE'
                    closePosition: false,       // keep false since you're specifying qty
                    ...(positionSide ? { positionSide } : {}),
                }
            )
            ];

            const finalReqs = [...reqs, ...tpReqs];

            await this.notify(exchangeSymbol, order.price, breakEvenPrice, orderSide, roundedSize, order.stopLoss, order.takeProfits, tpQtys, order.originalMessage);

            await Promise.all(finalReqs);
        } catch (e) {
            console.error(e);
        }
    }
}
