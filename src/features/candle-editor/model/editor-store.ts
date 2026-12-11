import { atom, createStore, type Store } from "jotai/vanilla";
import {
  applyCandleEdit,
  candleDimensions,
  candleDirection,
  createForecastCandle,
  isForecastCandle,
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
  | { readonly type: "apply"; readonly candle: ForecastCandle }
  | { readonly type: "reset" };

type ActiveEdit = Readonly<{ token: EditToken; start: ForecastCandle }>;

const canonicalCandleAtom = atom<ForecastCandle | null>(null);
const initialCandleAtom = atom<ForecastCandle | null>(null);
const activeEditAtom = atom<ActiveEdit | null>(null);
const draftRevisionAtom = atom(0);

export const candleAtom = atom((get) => get(canonicalCandleAtom));
/** Changes after a confirmed OHLC change, explicit application, or Reset candle. */
export const committedRevisionAtom = atom((get) => get(draftRevisionAtom));
export const committedOpenAtom = atom((get) =>
  get(activeEditAtom)?.start.open ?? get(canonicalCandleAtom)?.open ?? null,
);
// Gesture resources must be released even when a superseding command publishes no OHLC.
export const activeEditTokenAtom = atom((get) => get(activeEditAtom)?.token ?? null);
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

function samePrices(first: ForecastCandle, second: ForecastCandle): boolean {
  return first.open === second.open && first.high === second.high &&
    first.low === second.low && first.close === second.close;
}

export const editCandleAtom = atom(null, (get, set, command: EditorCommand): boolean => {
  const current = get(canonicalCandleAtom);
  if (!current) return false;
  const active = get(activeEditAtom);

  const publish = (next: ForecastCandle) => {
    if (!samePrices(current, next)) set(canonicalCandleAtom, next);
  };
  const invalidateDrafts = () => set(draftRevisionAtom, (revision) => revision + 1);

  switch (command.type) {
    case "apply": {
      if (!isForecastCandle(command.candle)) return false;
      set(activeEditAtom, null);
      publish(command.candle);
      invalidateDrafts();
      return true;
    }
    case "field": {
      if (active) set(activeEditAtom, null);
      const start = active?.start ?? current;
      const next = applyCandleEdit(start, command.edit);
      publish(next ?? start);
      if (next && !samePrices(start, next)) invalidateDrafts();
      return next !== null;
    }
    case "reset": {
      const initial = get(initialCandleAtom);
      if (!initial) return false;
      set(activeEditAtom, null);
      publish(restoreForecastCandle(initial));
      invalidateDrafts();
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
      else if (!samePrices(active.start, current)) invalidateDrafts();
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
