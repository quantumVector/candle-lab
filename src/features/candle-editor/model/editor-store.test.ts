import { expect, test, vi } from "vitest";
import { createPatternCandle } from "../../../entities/candle-pattern/model/patterns";
import { generateMarketHistory } from "../../../entities/market/model/history";
import {
  activeEditTokenAtom,
  beginEditAtom,
  candleAtom,
  candleDimensionsAtom,
  candleDirectionAtom,
  committedOpenAtom,
  committedRevisionAtom,
  createEditorStore,
  editCandleAtom,
} from "./editor-store";

const initial = { open: 10, high: 13, low: 9.5, close: 12 };
const move = { type: "move", delta: 4 } as const;
const moved = { open: 14, high: 17, low: 13.5, close: 16 };
const field = { type: "set-price", field: "open", price: 10.25 } as const;
const reset = { type: "reset" } as const;

function begin(store: ReturnType<typeof createEditorStore>) {
  const token = store.set(beginEditAtom);
  if (!token) throw new Error("Expected a new candle edit token.");
  return token;
}

test("advances the committed revision only when a gesture commits changed prices", () => {
  const store = createEditorStore(initial);
  const revisions: unknown[] = [];
  const unsubscribe = store.sub(committedRevisionAtom, () => revisions.push({
    revision: store.get(committedRevisionAtom),
    candle: store.get(candleAtom),
    token: store.get(activeEditTokenAtom),
  }));

  const cancelled = begin(store);
  store.set(editCandleAtom, { type: "update", token: cancelled, edit: move });
  store.set(editCandleAtom, { type: "cancel", token: cancelled });
  const unchanged = begin(store);
  store.set(editCandleAtom, { type: "update", token: unchanged, edit: move });
  store.set(editCandleAtom, { type: "update", token: unchanged, edit: { type: "move", delta: 0 } });
  store.set(editCandleAtom, { type: "commit", token: unchanged });

  const changed = begin(store);
  store.set(editCandleAtom, { type: "update", token: changed, edit: move });
  expect(store.get(committedRevisionAtom)).toBe(0);
  store.set(editCandleAtom, { type: "commit", token: changed });
  expect(store.set(editCandleAtom, { type: "commit", token: changed })).toBe(false);

  expect(revisions).toEqual([{ revision: 1, candle: moved, token: null }]);
  unsubscribe();
});

test("advances the revision atomically for a field edit that changes the Begin snapshot", () => {
  const store = createEditorStore(initial);
  const unchanged = begin(store);
  store.set(editCandleAtom, { type: "update", token: unchanged, edit: move });
  expect(store.set(editCandleAtom, { type: "field", edit: { ...field, price: initial.open } })).toBe(true);

  const rejected = begin(store);
  store.set(editCandleAtom, { type: "update", token: rejected, edit: move });
  expect(store.set(editCandleAtom, { type: "field", edit: { ...field, price: moved.open } })).toBe(false);
  expect(store.get(committedRevisionAtom)).toBe(0);
  expect(store.get(candleAtom)).toEqual(initial);

  const accepted = begin(store);
  store.set(editCandleAtom, { type: "update", token: accepted, edit: move });
  const observed: unknown[] = [];
  const unsubscribe = store.sub(committedRevisionAtom, () => observed.push({
    candle: store.get(candleAtom), token: store.get(activeEditTokenAtom),
  }));
  expect(store.set(editCandleAtom, { type: "field", edit: field })).toBe(true);
  expect(store.get(committedRevisionAtom)).toBe(1);
  expect(observed).toEqual([{ candle: { ...initial, open: field.price }, token: null }]);
  unsubscribe();
});

test("Reset candle advances the revision even if the prices stay equal", () => {
  const store = createEditorStore(initial);
  const otherStore = createEditorStore(initial);
  const onCandle = vi.fn();
  const unsubscribe = store.sub(candleAtom, onCandle);
  store.set(editCandleAtom, reset);
  expect(store.get(committedRevisionAtom)).toBe(1);
  expect(onCandle).not.toHaveBeenCalled();

  const token = begin(store);
  store.set(editCandleAtom, { type: "update", token, edit: move });
  store.set(editCandleAtom, reset);
  expect(store.get(committedRevisionAtom)).toBe(2);
  expect(store.get(candleAtom)).toEqual(initial);
  expect(store.get(activeEditTokenAtom)).toBeNull();
  expect(otherStore.get(committedRevisionAtom)).toBe(0);
  unsubscribe();
});

