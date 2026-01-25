import { Order, OrderSide } from "../model/order.js";
import { Signal } from "../model/signal.js";
import Decimal from "decimal.js";

/*
    qty=∣entry_price−sl_price∣equity×risk_pct​
*/
export class OrderService {
    constructor() {}

    private resolveEntries(signal: Signal): decimal.Decimal[] {
        const explicitEntries = (signal.entries ?? [])
            .map((entry) => entry.trim())
            .filter((entry) => entry.length > 0);

        if (explicitEntries.length > 0) {
            return explicitEntries.map((entry) => new Decimal(entry));
        }

        const rawEntry = signal.entry;
        if (!rawEntry) {
            throw new Error("signal.entry is required when signal.entries is empty");
        }

        const parsedEntries = rawEntry
            .split(",")
            .map((entry) => entry.trim())
            .filter((entry) => entry.length > 0);

        if (parsedEntries.length === 0) {
            throw new Error("signal.entry must include at least one entry price");
        }

        return parsedEntries.map((entry) => new Decimal(entry));
    }

    generateFromSignal(signal: Signal, equity: string): Order[] {
        const leverage = new Decimal(process.env.DEFAULT_LEVERAGE ?? '1.0');
        const stoploss = new Decimal(signal.stoploss);
        const risk_pct = new Decimal(process.env.DEFAULT_RISK ?? '0.01');
        const equityDec = new Decimal(equity).times(0.99);

        const risk = risk_pct.times(equityDec);
        const entries = this.resolveEntries(signal);
        const riskPerOrder = risk.div(entries.length);
        const takeProfits = signal.takeprofits.map((p) => new Decimal(p).toNumber());
        const side = signal.side.toLowerCase() === "long" ? OrderSide.Buy : OrderSide.Sell;
        
        return entries.map((entry) => {
            const diff = entry.minus(stoploss).abs();

            const qty = riskPerOrder.times(leverage).div(diff.times(entry));
            const notional = qty.times(entry);
            const margin = notional.div(leverage);

            const entryOrder: Order = {
                price: entry.toNumber(),
                size: margin.toNumber(),
                side,
                symbol: signal.pair,
                takeProfits: takeProfits,
                stopLoss: stoploss.toNumber(),
                originalMessage: signal.originalMessage,
            };

            return entryOrder;
        });
    }
}
