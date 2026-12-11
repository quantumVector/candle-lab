"use client";

import { ChevronDown, GripVertical } from "lucide-react";
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { CANDLE_PATTERNS, type Pattern } from "@/entities/candle-pattern/model/patterns";
import type { usePatternDrag } from "./use-pattern-drag";

const focusRing = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400";

export function PatternPreview({ pattern }: { pattern: Pattern }) {
  const { bodyTicks, upperWickTicks, lowerWickTicks, direction } = pattern;
  const body = 2 * bodyTicks;
  const upper = 2 * upperWickTicks;
  const lower = 2 * lowerWickTicks;
  const top = (32 - upper - body - lower) / 2;
  const color = direction === "Bullish" ? "text-emerald-400" :
    direction === "Bearish" ? "text-rose-400" : "text-violet-400";

  return (
    <span aria-hidden="true" className={`relative block h-8 w-7 shrink-0 ${color}`} data-pattern-preview={pattern.id}>
      <span className="absolute left-1/2 w-px -translate-x-1/2 bg-current" style={{ top, height: upper + body + lower }} />
      <span className="absolute left-1/2 w-2.5 -translate-x-1/2 rounded-[1px] bg-current" style={{
        top: top + upper - (body === 0 ? 1 : 0), height: Math.max(body, 2),
      }} />
    </span>
  );
}

type PatternDrag = ReturnType<typeof usePatternDrag>;

export function PatternDragPreview({ preview }: { preview: NonNullable<PatternDrag["preview"]> }) {
  const { pattern, x, y, target, canDrop } = preview;

  return (
    <div className="pointer-events-none fixed inset-0 z-30" aria-hidden="true">
      {target && (
        <div
          data-pattern-drop={canDrop ? "ready" : "waiting"}
          className={`absolute border-2 ${canDrop ? "border-emerald-400 bg-emerald-400/10" : "border-dashed border-emerald-400/60"}`}
          style={{ left: target.left, top: target.top, width: target.width, height: target.height }}
        />
      )}
      <div
        data-pattern-ghost={pattern.id}
        className="absolute flex h-10 w-44 items-center gap-1 rounded-md border border-emerald-500/60 bg-[#172435] px-2 text-sm font-medium text-slate-100 shadow-lg"
        style={{
          left: `clamp(8px, ${x + 12}px, calc(100vw - 11.5rem))`,
          top: `clamp(8px, ${y + 14}px, calc(100dvh - 3rem))`,
        }}
      >
        <PatternPreview pattern={pattern} />
        {pattern.name}
      </div>
    </div>
  );
}

