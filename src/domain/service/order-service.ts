import { OrderExecutor } from "../../infrastructure/executor/executor.js";
import { Order, OrderSide } from "../model/order.js";
import { Signal } from "../model/signal.js";
import Decimal from "decimal.js";

/*
    qty=∣entry_price−sl_price∣equity×risk_pct​
*/
export class OrderService {
    constructor() {}

    generateFromSignal(signal: Signal, equity: string): Order[] {
        const leverage = new Decimal(process.env.DEFAULT_LEVERAGE ?? '1.0');
        const stoploss = new Decimal(signal.stoploss);
        const entry = new Decimal(signal.entry);
        const risk_pct = new Decimal(process.env.DEFAULT_RISK ?? '0.01');
        const equityDec = new Decimal(equity).times(0.99);

        const risk = risk_pct.times(equityDec);
        const diff = entry.minus(stoploss).abs();
        
        const qty = risk.times(leverage).div(diff.times(entry));

        const notional = qty.times(entry);

        const margin = notional.div(leverage);

        const takeProfits = signal.takeprofits.map((p) => new Decimal(p).toNumber());
        
        const entryOrder: Order = {
            price: entry.toNumber(),
            size: margin.toNumber(),
            side: signal.side.toLowerCase() === "long" ? OrderSide.Buy : OrderSide.Sell,
            symbol: signal.pair,
            takeProfits: takeProfits,
            stopLoss: stoploss.toNumber(),
            originalMessage: signal.originalMessage,
        };

        return [
            entryOrder,
        ];
    }
}