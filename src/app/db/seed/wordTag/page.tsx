"use client";

import { cn } from "cn";
import { memo, useEffect, useState, type ReactNode } from "react";
import { wordTagShortcutOKD } from "~/app/_components/db/addRecords";
import { JapaneseRuby } from "~/app/_components/ruby";
import { extractTags, getFullTagName, normalizeTag } from "~/lib/tags";
import { dedupe, isTruthy, mset, toggleMultiple } from "~/lib/utils";
import { api } from "~/trpc/react";

const COMMON_TAGS: {
  name: ReactNode;
  tag: string;
}[] = [
  {
    name: <span className={cn(`text-orange-800`)}>Ｎ外</span>,
    tag: "(n0)",
  },
  { name: "N1", tag: "(n1)" },
  { name: "N2", tag: "(n2)" },
  { name: "N3", tag: "(n3)" },
  { name: "N4", tag: "(n4)" },
  { name: "N5", tag: "(n5)" },
  { name: "1 year", tag: "(g1)" },
  { name: "2 year", tag: "(g2)" },
  { name: "3 year", tag: "(g3)" },
  { name: "4 year", tag: "(g4)" },
  { name: "5 year", tag: "(g5)" },
  { name: "6 year", tag: "(g6)" },
  { name: "Gim", tag: "(jh)" },
  { name: "Lic", tag: "(hs)" },
];

const TAG_CONFLICTS = [
  // the "--" means it will not be takes under consideration in "isTagDeficit". Meaning this tag group is not required
  ["g1", "g2", "g3", "g4", "g5", "g6", "jh", "hs", "--"],
  ["n0", "n1", "n2", "n3", "n4", "n5"],
  [
    "kk0",
    "kk1",
    "kk1+",
    "kk2",
    "kk2+",
    "kk3",
    "kk4",
    "kk5",
    "kk6",
    "kk7",
    "kk8",
    "kk9",
    "kk10",
    "--",
  ],
  ["ao", "a0", "a1", "a2", "a3", "a4", "a5", "a6", "=="],
];

const isTagConflict = (tags: string[]) => {
  for (const tg of TAG_CONFLICTS) {
    if (tg.includes("==")) continue;
    const conflicts = tags.filter((t) =>
      extractTags(t).some((e) => tg.includes(e)),
    );
    if (conflicts.length > 1) return conflicts;
  }
  return false;
};

const isTagDeficit = (tags: string[]) => {
  const deficits = TAG_CONFLICTS.filter((ta, i) => {
    if (ta.includes("--")) return false;
    return ta.every((t) => !tags.map(normalizeTag).includes(normalizeTag(t)));
  });
  return deficits.length > 0
    ? deficits.map((q) => q[0]).filter(isTruthy)
    : false;
};

