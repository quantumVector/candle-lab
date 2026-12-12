"use client";

import { ChevronDown, GripVertical, Search } from "lucide-react";
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { CANDLE_PATTERNS, type Pattern } from "@/entities/candle-pattern/model/patterns";
import { candleDirectionColors } from "@/shared/ui/dashboard-theme";
import type { usePatternDrag } from "./use-pattern-drag";

export function PatternPreview({ pattern }: { pattern: Pattern }) {
  const { bodyTicks, upperWickTicks, lowerWickTicks, direction } = pattern;
  const body = 2 * bodyTicks;
  const upper = 2 * upperWickTicks;
  const lower = 2 * lowerWickTicks;
  const top = (32 - upper - body - lower) / 2;
  return (
    <span aria-hidden="true" className="relative block h-8 w-6 shrink-0" style={{ color: candleDirectionColors[direction] }} data-pattern-preview={pattern.id}>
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
          className={`absolute border-2 ${canDrop ? "border-(--dashboard-accent) bg-[#85c6ff]/10" : "border-dashed border-[#85c6ff]/60"}`}
          style={{ left: target.left, top: target.top, width: target.width, height: target.height }}
        />
      )}
      <div
        data-pattern-ghost={pattern.id}
        className="absolute flex min-h-10 w-44 items-center gap-1 rounded-md border border-(--dashboard-control-border) bg-[#182638] px-2 text-sm font-medium shadow-lg"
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
    <section aria-labelledby={`${id}-heading`} className="dashboard-panel px-3 py-3 sm:px-3.5">
      <h2 id={`${id}-heading`} className="text-[15px] font-semibold">Pattern Library</h2>
      <div className="mt-2 grid gap-2">
        <div ref={dropdown} className="relative min-w-0">
          <label htmlFor={id} className="sr-only">Candle pattern</label>
          <div className="relative">
            <Search size={15} aria-hidden="true" className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-(--dashboard-muted)" />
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
              className="dashboard-input pr-8 pl-8 placeholder:text-(--dashboard-muted)"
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
              className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-(--dashboard-muted)"
            />
          </div>
          {open && (
            <div className="absolute inset-x-0 top-full z-20 mt-1 max-h-[min(22rem,52dvh)] overflow-y-auto rounded-md border border-(--dashboard-control-border) bg-[#182638] p-1 shadow-xl">
              <ul id={`${id}-options`} role="listbox" aria-label="Candle pattern results">
                {matches.map((pattern) => (
                  <li
                    key={pattern.id}
                    id={optionId(pattern)}
                    role="option"
                    aria-selected={selected?.id === pattern.id}
                    ref={active === pattern ? activeOption : undefined}
                    className={`flex min-h-11 cursor-pointer items-center gap-2 rounded-sm px-2 py-1.5 hover:bg-[#263b51] ${active === pattern ? "bg-[#263b51] ring-1 ring-inset ring-(--dashboard-focus)" : ""}`}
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
                      <span className="block text-xs text-(--dashboard-muted)">{pattern.description}</span>
                    </span>
                  </li>
                ))}
              </ul>
              {!matches.length && <p role="status" className="p-2 text-sm text-(--dashboard-muted)">No matching patterns.</p>}
            </div>
          )}
        </div>
        <div className="flex min-w-0 items-center justify-end gap-2">
          {selected && (
            <div
              role="group"
              aria-label={`Drag ${selected.name} to chart`}
              className="flex min-h-11 min-w-0 flex-1 touch-none cursor-grab select-none items-center gap-0.5 rounded-[5px] border border-dashed border-(--dashboard-control-border) pr-2 pl-1.5 text-xs active:cursor-grabbing active:bg-[#212f41] sm:min-h-10"
              onPointerDown={(event) => drag.start(event, selected)}
              onPointerMove={drag.move}
              onPointerUp={drag.end}
              onPointerCancel={drag.pointerCancel}
              onLostPointerCapture={drag.lostCapture}
            >
              <GripVertical size={14} className="shrink-0 text-(--dashboard-muted)" aria-hidden="true" />
              <PatternPreview pattern={selected} />
              <span className="min-w-0 wrap-break-word leading-tight">
                <span className="block font-semibold">{selected.name}</span>
                <span className="block text-[11px] text-(--dashboard-muted)">Drag to chart</span>
              </span>
            </div>
          )}
          <button
            type="button"
            disabled={!selected}
            className="dashboard-button dashboard-button-primary shrink-0"
            onPointerDown={(event) => {
              // A pointer activation supersedes pending price input in the Store.
              if (event.isPrimary && event.button === 0) event.preventDefault();
            }}
            onClick={() => {
              if (drag.preview) drag.cancel();
              else if (selected) onApply(selected);
            }}
          >
            {drag.preview ? "Cancel drag" : "Apply pattern"}
          </button>
        </div>
      </div>
      <p role="status" className={error ? "mt-1 text-xs text-(--dashboard-warning)" : "sr-only"}>{error}</p>
    </section>
  );
}
