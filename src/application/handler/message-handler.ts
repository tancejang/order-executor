import { Msg } from "@nats-io/transport-node";
import { Signal } from "../../domain/model/signal.js";
import EventEmitter from "events";

export class MessageHandler {
    constructor(private readonly signalEmitter: EventEmitter) {
    }

    handle(err: Error | null, message: Msg): void | Promise<never> {
        try {
            const data = message.json();
            const signal = data as Signal;
            this.signalEmitter.emit('signal', signal);
        } catch (e) {
            console.error(e);
        }
    }
}