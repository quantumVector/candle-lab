import { PRICE_STEP, snapToTicks, type Ohlc } from "../../../shared/lib/ohlc";

/** An immutable OHLC snapshot created by the candle domain. */
class ForecastCandle implements Ohlc {
  static readonly #creationKey = Symbol();
  readonly #validated = true;

  private constructor(
    key: symbol,
    readonly open: number,
    readonly high: number,
    readonly low: number,
    readonly close: number,
  ) {
    if (key !== ForecastCandle.#creationKey) throw new TypeError("Use createForecastCandle to create a snapshot.");
    Object.freeze(this);
  }

  static create({ open, high, low, close }: Ohlc): ForecastCandle | null {
    const prices = {
      open: open === 0 ? 0 : open,
      high: high === 0 ? 0 : high,
      low: low === 0 ? 0 : low,
      close: close === 0 ? 0 : close,
    };
    return isValidCandle(prices) ? new ForecastCandle(
      ForecastCandle.#creationKey, prices.open, prices.high, prices.low, prices.close,
    ) : null;
  }

  static assertValidated(candle: ForecastCandle): void {
    // Generic copy APIs can preserve the static type while losing private fields.
    if (!ForecastCandle.isValidated(candle)) throw new TypeError("Expected a validated forecast candle.");
  }

  static isValidated(value: unknown): value is ForecastCandle {
    return typeof value === "object" && value !== null && #validated in value;
  }
}

export type { ForecastCandle };

export type PriceField = keyof Ohlc;
export type CandleDirection = "Bullish" | "Bearish" | "Doji";
export type CandleDimensions = Readonly<{
  bodySize: number;
  upperWickLength: number;
  lowerWickLength: number;
  range: number;
}>;

export type CandleEdit =
  | { readonly type: "set-price"; readonly field: PriceField; readonly price: number }
  | { readonly type: "move"; readonly delta: number }
  | { readonly type: "resize-body"; readonly size: number }
  | { readonly type: "resize-upper-wick"; readonly length: number }
  | { readonly type: "resize-lower-wick"; readonly length: number }
  | { readonly type: "toggle-direction" };

function toTicks({ open, high, low, close }: Ohlc): Ohlc {
  return {
    open: open / PRICE_STEP,
    high: high / PRICE_STEP,
    low: low / PRICE_STEP,
    close: close / PRICE_STEP,
  };
}

function isValidCandle(candle: Ohlc): boolean {
  if (![candle.open, candle.high, candle.low, candle.close].every(Number.isFinite)) return false;

  const { open, high, low, close } = toTicks(candle);
  return [open, high, low, close, high - low].every(Number.isSafeInteger) &&
    high >= Math.max(open, close) && low <= Math.min(open, close);
}

export function createForecastCandle(prices: Ohlc): ForecastCandle | null {
  return ForecastCandle.create(prices);
}

export function isForecastCandle(value: unknown): value is ForecastCandle {
  return ForecastCandle.isValidated(value);
}

export function restoreForecastCandle(initial: ForecastCandle): ForecastCandle {
  ForecastCandle.assertValidated(initial);
  return initial;
}

export function candleDirection(candle: ForecastCandle): CandleDirection {
  ForecastCandle.assertValidated(candle);
  const { open, close } = candle;
  if (close === open) return "Doji";
  return close > open ? "Bullish" : "Bearish";
}

export function candleDimensions(candle: ForecastCandle): CandleDimensions {
  ForecastCandle.assertValidated(candle);
  const { open, high, low, close } = candle;
  return Object.freeze({
    bodySize: Math.abs(close - open),
    upperWickLength: high - Math.max(open, close),
    lowerWickLength: Math.min(open, close) - low,
    range: high - low,
  });
}

function fromTicks({ open, high, low, close }: Ohlc): ForecastCandle | null {
  return createForecastCandle({
    open: open * PRICE_STEP,
    high: high * PRICE_STEP,
    low: low * PRICE_STEP,
    close: close * PRICE_STEP,
  });
}

function resizeBody({ open, high, low, close }: Ohlc, bodyTicks: number): ForecastCandle | null {
  const upperWick = high - Math.max(open, close);
  const lowerWick = Math.min(open, close) - low;
  const nextClose = open + (close < open ? -bodyTicks : bodyTicks);

  return fromTicks({
    open,
    high: Math.max(open, nextClose) + upperWick,
    low: Math.min(open, nextClose) - lowerWick,
    close: nextClose,
  });
}

/** Applies an edit in price units and returns null if it would produce invalid OHLC. */
export function applyCandleEdit(candle: ForecastCandle, edit: CandleEdit): ForecastCandle | null {
  ForecastCandle.assertValidated(candle);
  const ticks = toTicks(candle);
  const { open, high, low, close } = ticks;

  switch (edit.type) {
    case "set-price": {
      const price = snapToTicks(edit.price);
      return price === null ? null : fromTicks({ ...ticks, [edit.field]: price });
    }
    case "move": {
      const delta = snapToTicks(edit.delta);
      return delta === null ? null : fromTicks({
        open: open + delta,
        high: high + delta,
        low: low + delta,
        close: close + delta,
      });
    }
    case "resize-body": {
      const size = snapToTicks(edit.size);
      return size === null || edit.size < 0 ? null : resizeBody(ticks, size);
    }
    case "resize-upper-wick": {
      const length = snapToTicks(edit.length);
      return length === null || edit.length < 0 ? null :
        fromTicks({ ...ticks, high: Math.max(open, close) + length });
    }
    case "resize-lower-wick": {
      const length = snapToTicks(edit.length);
      return length === null || edit.length < 0 ? null :
        fromTicks({ ...ticks, low: Math.min(open, close) - length });
    }
    case "toggle-direction":
      return open === close ? resizeBody(ticks, 1) : fromTicks({ open: close, high, low, close: open });
  }
}
