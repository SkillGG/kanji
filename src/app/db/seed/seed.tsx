"use client";

import { cn } from "cn";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import {
  MultiDicEntryEditDialog,
  MultiKanjiEditDialog,
} from "~/app/_components/db/editDialogs";
import { PageCounter } from "~/app/_components/db/pageCounter";
import {
  GroupWordSelector,
  overrideWord,
  type GroupSelection,
} from "~/app/_components/db/seed/groupSelector";
import { OkuriganaInputDialog } from "~/app/_components/okuriganaInput";
import { Spinner } from "~/app/_components/spinnerOn";
import { useDebounce } from "~/lib/hooks";
import { containsKanji } from "~/lib/jp";
import { SEARCH_PARAMS, URLSearchParamsWithDefault } from "~/lib/searchParams";
import { dedupe, isTruthy, noop } from "~/lib/utils";
import { log } from "~/lib/xlog";
import type { DicEntry } from "~/server/api/routers/db";
import { api } from "~/trpc/react";

const PAGE_SIZE = 300;

export type Reading = {
  id: string;
  reading: string;
  tags: string[];
};

export type Sense = {
  meaning: string[];
  tags: string[];
};

export type SeedWord = {
  id: string;
  word: string;
  reading: Reading[];
  meaning: Sense;
  tags: string[];
};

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