const WordItem = memo(
  ({
    word,
    id,
    tags,
    isDone,
    markDone,
    updateTags,
  }: {
    id: number;
    markDone: () => void;
    word: { word: string; reading: string; meaning: string[] };
    tags: string[];
    isDone: boolean;
    updateTags: (update: (p: string[]) => string[]) => void;
  }) => {
    const tagConflict = isTagConflict(tags);
    const tagDeficit = isTagDeficit(tags);

    const [ival, setIVal] = useState("");

    return (
      <div
        onClick={(e) => {
          markDone();
        }}
        className={cn(
          "flex flex-row gap-1 rounded border bg-white p-2",
          tagConflict && "border-red-400 bg-orange-500/20",
          isDone && "border-4 border-dashed border-green-300",
          tagDeficit && "bg-orange-200/10",
        )}
      >
        <div className="shrink">
          <div className="font-bold">
            <JapaneseRuby
              accent={tags}
              reading={word.reading}
              text={word.word}
              className={cn("text-nowrap")}
            />
          </div>
          <div className={cn(`text-xs`)} title={word.meaning.join("\n")}>
            {word.meaning[0]}
          </div>
        </div>
        <div className="mb-2 flex grow flex-wrap items-center justify-end-safe gap-2">
          <label
            className="flex items-center gap-1 text-sm"
            onClick={(e) => e.stopPropagation()}
          >
            <div className={cn(`flex max-w-[75%] flex-1 flex-wrap gap-2`)}>
              {tagDeficit &&
                tagDeficit.map((t) => (
                  <span
                    key={`${id}_def_${t}`}
                    className={cn(
                      `rounded-xl border border-dashed border-red-500 bg-gray-500/10 px-2 text-gray-500/50`,
                    )}
                  >
                    {COMMON_TAGS.find((x) => x.tag === `(${t})`)?.name || t}
                  </span>
                ))}
              {tags.map((ut) => (
                <span
                  key={`${id}_unc_${ut}`}
                  className={cn(
                    "rounded-xl border border-solid border-green-300 bg-green-300/10 px-2",
                    tagConflict &&
                      tagConflict.includes(ut) &&
                      "text-red-400 underline decoration-red-400",
                  )}
                  onClick={(e) => {
                    e.stopPropagation();
                    updateTags((prev) => prev.filter((t) => t !== ut));
                  }}
                  title={getFullTagName(ut)}
                >
                  {getFullTagName(ut, true) || ut}
                </span>
              ))}
            </div>
            <input
              onClick={(e) => e.stopPropagation()}
              type="text"
              className="ml-auto field-sizing-content min-w-[2em] rounded border p-1 text-xs"
              value={ival}
              onChange={({ currentTarget: { value } }) => {
                setIVal(value);
              }}
              onPaste={(e) => {
                const pasted = e.clipboardData.getData("text/plain");
                console.log("Pasted", pasted);

                if (pasted.length > 0) {
                  const taggs = pasted.split(" ");
                  console.log(taggs);
                  if (taggs.length > 1) {
                    updateTags((p) =>
                      toggleMultiple(p, taggs.map(normalizeTag)),
                    );
                    e.preventDefault();
                  }
                }
              }}
              onKeyDown={(e) => {
                const prevent = wordTagShortcutOKD((tags) =>
                  updateTags((prev) =>
                    toggleMultiple(prev, tags.map(normalizeTag)),
                  ),
                )({
                  alt: e.altKey,
                  code: e.code,
                  ctrl: e.ctrlKey,
                  caps: e.getModifierState("CapsLock"),
                  shift: e.shiftKey,
                });
                if (prevent) {
                  e.preventDefault();
                  e.stopPropagation();
                  return;
                }
                if (e.code === "Enter") {
                  updateTags((prev) => {
                    const _ntk = ival.trim();
                    if (!_ntk) return prev;
                    return toggleMultiple(
                      prev,
                      _ntk.split(" ").map(normalizeTag),
                    );
                  });
                  setIVal("");
                }
                if (e.code === "Backspace" && e.currentTarget.value === "") {
                  setIVal("");
                  updateTags((prev) => prev.slice(0, -1));
                }
                if (e.code === "Tab") {
                  markDone();
                }
              }}
            />
          </label>
        </div>
      </div>
    );
  },
  (a, b) =>
    a.id === b.id &&
    a.isDone === b.isDone &&
    a.word.word === b.word.word &&
    mset.same(a.tags, b.tags) &&
    mset.same(a.word.meaning, b.word.meaning) &&
    a.word.reading === b.word.reading,
);

