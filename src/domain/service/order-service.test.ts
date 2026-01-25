import { OrderSide } from "../model/order.js";
import { Signal } from "../model/signal.js";
import { OrderService } from "./order-service.js";

test("generateFromSignal creates multiple orders from comma entries", () => {
    const orderService = new OrderService();
    const signal: Signal = {
        type: "signal",
        pair: "BTC/USDT",
        side: "long",
        entry: "100,110",
        stoploss: "90",
        takeprofits: ["120"],
        originalMessage: "test",
        source: "unit",
    };

    const orders = orderService.generateFromSignal(signal, "1000");

    expect(orders).toHaveLength(2);
    expect(orders[0].price).toBe(100);
    expect(orders[1].price).toBe(110);
    expect(orders[0].side).toBe(OrderSide.Buy);
});

test("generateFromSignal prefers entries array when provided", () => {
    const orderService = new OrderService();
    const signal: Signal = {
        type: "signal",
        pair: "ETH/USDT",
        side: "short",
        entry: "200",
        entries: ["210", "220"],
        stoploss: "230",
        takeprofits: ["190", "180"],
        originalMessage: "test",
        source: "unit",
    };

    const orders = orderService.generateFromSignal(signal, "1000");

    expect(orders).toHaveLength(2);
    expect(orders[0].price).toBe(210);
    expect(orders[1].price).toBe(220);
    expect(orders[0].side).toBe(OrderSide.Sell);
});
