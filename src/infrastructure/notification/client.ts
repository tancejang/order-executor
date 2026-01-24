import axios from 'axios';

export class NotifierClient {
    private readonly url;
    constructor() {
        axios.defaults.timeout = 5000;
        this.url = 'https://api.day.app/uTXywMpg3Mgj3wztzFePRC';
    }

    async sendMessage(title: string, message: string): Promise<void> {
        const response = await axios.get(this.url + `/${title}/${message}`);

        if (response.status != 201) {
            console.error(response.data);
        }
    }
}