import { config as dotenv } from "dotenv";
import { NatsClient } from "./infrastructure/nats/client.js";
import { MessageHandler } from "./application/handler/message-handler.js";
import EventEmitter from "events";
import { SignalService } from "./domain/service/signal-service.js";
import { OrderService } from "./domain/service/order-service.js";
import { BinanceOrderExecutor } from "./domain/adapter/executor.js";
import { OrderExecutor } from "./infrastructure/executor/executor.js";
import ccxt from "ccxt";
import { WhatsappClient } from "./infrastructure/whatsapp/client.js";
import { NotifierClient } from "./infrastructure/notification/client.js";

async function main() {
    const subject = process.env.SUBJECT ?? 'signal.>';
    dotenv();

    const notifier = new NotifierClient();

    const signalEmitter = new EventEmitter();

    const messageHandler = new MessageHandler(signalEmitter);

    const orderService = new OrderService();

    const exchange = new ccxt.binanceusdm({
        apiKey: process.env.BINANCE_API_KEY,
        secret: process.env.BINANCE_SECRET,
        options: {
            defaultType: 'future'
        },
        enableRateLimit: true,
    });

    exchange.enableDemoTrading(process.env.BINANCE_TESTNET === 'true');

    const executor: OrderExecutor = new BinanceOrderExecutor(exchange, notifier);

    await executor.initialize();

    const signalService = new SignalService(orderService, executor, signalEmitter, exchange);

    signalService.handleSignal();

    const natsClient = new NatsClient();

    await natsClient.connect();

    natsClient.startListen(subject, (err, msg) => {
        messageHandler.handle(err, msg);
    });
}

main().then(() => {"Finished"});