export const Seed = () => {
  const searchParams = useSearchParams();
  const router = useRouter();

  const initialPage = Number(searchParams.get(SEARCH_PARAMS.PAGE)) || 0;

  const [showSavedPopup, setShowSavedPopup] = useState(false);
  const [wordEditOpen, setWordEditOpen] = useState(false);
  const [kanjiEditOpen, setKanjiEditOpen] = useState(false);
  const [okuriganaEditOpen, setOkuriganaEditOpen] = useState(false);

  const [page, setPage] = useState(initialPage);

  const [_search, setSearch] = useState(
    searchParams.get(SEARCH_PARAMS.QUERY) || "",
  );
  const { value: search } = useDebounce(_search, { delay: 1000 });

  useEffect(() => {
    const params = new URLSearchParamsWithDefault(searchParams);
    params.set(SEARCH_PARAMS.PAGE, page);
    params.set(SEARCH_PARAMS.QUERY, search.trim());
    router.replace(`?${params}`);
  }, [page, search]);

  const { data: seedData, isLoading: loadingSeedData } =
    api.db.getSeedData.useQuery({
      slice: [page * PAGE_SIZE, (page + 1) * PAGE_SIZE],
      search,
    });

  const { data: dbKanji, isLoading: loadingDBKanji } = api.db.getKanji.useQuery(
    { limit: Number.MAX_SAFE_INTEGER },
    {
      staleTime: 1000 * 60,
    },
  );
  const { data: dbWords, isLoading: loadingDBWords } = api.db.getWords.useQuery(
    { limit: Number.MAX_SAFE_INTEGER },
    {
      staleTime: 1000 * 60,
    },
  );

  const existingWordList = useMemo(
    () =>
      dbWords?.map((q) => ({
        word: q.word,
        reading: [...q.rawReading, ...q.reading],
        meaning: q.meaning,
      })) ?? [],
    [dbWords],
  );

  const [selections, setSelections] = useState<GroupSelection[]>([]);
  const [wordOverrides, setWordOverrides] = useState<
    Record<string, Partial<DicEntry>>
  >({});

  const selected: SeedWord[] = selections
    .filter((s) => s.state !== "off" && s.meaning.length && s.reading.length)
    .flatMap<SeedWord | undefined>((s, sId) => {
      const w = seedData?.seedData.find((w) => w.id === s.groupid);
      if (!w) return;
      const word = overrideWord(w, wordOverrides?.[w.id]);

      const rep = word.representation[s.repId];
      if (!rep) return;
      const meanings = word.sense.filter((_, i) => s.meaning.includes(i));
      const readings = word.reading.filter((_, i) => s.reading.includes(i));

      return meanings.map<SeedWord>((m) => {
        return {
          id: word.id,
          meaning: { meaning: m.glos, tags: [...m.pos, ...m.info] },
          reading: readings.map<Reading>((r, i) => ({
            reading: r.reading,
            tags: r.info,
            id: `${i}`,
          })),
          word: rep.word,
          tags: rep.info ?? [],
        };
      });
    })
    .filter(isTruthy);

  const activeGroupIds = new Set(
    selections
      .filter((s) => s.state !== "off" && s.meaning.length && s.reading.length)
      .map((s) => s.groupid),
  );
  const selectedDicEntries = (seedData?.seedData ?? [])
    .filter((w) => activeGroupIds.has(w.id))
    .map((w) => overrideWord(w, wordOverrides[w.id]));

  const missingKanji = dedupe(
    selected.flatMap((q) => [...q.word].filter((k) => containsKanji(k))),
  ).filter((z) => !dbKanji?.some((db) => db.kanji === z));

  if (missingKanji.length) log(missingKanji)();

  // if (selected.length) log(log.c.value("selected").orange, selected)();

  const { mutateAsync: seed, isPending: pendingSeeding } =
    api.db.seed.useMutation();

  const dbUtils = api.useUtils();

  const renderList = !loadingSeedData && !loadingDBKanji && !loadingDBWords;

  const [kanjiWords, kanaWords] = useMemo(() => {
    const kanjiWords: DicEntry[] = [];
    const kanaWords: DicEntry[] = [];
    for (const w of seedData?.seedData ?? []) {
      if (w.representation.some((c) => containsKanji(c.word))) {
        kanjiWords.push(w);
      } else {
        kanaWords.push(w);
      }
    }
    return [kanjiWords, kanaWords];
  }, [seedData?.seedData]);

  return (
    <div
      id="list"
      className={cn(
        "grid h-screen max-h-screen w-full grid-rows-[min-content_1fr] justify-around gap-5 overflow-x-hidden",
        "overflow-y-scroll bg-slate-900 bg-linear-to-br to-slate-950 p-4 select-none",
        !renderList && "overflow-y-hidden",
      )}
    >
      <nav
        className={cn(
          `sticky top-0 left-0 flex flex-row items-center gap-4 justify-self-center`,
          `rounded-2xl border border-slate-800 bg-slate-900/95`,
          `z-40 min-w-87.5 px-8 py-3 backdrop-blur-md`,
        )}
      >
        {showSavedPopup && (
          <div
            key="savedpopup"
            className={cn(
              "animate-fade-in-out fixed top-6 left-1/2 z-50 -translate-x-1/2",
              "rounded-lg border-2 border-emerald-400 bg-emerald-700 px-6 py-3",
              "text-white shadow-lg transition-opacity",
            )}
          >
            保存しました
          </div>
        )}
        <Link
          className={cn(
            "rounded-lg border-2 border-blue-900 bg-blue-500/50",
            "px-4 py-2 font-semibold text-blue-100 shadow-md transition-all hover:bg-blue-800",
            "cursor-pointer active:scale-95",
          )}
          href={"/db"}
          title="Go to DB page"
        >
          <span className="tracking-wider">DB</span>
        </Link>
        <PageCounter
          edit={(v) => {
            setPage(v);
          }}
          page={page}
          lengths={
            seedData?.len
              ? {
                  pageSize: PAGE_SIZE,
                  full: seedData.len,
                  curPageSize: seedData.seedData.length,
                }
              : undefined
          }
          maxPages={
            seedData?.len
              ? Math.max(0, Math.ceil(seedData.len / PAGE_SIZE) - 1)
              : undefined
          }
          nextPage={() => setPage((p) => p + 1)}
          prevPage={() => setPage((p) => p - 1)}
        />

        {!!selected.length && (
          <div
            className={cn(
              "rounded-lg",
              "hidden px-2 py-2 font-mono text-emerald-100 md:block",
            )}
          >
            {selected.length}/{seedData?.len ?? 0}
          </div>
        )}
        <button
          className={cn(
            "rounded-lg border-2 border-green-800 bg-emerald-700/50",
            "px-4 py-2 font-semibold text-emerald-100 shadow-md transition-all hover:bg-emerald-800",
            "active:scale-95",
            "cursor-pointer",
            // missingKanji.length > 0 && "border-lime-500",
            "disabled:pointer-events-none disabled:cursor-not-allowed disabled:border-slate-400",
            "disabled:bg-slate-700 disabled:text-slate-300 disabled:opacity-60",
          )}
          disabled={!renderList}
          type="button"
          onClick={async () => {
            // setOkuriganaEditOpen(true);
            // if (selectedRecords.some((t) => !okuriganaChecked.includes(t.id))) {
            //   handleOkuriugana();
            // } else if (missingKanji.length > 0) {
            //   setNewKanjiList(missingKanji);
            //   setShowKanjiDialog(true);
            // } else {
            //   handleSaveToDb([]);
            // }
          }}
        >
          保存
        </button>
        <button
          className={cn(
            "rounded-lg border-2 border-blue-800 bg-cyan-700/50",
            "px-4 py-2 font-semibold text-emerald-100 shadow-md transition-all hover:bg-cyan-800",
            "active:scale-95",
            "cursor-pointer",
            // missingKanji.length > 0 && "border-sky-500",
            "disabled:pointer-events-none disabled:cursor-not-allowed disabled:border-slate-400",
            "disabled:bg-slate-700 disabled:text-slate-300 disabled:opacity-60",
          )}
          disabled={selected.length === 0}
          type="button"
          onClick={async () => {
            setWordEditOpen(true);
          }}
        >
          編集
        </button>
        <input
          size={_search.length * 1.5 || 14}
          className={cn(
            `w-min min-w-8 rounded-xl border border-slate-800 px-2 py-2 text-white`,
            "disabled:border-gray-500 disabled:bg-gray-700/50",
          )}
          placeholder={"/(ど|こ|そ|あそ)こ/gi"}
          value={_search}
          onChange={(e) => {
            setSearch(e.target.value);
            if (e.target.value) setPage(0);
          }}
          disabled={!renderList}
        />
      </nav>
      {renderList ? (
        <>
          <MultiDicEntryEditDialog
            open={wordEditOpen}
            words={selectedDicEntries}
            onClose={() => setWordEditOpen(false)}
            onSubmit={(v) => {
              setWordOverrides((prev) => {
                const next = { ...prev };

                log(log.c.red.value("Setting overrides"), v)();

                return next;
              });
            }}
          />

          <MultiKanjiEditDialog
            open={kanjiEditOpen}
            kanjis={missingKanji.map((mk) => ({ kanji: mk, tags: [] }))}
            onClose={() => setKanjiEditOpen(false)}
            onSubmit={() => noop}
          />

          <OkuriganaInputDialog
            open={okuriganaEditOpen}
            onFinish={noop}
            updateReading={noop}
            words={selected.map((s) => ({
              id: s.word,
              word: s.word,
              reading: s.reading.map((r) => r.reading),
            }))}
            canClose
          />

          <div
            className={cn(
              `grid w-full grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3`,
            )}
          >
            {[...kanjiWords].map((group) => {
              const rep = group.representation ?? [];
              if (rep.length === 0) {
                rep.push(
                  ...group.reading.map((r) => ({
                    word: r.reading,
                    info: r.info,
                  })),
                );
              }

              // log(log.c("Word group").size(20), group)();
              return (
                <GroupWordSelector
                  key={`selector_${group.id}`}
                  group={group}
                  inDB={existingWordList.filter((xw) => {
                    return group.representation.some((r) => r.word === xw.word);
                  })}
                  override={wordOverrides}
                  updateOverride={(w) => {
                    setWordOverrides((prev) => ({ ...prev, [group.id]: w }));
                  }}
                  selected={selections}
                  updateSelection={(sel) => {
                    setSelections((ps) =>
                      !ps.some(
                        (q) => q.groupid === group.id && q.repId === sel.repId,
                      )
                        ? [...ps, sel]
                        : ps.map((old) =>
                            old.groupid === group.id && old.repId === sel.repId
                              ? sel
                              : old,
                          ),
                    );
                  }}
                />
              );
            })}
            {[...kanaWords].map((group) => {
              const rep = group.representation ?? [];
              if (rep.length === 0) {
                rep.push(
                  ...group.reading.map((r) => ({
                    word: r.reading,
                    info: r.info,
                  })),
                );
              }

              // log(log.c("Word group").size(20), group)();
              return (
                <GroupWordSelector
                  simple
                  key={`selector_${group.id}`}
                  group={group}
                  inDB={existingWordList.filter((xw) => {
                    return group.representation.some((r) => r.word === xw.word);
                  })}
                  override={{}}
                  updateOverride={noop}
                  selected={[]}
                  updateSelection={noop}
                />
              );
            })}
          </div>
        </>
      ) : (
        <div className={cn(`flex h-full w-full justify-center align-middle`)}>
          <Spinner spinnerStyle={{ className: "w-64 h-64" }} />
        </div>
      )}
    </div>
  );
};