test("publishes token invalidation even when a superseding edit leaves OHLC equal", () => {
  const store = createEditorStore(initial);
  const tokens: unknown[] = [];
  const onCandle = vi.fn();
  const unsubscribeToken = store.sub(activeEditTokenAtom, () => tokens.push(store.get(activeEditTokenAtom)));
  const unsubscribeCandle = store.sub(candleAtom, onCandle);

  const first = begin(store);
  store.set(editCandleAtom, { type: "field", edit: { ...field, price: initial.open } });
  const second = begin(store);
  store.set(editCandleAtom, reset);

  expect(tokens).toEqual([first, null, second, null]);
  expect(onCandle).not.toHaveBeenCalled();
  unsubscribeToken();
  unsubscribeCandle();
});

test("validates initialization and owns its baseline independently of the caller", () => {
  const input = { ...initial };
  const store = createEditorStore(input);
  expect(store.get(candleAtom)).toEqual(initial);
  expect(() => createEditorStore({ ...initial, open: 10.1 })).toThrow(RangeError);
  input.open = 11;
  expect(store.set(editCandleAtom, { type: "field", edit: move })).toBe(true);
  expect(store.get(candleAtom)).toEqual(moved);
  expect(store.set(editCandleAtom, reset)).toBe(true);
  expect(store.get(candleAtom)).toEqual(initial);
});

test("keeps values and edit tokens isolated in independent stores", () => {
  const otherInitial = { open: -3, high: -2, low: -4, close: -3 };
  const first = createEditorStore(initial);
  const second = createEditorStore(otherInitial);
  const firstToken = begin(first);
  const secondToken = begin(second);

  expect(second.set(editCandleAtom, { type: "update", token: firstToken, edit: move })).toBe(false);
  expect(first.set(editCandleAtom, { type: "cancel", token: secondToken })).toBe(false);
  expect(first.set(editCandleAtom, { type: "update", token: firstToken, edit: move })).toBe(true);
  expect(second.get(candleAtom)).toEqual(otherInitial);
  expect(second.set(editCandleAtom, { type: "update", token: secondToken, edit: move })).toBe(true);
  expect(first.set(editCandleAtom, reset)).toBe(true);
  expect(second.get(candleAtom)).toEqual({ open: 1, high: 2, low: 0, close: 1 });
  expect(second.set(editCandleAtom, { type: "cancel", token: secondToken })).toBe(true);
  expect(second.get(candleAtom)).toEqual(otherInitial);
});

test("derives metrics from each preview and from the reset baseline", () => {
  const store = createEditorStore(initial);
  const token = begin(store);
  const directions: unknown[] = [];
  const unsubscribe = store.sub(candleDirectionAtom, () => directions.push(store.get(candleDirectionAtom)));

  expect(store.set(editCandleAtom, {
    type: "update", token, edit: { type: "resize-body", size: 0 },
  })).toBe(true);
  expect(store.get(candleDimensionsAtom)).toEqual({ bodySize: 0, upperWickLength: 1, lowerWickLength: 0.5, range: 1.5 });
  expect(store.set(editCandleAtom, reset)).toBe(true);
  expect(store.get(candleDimensionsAtom)).toEqual({ bodySize: 2, upperWickLength: 1, lowerWickLength: 0.5, range: 3.5 });
  expect(directions).toEqual(["Doji", "Bullish"]);
  unsubscribe();
});