export default function Home() {
  const getWords = api.db.getWords.useQuery({
    limit: 9999,
    page: 0,
  });

  const words = getWords.data;

  const [wordTags, setWordTags] = useState<
    {
      id: number;
      tag: string[];
      word: { word: string; reading: string; meaning: string[] };
    }[]
  >([]);

  useEffect(() => {
    if (!words) return;
    const sorted = words.toSorted((a, b) => {
      const aDeficit = isTagDeficit(a.tag.map((q) => q.name));
      const bDeficit = isTagDeficit(b.tag.map((q) => q.name));
      return aDeficit === bDeficit ? 0 : aDeficit ? -1 : 1;
    });
    setWordTags(
      sorted.map((q) => ({
        id: q.id,
        tag: q.tag.map((z) => z.name),
        word: {
          word: q.word,
          reading: q.reading[0] ?? "",
          meaning: q.meaning ?? [],
        },
      })),
    );
  }, [words]);

  const [done, setDone] = useState<number[]>([]);

  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (copied) {
      const st = setTimeout(() => setCopied(false), 1000);
      return () => {
        clearTimeout(st);
      };
    }
  }, [copied]);

  const utils = api.useUtils();

  const updateWords = api.db.updateWordTagsMultiple.useMutation({
    onSuccess: () => {
      setDone([]);
      setCopied(false);
      utils.db.invalidate();
    },
  });

  if (getWords.isFetching) {
    return <>Loading...</>;
  }

  if (!words) {
    return <>No kanji in the DB</>;
  }

  const save = async () => {
    const wordsWithChanges = done
      .map((z) => wordTags.find((kt) => kt.id === z))
      .filter((q) => !!q)
      .map((q) => ({ id: q.id, tag: q.tag }))
      .filter((kt) => {
        const og = words.find((k) => k.id === kt.id);
        if (!og) throw new Error(`Invalid word ${kt}`);
        let ogT = [...og.tag];
        const nT = [...kt.tag];
        if (ogT.length !== nT.length) return true;
        for (const t of nT) {
          ogT = ogT.filter((q) => q.name !== t);
        }
        return !!ogT.length;
      });

    console.log("Updating", wordsWithChanges);
    if (wordsWithChanges.length > 0) {
      await updateWords.mutateAsync(wordsWithChanges);
    }
  };

  const markDone = (id: number) => {
    setDone((prev) => {
      let v = Infinity;
      const uncheckedPrevWords: number[] = [];
      const kidx = wordTags.findIndex((z) => z.id === id);
      for (const { id: ck } of wordTags) {
        if (prev.includes(ck)) continue;
        if (wordTags.findIndex((z) => z.id === ck) < kidx)
          uncheckedPrevWords.push(ck);
      }
      return prev.includes(id)
        ? prev.filter((k, i) => {
            if (k === id) {
              v = i;
            }
            return k !== id && i < v;
          })
        : [...prev, ...uncheckedPrevWords, id];
    });
  };

  return (
    <div className="px-15 pt-4">
      <div className="fixed top-2 right-1 grid gap-2">
        <button
          onClick={() => save()}
          className="cursor-pointer rounded-xl border border-green-800 bg-green-200 px-2 py-2"
        >
          {updateWords.isPending ? "..." : "Save"}
        </button>
        <button
          onClick={async () => {
            const num = Number(prompt("How many?", `5`));
            if (!num) return;
            const sIdx = wordTags.findIndex((q) => !done.includes(q.id));
            const toCopy = wordTags
              .slice(sIdx, sIdx + num)
              .map(
                (q) => `${q.word.word}:
 [${q.word.reading}] (${q.tag.map((t) => getFullTagName(t))})
 ${q.word.meaning}`,
              )
              .join(",\n");
            setCopied(true);
            await navigator.clipboard.writeText(toCopy);
          }}
          className="cursor-pointer rounded-xl border border-cyan-800 bg-cyan-200 px-2 py-2"
        >
          {copied ? "Copied" : "Copy"}
        </button>
        <button
          className="cursor-pointer rounded-xl border border-yellow-800 bg-yellow-200 px-2 py-2"
          onClick={async () => {
            const pasted = await window.navigator.clipboard.readText();
            console.log(pasted);
            const vals = pasted.split("|").map((q) => q.trim());
            const updated: number[] = [];
            setWordTags((p) => {
              return p.map((w, i) => {
                if (i < vals.length) {
                  const taggs = vals[i]?.split(" ").map((q) => q.trim());
                  if (!taggs) return w;
                  if (taggs.length === 0) return w;
                  const cVal = {
                    ...w,
                    tag: toggleMultiple(w.tag, taggs.map(normalizeTag)),
                  };
                  updated.push(w.id);
                  return cVal;
                }
                return w;
              });
            });
            setDone((p) => dedupe([...p, ...updated]));
          }}
        >
          Paste
        </button>
      </div>
      <div className="mx-2 grid grid-cols-2 gap-2">
        {wordTags.map(({ id, tag, word }) => {
          return (
            <WordItem
              id={id}
              isDone={done.includes(id)}
              markDone={() => markDone(id)}
              tags={tag}
              updateTags={(u) => {
                setWordTags((p) => {
                  return p.map((w) =>
                    w.id === id ? { ...w, tag: u(w.tag) } : w,
                  );
                });
              }}
              word={word}
              key={`word_${id}`}
            />
          ); 
        })}
      </div>
    </div>
  );
}