export function PatternPicker({ selected, onSelect, onApply, drag, error }: {
  selected: Pattern | null;
  onSelect: (pattern: Pattern) => void;
  onApply: (pattern: Pattern) => void;
  drag: PatternDrag;
  error: string;
}) {
  const id = useId();
  const dropdown = useRef<HTMLDivElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const activeOption = useRef<HTMLLIElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [index, setIndex] = useState(-1);
  const matches = CANDLE_PATTERNS.filter((pattern) => pattern.name.toLowerCase().includes(query.trim().toLowerCase()));
  const active = matches[index];
  const optionId = (pattern: Pattern) => `${id}-${pattern.id}`;

  const close = useCallback(() => {
    setOpen(false);
    setIndex(-1);
    setQuery("");
  }, []);

  function select(pattern: Pattern) {
    onSelect(pattern);
    close();
  }

  useEffect(() => {
    if (!open) return;
    function onOutsidePress(event: PointerEvent) {
      if (event.target instanceof Node && !dropdown.current?.contains(event.target)) close();
    }
    document.addEventListener("pointerdown", onOutsidePress, true);
    return () => document.removeEventListener("pointerdown", onOutsidePress, true);
  }, [close, open]);

  useLayoutEffect(() => close, [close]);

  useEffect(() => {
    if (open && index >= 0) activeOption.current?.scrollIntoView({ block: "nearest" });
  }, [open, index]);

  return (
    <section aria-label="Pattern library" className="border-b border-[#263548] bg-[#121e2b] px-3 py-2 sm:px-5">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-3">
        <div ref={dropdown} className="relative flex min-w-0 items-center gap-2 sm:w-84">
          <label htmlFor={id} className="shrink-0 text-xs font-medium text-slate-200">Candle pattern</label>
          <div className="relative min-w-0 flex-1">
            <input
              id={id}
              ref={search}
              type="text"
              role="combobox"
              autoComplete="off"
              aria-autocomplete="list"
              aria-expanded={open}
              aria-controls={open ? `${id}-options` : undefined}
              aria-activedescendant={open && active ? optionId(active) : undefined}
              value={query}
              placeholder="Search patterns"
              className={`h-9 w-full rounded-md border border-slate-700 bg-[#101925] pl-2.5 pr-8 text-sm text-slate-100 placeholder:text-slate-400 ${focusRing}`}
              onFocus={() => setOpen(true)}
              onClick={() => setOpen(true)}
              onBlur={close}
              onChange={(event) => {
                setOpen(true);
                setQuery(event.currentTarget.value);
                setIndex(-1);
              }}
              onKeyDown={(event) => {
                if (event.defaultPrevented || event.nativeEvent.isComposing) return;
                if (event.key === "ArrowDown" || event.key === "ArrowUp") {
                  event.preventDefault();
                  setOpen(true);
                  if (matches.length) {
                    const step = event.key === "ArrowDown" ? 1 : -1;
                    setIndex(index < 0
                      ? (step === 1 ? 0 : matches.length - 1)
                      : (index + step + matches.length) % matches.length);
                  }
                } else if (event.key === "Escape" && open) {
                  event.preventDefault();
                  close();
                } else if (event.key === "Enter" && open && (active ?? matches[0])) {
                  event.preventDefault();
                  select(active ?? matches[0]);
                }
              }}
            />
            <ChevronDown
              aria-hidden="true"
              size={15}
              className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-slate-400"
            />
          </div>
          {open && (
            <div className="absolute inset-x-0 top-full z-20 mt-1 max-h-[min(22rem,45dvh)] overflow-y-auto rounded-md border border-slate-700 bg-[#172435] p-1 shadow-xl">
              <ul id={`${id}-options`} role="listbox" aria-labelledby={id}>
                {matches.map((pattern) => (
                  <li
                    key={pattern.id}
                    id={optionId(pattern)}
                    role="option"
                    aria-selected={selected?.id === pattern.id}
                    ref={active === pattern ? activeOption : undefined}
                    className={`flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 hover:bg-slate-700 ${active === pattern ? "bg-slate-700 ring-1 ring-inset ring-emerald-400" : ""}`}
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={(event) => {
                      select(pattern);
                      if (event.nativeEvent instanceof PointerEvent && event.nativeEvent.pointerType === "touch") {
                        search.current?.blur();
                      }
                    }}
                  >
                    <PatternPreview pattern={pattern} />
                    <span>
                      <span className="block text-sm font-medium">{pattern.name}</span>
                      <span className="block text-xs text-slate-300">{pattern.description}</span>
                    </span>
                  </li>
                ))}
              </ul>
              {!matches.length && <p role="status" className="p-2 text-sm text-slate-300">No matching patterns.</p>}
            </div>
          )}
        </div>
        {selected && (
          <div className="flex min-w-0 items-center gap-2">
            <div
              role="group"
              aria-label={`Drag ${selected.name} to chart`}
              className="flex min-h-9 min-w-0 touch-none cursor-grab select-none items-center gap-0.5 rounded-md border border-dashed border-slate-500 pr-2 pl-1 text-sm text-slate-100 active:cursor-grabbing"
              onPointerDown={(event) => drag.start(event, selected)}
              onPointerMove={drag.move}
              onPointerUp={drag.end}
              onPointerCancel={drag.pointerCancel}
              onLostPointerCapture={drag.lostCapture}
            >
              <GripVertical size={14} className="shrink-0 text-slate-400" aria-hidden="true" />
              <PatternPreview pattern={selected} />
              <span className="min-w-0 break-words">
                <span className="block leading-4">{selected.name}</span>
                <span className="block text-[0.6875rem] text-slate-400">Drag to chart</span>
              </span>
            </div>
            <button
              type="button"
              className={`min-h-9 min-w-24 shrink-0 cursor-pointer rounded-md border border-emerald-700 bg-emerald-950 px-2.5 text-xs font-semibold text-emerald-100 hover:bg-emerald-900 ${focusRing}`}
              onPointerDown={(event) => {
                // A pointer activation supersedes pending price input in the Store.
                if (event.isPrimary && event.button === 0) event.preventDefault();
              }}
              onClick={() => drag.preview ? drag.cancel() : onApply(selected)}
            >
              {drag.preview ? "Cancel drag" : "Apply pattern"}
            </button>
          </div>
        )}
      </div>
      <p role="status" className={error ? "mt-1 text-xs text-amber-300" : "sr-only"}>{error}</p>
    </section>
  );
}