test("publishes a real price edit and skips an equal field edit or zero-delta preview", () => {
  const store = createEditorStore(initial);
  const onCandle = vi.fn();
  const onDimensions = vi.fn();
  const onDirection = vi.fn();
  const unsubscribeCandle = store.sub(candleAtom, () => onCandle(store.get(candleAtom)));
  const unsubscribeDimensions = store.sub(candleDimensionsAtom, () => onDimensions(store.get(candleDimensionsAtom)));
  const unsubscribeDirection = store.sub(candleDirectionAtom, () => onDirection(store.get(candleDirectionAtom)));
  const setHigh = { type: "field", edit: { type: "set-price", field: "high", price: 14 } } as const;

  expect(store.set(editCandleAtom, setHigh)).toBe(true);
  expect(onCandle).toHaveBeenCalledExactlyOnceWith({ ...initial, high: 14 });
  expect(onDimensions).toHaveBeenCalledExactlyOnceWith({
    bodySize: 2, upperWickLength: 2, lowerWickLength: 0.5, range: 4.5,
  });
  expect(onDirection).not.toHaveBeenCalled();
  expect(store.get(candleDirectionAtom)).toBe("Bullish");

  expect(store.set(editCandleAtom, setHigh)).toBe(true);
  expect(onCandle).toHaveBeenCalledTimes(1);
  expect(onDimensions).toHaveBeenCalledTimes(1);
  expect(onDirection).not.toHaveBeenCalled();

  const token = begin(store);
  expect(store.set(editCandleAtom, { type: "update", token, edit: { type: "move", delta: 0 } })).toBe(true);
  expect(store.set(editCandleAtom, { type: "commit", token })).toBe(true);
  expect(onCandle).toHaveBeenCalledTimes(1);
  expect(onDimensions).toHaveBeenCalledTimes(1);
  expect(onDirection).not.toHaveBeenCalled();
  unsubscribeCandle();
  unsubscribeDimensions();
  unsubscribeDirection();
});

test("Reset stays silent after edits have already restored the original price values", () => {
  const store = createEditorStore(initial);
  const onCandle = vi.fn();
  const unsubscribe = store.sub(candleAtom, () => onCandle(store.get(candleAtom)));

  expect(store.set(editCandleAtom, { type: "field", edit: move })).toBe(true);
  expect(store.set(editCandleAtom, { type: "field", edit: { type: "move", delta: -4 } })).toBe(true);
  expect(onCandle.mock.calls).toEqual([[moved], [initial]]);
  expect(store.set(editCandleAtom, reset)).toBe(true);
  expect(onCandle.mock.calls).toEqual([[moved], [initial]]);
  unsubscribe();
});

test("edits and resets a forecast copied from immutable market history", () => {
  const history = generateMarketHistory();
  const lastBar = history.at(-1);
  if (!lastBar) throw new Error("Expected synthetic history.");
  const { open, high, low, close } = lastBar;
  const expected = { open, high, low, close };
  const store = createEditorStore(lastBar);

  expect(store.get(candleAtom)).toEqual(expected);
  expect(store.set(editCandleAtom, { type: "field", edit: move })).toBe(true);
  expect(store.get(candleAtom)).toEqual({ open: open + 4, high: high + 4, low: low + 4, close: close + 4 });
  expect(store.set(editCandleAtom, reset)).toBe(true);
  expect(store.get(candleAtom)).toEqual(expected);
  expect(history).toEqual(generateMarketHistory());
  expect(Object.isFrozen(history)).toBe(true);
  expect(history.every(Object.isFrozen)).toBe(true);
});

test("updates from Begin without accumulating deltas and commits the last preview", () => {
  const store = createEditorStore(initial);
  const token = begin(store);
  expect(store.set(beginEditAtom)).toBeNull();
  expect(store.set(editCandleAtom, { type: "update", token, edit: { type: "move", delta: 2 } })).toBe(true);
  expect(store.set(editCandleAtom, { type: "update", token, edit: move })).toBe(true);
  expect(store.get(candleAtom)).toEqual(moved);
  expect(store.set(editCandleAtom, { type: "commit", token })).toBe(true);

  expect(store.set(editCandleAtom, { type: "update", token, edit: field })).toBe(false);
  expect(store.set(editCandleAtom, { type: "cancel", token })).toBe(false);
  expect(store.set(editCandleAtom, { type: "commit", token })).toBe(false);
  expect(store.get(candleAtom)).toEqual(moved);
});

test("cancels to the candle at Begin while Reset restores the original baseline", () => {
  const store = createEditorStore(initial);
  expect(store.set(editCandleAtom, { type: "field", edit: field })).toBe(true);
  const token = begin(store);
  expect(store.set(editCandleAtom, { type: "update", token, edit: move })).toBe(true);
  expect(store.get(candleAtom)).toEqual({ ...moved, open: 14.25 });
  expect(store.set(editCandleAtom, { type: "cancel", token })).toBe(true);
  expect(store.get(candleAtom)).toEqual({ ...initial, open: 10.25 });
  expect(store.set(editCandleAtom, reset)).toBe(true);
  expect(store.get(candleAtom)).toEqual(initial);
});

