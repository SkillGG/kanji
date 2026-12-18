import { cn } from "cn";
import { useState } from "react";
import { containsKanji, normalizeIterationMark } from "~/lib/jp";
import { extractTags, getFullTagName, WARN_TAGS } from "~/lib/tags";
import { dedupe, toggle } from "~/lib/utils";
import { log } from "~/lib/xlog";
import type { DicEntry } from "~/server/api/routers/db";
import { JapaneseRuby } from "../../ruby";
import { RepTabs } from "./repTabs";

export type RepState = "group" | "single" | "off";

export type GroupSelection = {
  groupid: string;
  repId: number;
  meaning: number[];
  reading: number[];
  wTags: number[];
  mTags: Map<number, number[]>;
  rTags: Map<number, number[]>;
  state: RepState;
};

export function overrideWord(w: DicEntry, o?: Partial<DicEntry>): DicEntry {
  const word = {
    ...w,
    representation: dedupe(
      [...w.representation].map((q) => ({
        ...q,
        word: normalizeIterationMark(q.word),
      })),
      (a, b) => a.word === b.word,
    ),
  };

  if (!o) return { ...word };
  if (word.id !== o.id) return { ...word };

  return {
    ...word,
    reading: o.reading ?? w.reading,
    representation: o.representation ?? w.representation,
    sense: o.sense ?? w.sense,
  };
}

function WordText({ text }: { text: string }) {
  return (
    <>
      {[...text].map((q, i) =>
        !containsKanji(q) ? (
          <span key={`${text}_${q}_${i}`} className="text-orange-400">
            {q}
          </span>
        ) : (
          q
        ),
      )}
    </>
  );
}

