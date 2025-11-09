import EventEmitter from "events";
import { OrderService } from "./order-service.js";
import { OrderExecutor } from "../../infrastructure/executor/executor.js";
import { Signal } from "../model/signal.js";
import { binanceusdm } from "ccxt";

export class SignalService {
    constructor(private readonly orderService: OrderService, private readonly orderExecutor: OrderExecutor, private readonly signalEmitter: EventEmitter, private readonly exchange: binanceusdm) {}

    handleSignal() {
        this.signalEmitter.on('signal', async(signal: Signal) => {
            const equity = await this.exchange.fetchFreeBalance();
            const freeUsdt = (equity as any)['USDT'];
            const orders = this.orderService.generateFromSignal(signal, freeUsdt ?? 0);
            await this.orderExecutor.prepareSymbol(signal.pair);

            await Promise.all(orders.map((order) => this.orderExecutor.executeOrder(order)));
        });
    }
}