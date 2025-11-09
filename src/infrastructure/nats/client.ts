import { connect, Msg, MsgCallback, NatsConnection, Payload } from "@nats-io/transport-node";

export class NatsClient {
    private client?: NatsConnection;

    constructor() {}

    async connect() {
        this.client = await connect({servers: process.env.NATS_HOST});
    }
    
    startListen<T>(subject: string, callback: MsgCallback<Msg>) {
        this.client?.subscribe(subject, {
            callback,
        });
    }

}