export function GroupWordSelector({
  inDB,
  group,
  override,
  selected,
  updateSelection,
  updateOverride,
  simple,
}: {
  inDB: { word: string; reading: string[]; meaning: string[]; tag: string[] }[];
  group: DicEntry;
  override?: Record<string, Partial<DicEntry>>;
  selected: GroupSelection[];
  simple?: boolean;
  updateSelection: (sel: GroupSelection) => void;
  updateOverride: (word: Partial<DicEntry>) => void;
}) {
  const word = overrideWord(group, override?.[group.id]);

  // if (override) log("ord", override)();

  const [repIdx, setRepIdx] = useState<number>(0);

  const repSelections = word.representation.map<GroupSelection>((r, idx) => {
    const sel = selected.find((q) => q.groupid === group.id && q.repId == idx);
    return {
      groupid: group.id,
      repId: idx,
      state: sel?.state ?? "group",
      wTags: sel?.wTags ?? r.info.map((_, i) => i),
      mTags:
        sel?.mTags ??
        new Map(
          word.sense.map((s, i) => [
            i,
            [...s.pos, ...s.info].map((_, i2) => i2),
          ]),
        ),
      rTags:
        sel?.rTags ??
        new Map(word.reading.map((r, i) => [i, r.info.map((_, ix) => ix)])),
      meaning: sel?.meaning ?? [],
      reading: sel?.reading ?? [],
    };
  });

  const curRepSelections = repSelections[repIdx];
  const curRepData = word.representation[repIdx];

  if (!curRepSelections || !curRepData) return null;

  const repKey = `${word.id}_${curRepData.word}`;

  const repsInDB = word.representation.filter((f) =>
    inDB.some((db) => db.word === f.word),
  );

  const inDatabase = repsInDB.some((r) => r.word === curRepData.word);

  const selectedReps = repSelections.filter(
    (q) =>
      q.groupid === word.id &&
      q.repId === repIdx &&
      q.meaning.length > 0 &&
      q.reading.length > 0,
  );

  const isSelected = selectedReps.length > 0;

  const update = (fn: (r: GroupSelection) => GroupSelection) => {
    switch (curRepSelections.state) {
      case "group":
        for (const rs of repSelections) {
          if (rs.state === "group") updateSelection(fn(rs));
        }
      case "single":
        updateSelection(fn(curRepSelections));
      case "off":
        break;
    }
  };

  const dR = inDB
    .find((db) => db.word === curRepData.word)
    ?.reading.find((r) => r.includes("."));

  return (
    <div
      key={word.id}
      className={cn(
        `relative flex flex-1 flex-col items-stretch`,
        `min-h-8`,
        `rounded-2xl border bg-linear-to-br from-slate-950 to-slate-900`,
        `duration-150`,
        simple && "border-dashed",
        isSelected &&
          "border-yellow-400 bg-linear-to-br from-yellow-950 via-yellow-900 to-yellow-900 ring-2 ring-yellow-800",
        inDatabase &&
          "border-green-400 bg-linear-to-br from-green-950 via-green-950 to-green-900 ring-2 ring-green-800",
        repSelections.length > 1 && "ml-7",
      )}
    >
      <RepTabs
        curIdx={repIdx}
        gid={group.id}
        labelTab={
          word.representation.length > 0
            ? repsInDB.length - word.representation.length === 0
              ? ""
              : `${repsInDB.length} / ${word.representation.length}`
            : ""
        }
        reps={word.representation.map((r, i) => ({
          label:
            (repsInDB.some((db) => db.word === r.word) ? "✓" : "") + r.word,
          state: repSelections[i]?.state ?? "group",
        }))}
        setIdx={(idx) => setRepIdx(idx)}
        key={`reptab_${word.id}`}
        onTabContextMenu={(idx, e) => {
          e.preventDefault();
          const rs = repSelections[idx];

          if (rs) {
            const newState =
              idx === repIdx
                ? rs.state === "group"
                  ? "single"
                  : "group"
                : rs.state === "off"
                  ? "group"
                  : "off";
            updateSelection({
              ...rs,
              state: newState,
            });
          }
        }}
        onTabDoubleClick={(idx, e) => {
          const rs = repSelections[idx];
          const otherRs = repSelections.filter((_, i) => i !== idx);
          if (rs) {
            otherRs.forEach((r) => {
              updateSelection({ ...r, state: "off" });
            });
          }
        }}
      />
      <div
        className={cn(
          "z-10 flex min-w-0 flex-row items-start gap-2 px-6 pt-5 pb-3",
        )}
      >
        <div className="min-w-0 flex-1">
          <div
            className={cn("flex w-full min-w-0 flex-col gap-2")}
            data-group={word.id}
          >
            <div
              className={cn("relative flex min-w-0 flex-col items-start gap-3")}
            >
              {!simple && word.representation.length > 1 && (
                <button
                  className={cn(
                    `absolute top-0 right-0 cursor-pointer text-sm`,
                  )}
                  onClick={() => {
                    updateSelection({
                      ...curRepSelections,
                      state:
                        curRepSelections.state === "group" ? "single" : "group",
                    });
                  }}
                >
                  {curRepSelections.state === "group" ? "🔗" : "⛓️‍💥"}
                </button>
              )}

              <div className="flex w-full gap-5 text-xl font-extrabold tracking-tight text-nowrap text-slate-50">
                <span>
                  {dR ? (
                    <JapaneseRuby reading={dR} text={curRepData.word} />
                  ) : (
                    <WordText text={curRepData.word} />
                  )}
                </span>
                <div className={cn(`flex h-min flex-wrap`)}>
                  {curRepData.info.flatMap(extractTags).map((tag) => {
                    const full = getFullTagName(tag);
                    const short = getFullTagName(tag, true);
                    const tg =
                      tag.length < 10 ? tag : `${tag.substring(0, 7)}...`;
                    return (
                      <span
                        key={`${repKey}_${tag}`}
                        className={cn(
                          "flex rounded bg-sky-200 px-2",
                          "shrink items-center text-center text-[0.5em] font-medium text-sky-950",
                          WARN_TAGS.includes(tg) &&
                            "border-orange-800 bg-orange-400",
                        )}
                        onContextMenu={(e) => {
                          e.preventDefault();
                          log(log.c.nyi)();
                        }}
                        title={full !== tg ? (full ?? tag) : undefined}
                      >
                        {full.length < 10
                          ? full
                          : short.length < 10
                            ? short
                            : tg}
                      </span>
                    );
                  })}
                </div>
              </div>
              <div className={cn(`flex flex-row flex-wrap items-center gap-2`)}>
                {word.reading.map((reading, idx) => {
                  const readingText = reading.reading.trim();
                  const isSelected = curRepSelections.reading.includes(idx);
                  const isInDB = inDB?.find(
                    (db) =>
                      db.reading.includes(reading.reading) &&
                      db.word === curRepData.word,
                  );
                  return (
                    <button
                      key={`wordreading_${repKey}_${readingText}`}
                      type="button"
                      className={cn(
                        "cursor-pointer rounded-lg border px-3 py-1 text-base",
                        "font-mono text-sm font-semibold shadow-sm transition-all",
                        isSelected
                          ? "border-green-500 bg-green-200 text-green-900 ring-2 ring-green-400"
                          : !isInDB
                            ? "border-sky-400 bg-white text-blue-900 hover:bg-blue-50 hover:shadow-md"
                            : "cursor-not-allowed border-gray-200 bg-gray-50 text-gray-400 opacity-70",
                        simple &&
                          "cursor-not-allowed border-gray-200 bg-gray-50 text-gray-400 opacity-70",
                      )}
                      disabled={simple || !!isInDB}
                      onClick={() => {
                        update((rs) => ({
                          ...rs,
                          reading: toggle(rs.reading, idx),
                          meaning:
                            rs.meaning.length === 0
                              ? group.sense.map((_, i) => i)
                              : rs.meaning,
                        }));
                      }}
                      title={isInDB?.reading?.join("\n")}
                    >
                      {readingText}
                      {reading.info.length > 0 && (
                        <span className={cn(`text-[10px]`)}>
                          [{reading.info.flatMap(extractTags).join(",")}]
                        </span>
                      )}
                    </button>
                  );
                })}
                {!simple && (
                  <button
                    key={`wordreading_${repKey}_new`}
                    type="button"
                    className={cn(
                      "cursor-pointer rounded-lg border px-3 py-1 text-base",
                      "font-mono text-sm font-semibold shadow-sm transition-all",
                      "border-sky-400 bg-white text-blue-900 hover:bg-blue-50 hover:shadow-md",
                    )}
                    onClick={() => {
                      const val = prompt("Add new reading!", "");
                      if (!val) return;
                      const ovr = override?.[group.id];
                      updateOverride(
                        ovr
                          ? {
                              ...ovr,
                              reading: [
                                ...(ovr?.reading ?? word.reading),
                                { reading: val, info: [] },
                              ],
                            }
                          : {
                              id: group.id,
                              reading: [
                                ...word.reading,
                                { reading: val, info: [] },
                              ],
                            },
                      );
                    }}
                  >
                    +
                  </button>
                )}
              </div>
              <div className={cn(`flex w-full flex-col items-start gap-2`)}>
                {word.sense.map((sense, idx) => {
                  const isSelected = curRepSelections.meaning.includes(idx);
                  const inDatabase = inDB.filter(
                    (db) =>
                      db.word === curRepData.word &&
                      new Set([...db.meaning, ...sense.glos]).size ===
                        db.meaning.length &&
                      db.meaning.length === sense.glos.length,
                  );
                  const isInDB = inDatabase.length > 0;

                  const rInDB = word.reading.filter((reading) =>
                    inDB?.find(
                      (db) =>
                        db.reading.includes(reading.reading) &&
                        db.word === curRepData.word,
                    ),
                  );

                  const senseTags = (
                    inDatabase[0]?.tag ?? [...sense.pos, ...sense.info]
                  ).filter((t) => !rInDB.some((rr) => rr.info.includes(t)));

                  return (
                    <button
                      key={`wordsense_${repKey}_${idx}_${sense.glos.join(",")}`}
                      onClick={() => {
                        update((rs) => ({
                          ...rs,
                          meaning: toggle(rs.meaning, idx),
                        }));
                      }}
                      className={cn(
                        "group flex w-full items-stretch justify-between gap-3 rounded-lg text-start",
                        "border px-3 py-2 text-sm transition-all select-none",
                        "border-dashed border-slate-700/80 bg-slate-900/40 text-slate-300",
                        !isInDB &&
                          "cursor-pointer hover:border-slate-500 hover:bg-slate-800/60",
                        isSelected &&
                          cn(
                            "border-solid border-amber-400 bg-amber-500/15 text-amber-50",
                            "hover:border-amber-100 hover:bg-amber-500/5",
                          ),
                        isInDB &&
                          "border-solid border-emerald-500/60 bg-emerald-950/60 text-emerald-200",
                      )}
                    >
                      <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 leading-snug">
                        {isSelected && isInDB && "*"}
                        {sense.glos.map((glos, gIdx) => (
                          <span
                            key={`wordglos_${repKey}_${idx}_${gIdx}_${glos}`}
                          >
                            {
                              <span className="text-slate-500">
                                ({gIdx + 1}.)&nbsp;
                              </span>
                            }
                            <span>{glos}</span>
                          </span>
                        ))}
                      </div>
                      {isInDB && (
                        <div className="flex shrink-0 items-center gap-1.5 font-mono text-xs">
                          <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 font-semibold text-emerald-300">
                            ✓ DB
                          </span>
                        </div>
                      )}
                      {senseTags.length > 0 && (
                        <div
                          className={cn(
                            `flex w-fit flex-wrap items-center justify-end gap-x-2 border-l border-l-white pl-2`,
                            "min-h-full",
                          )}
                        >
                          {senseTags.flatMap(extractTags).map((q) => {
                            const cut = q.length > 6;
                            const tt = q.substring(0, cut ? 3 : 6);
                            return (
                              <span
                                key={`sensetag_${repKey}_${idx}_${q}`}
                                title={getFullTagName(q)}
                                className={cn(
                                  `text-nowrap`,
                                  WARN_TAGS.includes(q) && "text-orange-500",
                                )}
                              >
                                {tt}
                                {cut ? "…" : ""}
                              </span>
                            );
                          })}
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
