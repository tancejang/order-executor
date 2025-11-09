export class Signal {
  type!: string;
  pair!: string;
  side!: string;
  entry!: string;
  stoploss!: string;
  takeprofits!: string[];
  confidence?: number;
  originalMessage!: string;
  source!: string;
}