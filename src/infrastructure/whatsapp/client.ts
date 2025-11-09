import axios from 'axios';

const NOTIFIER = '6592462592@c.us';
export class WhatsappClient {
    private readonly url;
    private readonly apiKey;
    constructor() {
        axios.defaults.timeout = 5000;
        this.url = process.env.WHATSAPP_API ?? 'http://whatsapp-api.whatsapp-api.svc.cluster.local:3000';
        this.apiKey = process.env.WHATSAPP_API_KEY ?? '';
    }

    async sendMessage(message: string): Promise<void> {
        const data = {
            chatId: NOTIFIER,
            reply_to: null,
            text: message,
            linkPreview: false,
            linkPreviewHighQuality: false,
            session: "default"
        };

        const headers = {
            'X-Api-Key': this.apiKey
        };

        const response = await axios.post(this.url + "/api/sendText", data, { headers });

        if (response.status != 201) {
            console.error(response.data);
        }
    }
}