import Decimal from "decimal.js";

test('test', () => {
    const leverage = new Decimal(50.0);
    const stoploss = new Decimal(0.0434);
    const entry = new Decimal(0.04375);
    const equity = new Decimal(100);
    const risk_pct = new Decimal(0.05);

    const risk = risk_pct.times(equity);
    const diff = entry.minus(stoploss).abs();
    
    const qty = risk.times(leverage).div(diff.times(entry));

    const notional = qty.times(entry);

    const margin = notional.div(leverage);

    console.log(qty, notional, margin);
});