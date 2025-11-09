export class Order {
    id?: string;
    symbol!: string;
    price!: number;
    size!: number;
    side!: OrderSide;
    takeProfits!: number[];
    stopLoss!: number;
    originalMessage!: string;
}

export enum OrderSide {
    Buy,
    Sell
}