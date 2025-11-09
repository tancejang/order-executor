import { Order } from "../../domain/model/order.js";
import { Signal } from "../../domain/model/signal.js";

export interface OrderExecutor {
    initialize(): Promise<void>;
    prepareSymbol(symbol: string): Promise<boolean>;
    executeOrder(order: Order): Promise<void>;
}