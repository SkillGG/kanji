import { cn } from "cn";
import React, { useCallback, useEffect, useRef, useState } from "react";
import type { RepState } from "./groupSelector";

const GWS_COLORS = [
  "sky",
  "emerald",
  "amber",
  "rose",
  "violet",
  "lime",
  "cyan",
  "orange",
  "fuchsia",
  "red",
] as const;
const _styles: Record<
  (typeof GWS_COLORS)[number],
  { pill: string; full: string; active: string; off: string }
> = {
  red: {
    pill: "text-red-400 border-red-500/60",
    full: "border-red-500",
    active: "bg-red-800/30 text-red-500",
    off: "border-red-500/10 border-dashed text-gray-500",
  },
  emerald: {
    pill: "text-emerald-400 border-emerald-500/60",
    full: "border-emerald-500",
    active: "bg-emerald-800/30 text-emerald-500",
    off: "border-emerald-500/10 border-dashed text-gray-500",
  },
  sky: {
    pill: "text-sky-400 border-sky-500/60",
    full: "border-sky-500",
    active: "bg-sky-800/30 text-sky-500",
    off: "border-sky-500/10 border-dashed text-gray-500",
  },
  amber: {
    pill: "text-amber-400 border-amber-500/60",
    full: "border-amber-500",
    active: "bg-amber-800/30 text-amber-500",
    off: "border-amber-500/10 border-dashed text-gray-500",
  },
  fuchsia: {
    pill: "text-fuchsia-400 border-fuchsia-500/60",
    full: "border-fuchsia-500",
    active: "bg-fuchsia-800/30 text-fuchsia-500",
    off: "border-fuchsia-500/10 border-dashed text-gray-500",
  },
  orange: {
    pill: "text-orange-400 border-orange-500/60",
    full: "border-orange-500",
    active: "bg-orange-800/30 text-orange-500",
    off: "border-orange-500/10 border-dashed text-gray-500",
  },
  violet: {
    pill: "text-violet-400 border-violet-500/60",
    full: "border-violet-500",
    active: "bg-violet-800/30 text-violet-500",
    off: "border-violet-500/10 border-dashed text-gray-500",
  },
  lime: {
    pill: "text-lime-400 border-lime-500/60",
    full: "border-lime-500",
    active: "bg-lime-800/30 text-lime-500",
    off: "border-lime-500/10 border-dashed text-gray-500",
  },
  cyan: {
    pill: "text-cyan-400 border-cyan-500/60",
    full: "border-cyan-500",
    active: "bg-cyan-800/30 text-cyan-500",
    off: "border-cyan-500/10 border-dashed text-gray-500",
  },
  rose: {
    pill: "text-rose-400 border-rose-500/60",
    full: "border-rose-500",
    active: "bg-rose-800/30 text-rose-500",
    off: "border-rose-500/10 border-dashed text-gray-500",
  },
};

export const RepTabs = ({
  gid,
  reps,
  curIdx,
  setIdx,
  onTabContextMenu,
  onTabDoubleClick,
  labelTab,
}: {
  reps: { label: string; state: RepState }[];
  gid: string;
  curIdx: number;
  labelTab?: string;
  setIdx: (idx: number) => void;
  onTabContextMenu: (
    tabIdx: number,
    e: React.MouseEvent<HTMLButtonElement, MouseEvent>,
  ) => void;
  onTabDoubleClick: (
    tabIdx: number,
    e: React.MouseEvent<HTMLButtonElement, MouseEvent>,
  ) => void;
}) => {
  const tabsRef = useRef<HTMLDivElement>(null);
  const [scrollState, setScrollState] = useState({ up: false, down: false });

  const checkOverflow = useCallback(() => {
    const el = tabsRef.current;
    if (!el) return;
    setScrollState({
      up: el.scrollTop > 2,
      down: el.scrollHeight - el.clientHeight - el.scrollTop > 2,
    });
  }, []);

  useEffect(() => {
    const el = tabsRef.current;
    if (!el) return;
    checkOverflow();
    const observer = new ResizeObserver(checkOverflow);
    observer.observe(el);
    return () => observer.disconnect();
  }, [checkOverflow, reps.length]);

  return (
    <>
      {reps.length > 1 && (
        <div
          ref={tabsRef}
          onScroll={checkOverflow}
          className={cn(
            "absolute top-3.5 -left-14 z-20 flex max-h-[calc(100%-1.9em)] flex-col",
            "no-scrollbar h-full w-14 items-end gap-1 overflow-x-hidden overflow-y-auto",
          )}
        >
          {labelTab && (
            <div
              className={cn(
                `rounded-l-xl border border-gray-500/50 pl-1 text-sm wrap-anywhere transition-all`,
                `bg-slate-900/70 text-[11px] opacity-65`,
                "w-8 cursor-pointer border-r-0 text-nowrap",
                _styles[GWS_COLORS[4] ?? "red"]?.pill,
                "text-white",
              )}
            >
              {labelTab}
            </div>
          )}
          {reps.map((rep, idx) => {
            return (
              <button
                style={{ writingMode: "vertical-rl" }}
                onContextMenu={(e) => {
                  onTabContextMenu(idx, e);
                }}
                type="button"
                key={`${gid}_repCandidate_${rep.label}`}
                className={cn(
                  `rounded-l-xl border border-gray-500/50 px-2.5 transition-all`,
                  `bg-slate-900/70 text-[11px] opacity-65`,
                  "w-6 cursor-pointer border-r-0 text-nowrap",
                  _styles[GWS_COLORS[idx] ?? "red"]?.pill,
                  "hover:w-7 hover:opacity-100",
                  rep.state === "off" && _styles[GWS_COLORS[idx] ?? "red"]?.off,
                  idx === curIdx &&
                    cn(
                      "w-8 bg-slate-950 py-1 text-xs font-bold opacity-100 hover:w-8",
                      _styles[GWS_COLORS[idx] ?? "red"]?.active,
                    ),
                )}
                onDoubleClick={(e) => {
                  if (rep.state === "off") {
                    onTabContextMenu(idx, e);
                  }
                  onTabDoubleClick(idx, e);
                  setIdx(idx);
                }}
                onClick={(e) => {
                  if (rep.state === "off") {
                    onTabContextMenu(idx, e);
                  }
                  setIdx(idx);
                }}
              >
                {rep.label}
              </button>
            );
          })}
        </div>
      )}

      {scrollState.up && (
        <button
          type="button"
          onClick={() =>
            tabsRef.current?.scrollBy({
              top: -120,
              behavior: "smooth",
            })
          }
          className={cn(
            "absolute -top-2.5 -left-6 z-10 flex h-6 w-6",
            "cursor-pointer items-center justify-center rounded-t-lg",
            "border border-b-0 border-slate-700 bg-slate-900/95 text-xs",
            "font-bold text-slate-200",
            "font-mono hover:bg-slate-800",
          )}
          title="Previous representations"
        >
          ^
        </button>
      )}
      {scrollState.down && (
        <button
          type="button"
          onClick={() =>
            tabsRef.current?.scrollBy({
              top: 120,
              behavior: "smooth",
            })
          }
          className={cn(
            "absolute -bottom-2 -left-6 z-10 flex h-6 w-6",
            "cursor-pointer items-center justify-center rounded-t-lg",
            "border border-b-0 border-slate-700 bg-slate-900/95 text-xs",
            "font-bold text-slate-200",
            "font-mono hover:bg-slate-800",
            "rotate-180",
          )}
          title="More representations"
        >
          ^
        </button>
      )}
    </>
  );
};
