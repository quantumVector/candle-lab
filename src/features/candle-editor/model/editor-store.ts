import { atom, createStore, type Store } from "jotai/vanilla";
import {
  applyCandleEdit,
  candleDimensions,
  candleDirection,
  createForecastCandle,
  restoreForecastCandle,
  type CandleEdit,
  type ForecastCandle,
} from "../../../entities/forecast-candle/model/candle";
import type { Ohlc } from "../../../shared/lib/ohlc";

export type EditToken = symbol;

export type EditorCommand =
  | { readonly type: "update"; readonly token: EditToken; readonly edit: CandleEdit }
  | { readonly type: "commit" | "cancel"; readonly token: EditToken }
  | { readonly type: "field"; readonly edit: CandleEdit }
  | { readonly type: "reset" };

type ActiveEdit = Readonly<{ token: EditToken; start: ForecastCandle }>;

const canonicalCandleAtom = atom<ForecastCandle | null>(null);
const initialCandleAtom = atom<ForecastCandle | null>(null);
const activeEditAtom = atom<ActiveEdit | null>(null);

export const candleAtom = atom((get) => get(canonicalCandleAtom));
export const candleDirectionAtom = atom((get) => {
  const candle = get(candleAtom);
  return candle && candleDirection(candle);
});
export const candleDimensionsAtom = atom((get) => {
  const candle = get(candleAtom);
  return candle && candleDimensions(candle);
});

export const beginEditAtom = atom(null, (get, set): EditToken | null => {
  const start = get(canonicalCandleAtom);
  if (!start || get(activeEditAtom)) return null;

  const token = Symbol("candle edit");
  set(activeEditAtom, { token, start });
  return token;
});

export const editCandleAtom = atom(null, (get, set, command: EditorCommand): boolean => {
  const current = get(canonicalCandleAtom);
  if (!current) return false;
  const active = get(activeEditAtom);

  const publish = (next: ForecastCandle) => {
    if (current.open !== next.open || current.high !== next.high ||
        current.low !== next.low || current.close !== next.close) {
      set(canonicalCandleAtom, next);
    }
  };

  switch (command.type) {
    case "field": {
      if (active) set(activeEditAtom, null);
      const start = active?.start ?? current;
      const next = applyCandleEdit(start, command.edit);
      publish(next ?? start);
      return next !== null;
    }
    case "reset": {
      const initial = get(initialCandleAtom);
      if (!initial) return false;
      set(activeEditAtom, null);
      publish(restoreForecastCandle(initial));
      return true;
    }
    case "update": {
      if (!active || active.token !== command.token) return false;
      const next = applyCandleEdit(active.start, command.edit);
      if (!next) return false;
      publish(next);
      return true;
    }
    case "commit":
    case "cancel":
      if (!active || active.token !== command.token) return false;
      set(activeEditAtom, null);
      if (command.type === "cancel") publish(active.start);
      return true;
  }
});

export function createEditorStore(initial: Ohlc): Store {
  const candle = createForecastCandle(initial);
  if (!candle) throw new RangeError("Editor requires a valid quarter-point OHLC baseline.");

  const store = createStore();
  store.set(initialCandleAtom, candle);
  store.set(canonicalCandleAtom, candle);
  return store;
}
