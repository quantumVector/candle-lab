export const PRICE_STEP = 0.25;

export type Ohlc = Readonly<{
  open: number;
  high: number;
  low: number;
  close: number;
}>;