test("a field commit supersedes a live preview and publishes the field value atomically", () => {
  const store = createEditorStore(initial);
  const token = begin(store);
  expect(store.set(editCandleAtom, { type: "update", token, edit: move })).toBe(true);
  const onCandle = vi.fn();
  const onDimensions = vi.fn();
  const onDirection = vi.fn();
  const unsubscribeCandle = store.sub(candleAtom, () => onCandle(store.get(candleAtom)));
  const unsubscribeDimensions = store.sub(candleDimensionsAtom, () => onDimensions(store.get(candleDimensionsAtom)));
  const unsubscribeDirection = store.sub(candleDirectionAtom, () => onDirection(store.get(candleDirectionAtom)));

  expect(store.set(editCandleAtom, {
    type: "field", edit: { type: "set-price", field: "close", price: 10 },
  })).toBe(true);
  expect(store.set(editCandleAtom, { type: "commit", token })).toBe(false);
  expect(onCandle).toHaveBeenCalledExactlyOnceWith({ ...initial, close: 10 });
  expect(onDimensions).toHaveBeenCalledExactlyOnceWith({
    bodySize: 0, upperWickLength: 3, lowerWickLength: 0.5, range: 3.5,
  });
  expect(onDirection).toHaveBeenCalledExactlyOnceWith("Doji");
  unsubscribeCandle();
  unsubscribeDimensions();
  unsubscribeDirection();
});

test("rejects a field valid only in the preview and keeps the restored candle", () => {
  const store = createEditorStore(initial);
  const token = begin(store);
  expect(store.set(editCandleAtom, { type: "update", token, edit: move })).toBe(true);
  expect(store.set(editCandleAtom, {
    type: "field", edit: { type: "set-price", field: "low", price: 12.5 },
  })).toBe(false);
  expect(store.get(candleAtom)).toEqual(initial);
  expect(store.set(editCandleAtom, { type: "commit", token })).toBe(false);
});

test("Reset invalidates an active edit and its delayed update", () => {
  const store = createEditorStore(initial);
  const token = begin(store);
  expect(store.set(editCandleAtom, { type: "update", token, edit: move })).toBe(true);
  expect(store.set(editCandleAtom, reset)).toBe(true);
  expect(store.set(editCandleAtom, { type: "update", token, edit: move })).toBe(false);
  expect(store.get(candleAtom)).toEqual(initial);
});

test("a cancelled token cannot update, commit, or cancel a newer edit", () => {
  const store = createEditorStore(initial);
  const oldToken = begin(store);
  expect(store.set(editCandleAtom, { type: "update", token: oldToken, edit: move })).toBe(true);
  expect(store.set(editCandleAtom, { type: "cancel", token: oldToken })).toBe(true);
  const newToken = begin(store);
  expect(store.set(editCandleAtom, { type: "update", token: newToken, edit: field })).toBe(true);

  expect(store.set(editCandleAtom, { type: "cancel", token: oldToken })).toBe(false);
  expect(store.set(editCandleAtom, { type: "commit", token: oldToken })).toBe(false);
  expect(store.set(editCandleAtom, { type: "update", token: oldToken, edit: move })).toBe(false);
  expect(store.set(editCandleAtom, { type: "commit", token: newToken })).toBe(true);
  expect(store.get(candleAtom)).toEqual({ ...initial, open: 10.25 });
});

test("an invalid update preserves the last valid preview and keeps the edit active", () => {
  const store = createEditorStore(initial);
  const token = begin(store);
  expect(store.set(editCandleAtom, { type: "update", token, edit: move })).toBe(true);
  expect(store.set(editCandleAtom, {
    type: "update", token, edit: { type: "resize-upper-wick", length: NaN },
  })).toBe(false);
  expect(store.get(candleAtom)).toEqual(moved);
  expect(store.set(editCandleAtom, { type: "update", token, edit: field })).toBe(true);
  expect(store.set(editCandleAtom, { type: "commit", token })).toBe(true);
  expect(store.get(candleAtom)).toEqual({ ...initial, open: 10.25 });
});

