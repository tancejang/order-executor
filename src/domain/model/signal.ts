export class Signal {
  type!: string;
  pair!: string;
  side!: string;
  entry!: string;
  entries?: string[];
  stoploss!: string;
  takeprofits!: string[];
  originalMessage!: string;
  source!: string;
}
