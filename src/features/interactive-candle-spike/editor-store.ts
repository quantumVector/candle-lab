import { atom, createStore } from "jotai";
import { dragCandle, editPrice, PRICE_FIELDS, type Candle, type DragTarget, type PriceField } from "./candle";
import { initialCandle } from "./history";

type Edit =
  | { type: "field"; field: PriceField; value: number }
  | { type: "drag"; start: Candle; target: DragTarget; delta: number }
  | { type: "cancel"; start: Candle };

const canonicalCandle = atom(initialCandle);
export const candleAtom = atom((get) => get(canonicalCandle));
export const cancelChartDragAtom = atom<(() => void) | null>(null);

export const editCandleAtom = atom(null, (get, set, edit: Edit): boolean => {
  if (edit.type === "field") get(cancelChartDragAtom)?.();

  const current = get(canonicalCandle);
  let next: Candle | null;

  switch (edit.type) {
    case "field":
      next = editPrice(current, edit.field, edit.value);
      break;
    case "drag":
      next = dragCandle(edit.start, edit.target, edit.delta);
      break;
    case "cancel":
      next = edit.start;
      break;
  }

  if (!next) return false;
  const validCandle = next;
  if (PRICE_FIELDS.some((field) => current[field] !== validCandle[field])) {
    set(canonicalCandle, validCandle);
  }
  return true;
});

export type EditorStore = ReturnType<typeof createStore>;