test("pattern application publishes consistent prices, revision and token to every subscriber", () => {
  const store = createEditorStore(initial);
  const token = begin(store);
  store.set(editCandleAtom, { type: "update", token, edit: move });
  expect(store.get(committedOpenAtom)).toBe(initial.open);
  const candle = createPatternCandle("hammer", 25);
  if (!candle) throw new Error("Expected a valid pattern.");

  const readState = () => ({
    candle: store.get(candleAtom),
    revision: store.get(committedRevisionAtom),
    token: store.get(activeEditTokenAtom),
    open: store.get(committedOpenAtom),
  });
  const subscribers = [candleAtom, committedRevisionAtom, activeEditTokenAtom, committedOpenAtom].map((atom) => {
    const listener = vi.fn(() => readState());
    const unsubscribe = store.sub(atom, listener);
    return { listener, unsubscribe };
  });
  expect(store.set(editCandleAtom, { type: "apply", candle })).toBe(true);
  for (const { listener, unsubscribe } of subscribers) {
    expect(listener).toHaveBeenCalledOnce();
    expect(listener.mock.results[0]?.value).toEqual({ candle, revision: 1, token: null, open: 25 });
    unsubscribe();
  }
  expect(store.get(candleAtom)).toBe(candle);
  expect(store.set(editCandleAtom, reset)).toBe(true);
  expect(store.get(candleAtom)).toEqual(initial);
});

test("pattern application revokes an active transaction and rejects its late commands", () => {
  const store = createEditorStore(initial);
  const token = begin(store);
  store.set(editCandleAtom, { type: "update", token, edit: move });
  const candle = createPatternCandle("doji", 25);
  if (!candle) throw new Error("Expected a valid pattern.");
  store.set(editCandleAtom, { type: "apply", candle });

  const lateUpdateAccepted = store.set(editCandleAtom, { type: "update", token, edit: move });
  expect.soft(lateUpdateAccepted).toBe(false);
  expect(store.get(candleAtom)).toBe(candle);
  expect(store.set(editCandleAtom, { type: "commit", token })).toBe(false);
  expect(store.set(editCandleAtom, { type: "cancel", token })).toBe(false);
  const currentToken = begin(store);
  expect(store.set(editCandleAtom, { type: "update", token, edit: move })).toBe(false);
  expect(store.set(editCandleAtom, { type: "commit", token })).toBe(false);
  expect(store.set(editCandleAtom, { type: "cancel", token })).toBe(false);
  expect(store.get(activeEditTokenAtom)).toBe(currentToken);
  expect(store.get(committedRevisionAtom)).toBe(1);
});

test("equal pattern application advances the revision without republishing OHLC", () => {
  const store = createEditorStore(initial);
  const candle = createPatternCandle("spinning-top", 25);
  const equal = createPatternCandle("spinning-top", 25);
  if (!candle || !equal) throw new Error("Expected valid patterns.");
  expect(store.set(editCandleAtom, { type: "apply", candle })).toBe(true);
  begin(store);
  const onCandle = vi.fn();
  const onRevision = vi.fn();
  const unsubCandle = store.sub(candleAtom, onCandle);
  const unsubRevision = store.sub(committedRevisionAtom, onRevision);

  expect(store.set(editCandleAtom, { type: "apply", candle: equal })).toBe(true);
  expect(onRevision).toHaveBeenCalledOnce();
  expect(store.get(committedRevisionAtom)).toBe(2);
  expect(store.get(candleAtom)).toBe(candle);
  expect(onCandle).not.toHaveBeenCalled();
  expect(store.get(activeEditTokenAtom)).toBeNull();
  unsubCandle();
  unsubRevision();
});

test("rejects an unvalidated pattern snapshot without disturbing the active preview", () => {
  const store = createEditorStore(initial);
  const token = begin(store);
  store.set(editCandleAtom, { type: "update", token, edit: move });
  const candle = createPatternCandle("doji", 25);
  if (!candle) throw new Error("Expected a valid pattern.");

  expect(store.set(editCandleAtom, { type: "apply", candle: structuredClone(candle) })).toBe(false);
  expect(store.get(candleAtom)).toEqual(moved);
  expect(store.get(committedRevisionAtom)).toBe(0);
  expect(store.get(activeEditTokenAtom)).toBe(token);
  expect(store.set(editCandleAtom, { type: "cancel", token })).toBe(true);
  expect(store.get(candleAtom)).toEqual(initial);
});
