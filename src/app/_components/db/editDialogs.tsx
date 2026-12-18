import { cn } from "cn";
import {
  Fragment,
  useEffect,
  useRef,
  useState,
  type ReactEventHandler,
  type SubmitEventHandler,
} from "react";
import type { Reading, Sense } from "~/app/db/seed/seed";
import { isTruthy, mset, noop, toggleMultiple, type Weaken } from "~/lib/utils";
import { log } from "~/lib/xlog";
import type { DicEntry } from "~/server/api/routers/db";
import { api } from "~/trpc/react";
import { Spinner, SpinnerOrText } from "../spinnerOn";
import { ArrayField, tagShortcutOKD } from "./addRecords";
import type { KanjiRecordData, WordRecordData } from "./records";

export function KanjiEditDialog({
  data,
  update,
}: {
  data: KanjiRecordData;
  update(): void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  const [onyomi, setOnyomi] = useState<string[]>(data.onyomi ?? []);
  const [kunyomi, setKunyomi] = useState<string[]>(data.kunyomi ?? []);
  const [meanings, setMeanings] = useState<string[]>(data.meaning ?? []);
  const [tags, setTags] = useState<string[]>(
    data.tags?.map(({ name }) => name) ?? [],
  );

  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (copied) {
      const tm = setTimeout(() => {
        setCopied(false);
      }, 1000);
      return () => {
        clearTimeout(tm);
      };
    }
  }, [copied]);

  const updateKanji = api.db.updateKanji.useMutation({
    onSuccess: () => {
      update();
    },
  });

  const removeKanji = api.db.removeKanji.useMutation({
    onSuccess: () => {
      update();
    },
  });

  const updateArrayField = (
    arraySetter: React.Dispatch<React.SetStateAction<string[]>>,
    index: number,
    value: string,
  ) => {
    arraySetter((prev) => prev.map((item, i) => (i === index ? value : item)));
  };

  const addArrayItem = (
    arraySetter: React.Dispatch<React.SetStateAction<string[]>>,
  ) => {
    arraySetter((prev) => [...prev, ""]);
  };

  const removeArrayItem = (
    arraySetter: React.Dispatch<React.SetStateAction<string[]>>,
    index: number,
  ) => {
    arraySetter((prev) => prev.filter((_, i) => i !== index));
  };

  return (
    <>
      <div className="absolute top-2 right-2 flex gap-1 font-medium text-slate-300 opacity-0 transition-opacity group-hover:opacity-100">
        <button
          onClick={() => {
            dialogRef.current?.showModal();
          }}
          className="cursor-pointer rounded-md bg-slate-700 px-2 py-1 text-[6.5pt] opacity-0 transition-opacity group-hover:opacity-100 hover:bg-slate-600"
        >
          変更
        </button>
        <button
          onClick={() => {
            void removeKanji.mutateAsync({ kanji: data.kanji });
          }}
          className="cursor-pointer rounded-md border border-red-700 bg-slate-700 px-2 py-1 text-[6.5pt] text-red-500 opacity-0 transition-opacity group-hover:opacity-100 hover:bg-slate-600"
        >
          x
        </button>
      </div>
      <dialog
        ref={dialogRef}
        onClick={(e) => {
          const rect = dialogRef.current?.getBoundingClientRect();
          if (!rect) return;

          const isInDialog =
            rect.top <= e.clientY &&
            e.clientY <= rect.top + rect.height &&
            rect.left <= e.clientX &&
            e.clientX <= rect.left + rect.width;

          if (!isInDialog) {
            dialogRef.current?.close();
          }
        }}
        className="m-auto w-full max-w-md rounded-xl border border-slate-600 bg-slate-800 p-6 shadow-2xl backdrop:bg-black/60 backdrop:backdrop-blur-sm"
      >
        <h2 className="mb-4 text-center text-3xl font-bold text-slate-100">
          {data.kanji}
        </h2>

        <div className="absolute top-5 right-5 flex flex-col gap-2">
          <button
            type="button"
            onClick={async () => {
              await navigator.clipboard.writeText(data.kanji);
              setCopied(true);
            }}
            className={cn(
              "rounded border border-slate-500 bg-slate-800 px-2 py-1 text-xs text-emerald-300",
              "cursor-pointer transition hover:bg-emerald-800",
            )}
            title="すべての漢字をコピー"
          >
            {copied ? "〇 コピー" : "コピー"}
          </button>
          <a
            href={`https://jisho.org/search/${encodeURIComponent(data.kanji)}%23kanji`}
            target="_blank"
            rel="noopener"
            aria-label={`Open all kanji in Jisho`}
            title="Open in Jisho.org (kanji page)"
            className={cn(
              "ml-0.5 inline-flex items-center justify-center rounded border",
              "border-blue-300 bg-blue-800 px-2 py-1 text-xs text-blue-100",
              "transition hover:bg-blue-700 active:scale-95",
            )}
          >
            Jisho
          </a>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            updateKanji.mutate({
              kanji: data.kanji,
              onyomi: onyomi.filter((r) => r !== ""),
              kunyomi: kunyomi.filter((r) => r !== ""),
              meaning: meanings.filter((r) => r !== ""),
              tags: tags.map((r) => r.trim()).filter((r) => r.length > 0),
            });
          }}
          className="space-y-4"
        >
          <ArrayField
            name="Meaning"
            value={meanings}
            onAddNew={() => addArrayItem(setMeanings)}
            onChange={(idx, v) => updateArrayField(setMeanings, idx, v)}
            onRemove={(i) => removeArrayItem(setMeanings, i)}
            placeholder="例：to kill"
            onPaste={noop}
          />

          <ArrayField
            name="Onyomi"
            value={onyomi}
            onAddNew={() => addArrayItem(setOnyomi)}
            onChange={(idx, v) => updateArrayField(setOnyomi, idx, v)}
            onRemove={(i) => removeArrayItem(setOnyomi, i)}
            placeholder="例：サツ"
            onPaste={noop}
          />

          <ArrayField
            name="Kunyomi"
            value={kunyomi}
            onAddNew={() => addArrayItem(setKunyomi)}
            onChange={(idx, v) => updateArrayField(setKunyomi, idx, v)}
            onRemove={(i) => removeArrayItem(setKunyomi, i)}
            placeholder="例：ころ.す"
            onPaste={noop}
          />

          <ArrayField
            name="タグ"
            value={tags}
            placeholder="例：(v5)"
            onChange={(idx, v) =>
              setTags((p) => p.map((el, i) => (i === idx ? v : el)))
            }
            onAddNew={() => setTags((p) => [...p, ""])}
            onRemove={(idx) => setTags((p) => p.filter((_, i) => i !== idx))}

            onKeyDown={tagShortcutOKD((tags) => {
              setTags((prev) => toggleMultiple(prev, tags));
            })}
            onPaste={noop}
          />

          <div className="flex gap-3 pt-4">
            <button
              type="button"
              onClick={() => dialogRef.current?.close()}
              className="flex-1 rounded-lg bg-slate-700 py-2 font-medium text-slate-300 hover:bg-slate-600"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={updateKanji.isPending}
              className={cn(
                "flex-1 rounded-lg bg-emerald-600 py-2 font-medium text-white hover:bg-emerald-500",
                "cursor-pointer disabled:cursor-default disabled:bg-emerald-600/50",
              )}
            >
              <SpinnerOrText
                loading={updateKanji.isPending}
                spinnerStyle={{ className: cn("text-green-500 h-7 w-7") }}
                className="flex justify-center"
                text="Save"
              />
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}

export function WordEditDialog({
  data,
  update,
}: {
  data: WordRecordData;
  update: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  const [word, setWord] = useState<{ word: string; id: number }>({ ...data });
  const [reading, setReading] = useState<string[]>(data.reading ?? []);
  const [meaning, setMeaning] = useState<string[]>(data.meaning ?? []);
  const [tags, setTags] = useState<string[]>(
    data.tags?.map(({ name }) => name) ?? [],
  );

  const updateWord = api.db.updateWord.useMutation({
    onSuccess: () => {
      dialogRef.current?.close();
      update();
    },
  });
  const removeWord = api.db.removeWord.useMutation({
    onSuccess: () => {
      update();
    },
  });

  return (
    <>
      <div className="absolute top-2 right-2 flex gap-1 font-medium text-slate-300 opacity-0 transition-opacity group-hover:opacity-100">
        <button
          onClick={() => {
            dialogRef.current?.showModal();
          }}
          className="cursor-pointer rounded-md bg-slate-700 px-2 py-1 text-[6.5pt] opacity-0 transition-opacity group-hover:opacity-100 hover:bg-slate-600"
        >
          変更
        </button>
        <button
          onClick={() => {
            void removeWord.mutateAsync({ id: word.id });
          }}
          className="cursor-pointer rounded-md border border-red-700 bg-slate-700 px-2 py-1 text-[6.5pt] text-red-500 opacity-0 transition-opacity group-hover:opacity-100 hover:bg-slate-600"
        >
          x
        </button>
      </div>

      <dialog
        ref={dialogRef}
        onClick={(e) => {
          const rect = dialogRef.current?.getBoundingClientRect();
          if (!rect) return;

          const isInDialog =
            rect.top <= e.clientY &&
            e.clientY <= rect.top + rect.height &&
            rect.left <= e.clientX &&
            e.clientX <= rect.left + rect.width;

          if (!isInDialog) {
            dialogRef.current?.close();
          }
        }}
        className="m-auto w-full max-w-md rounded-xl border border-slate-600 bg-slate-800 p-6 shadow-2xl backdrop:bg-black/60 backdrop:backdrop-blur-sm"
      >
        <h2 className="mb-4 text-xl font-bold text-slate-100">Edit Word</h2>

        <form
          onSubmit={(e) => {
            if (!e.target.checkValidity()) {
              console.warn("Invalid data");
              return;
            }
            e.preventDefault();
            updateWord.mutate({
              wordId: word.id,
              word: word.word,
              reading: reading.filter(isTruthy),
              meaning: meaning.filter(isTruthy),
              tags: tags.filter(isTruthy),
            });
          }}
          className="space-y-4"
        >
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-300">
              Word
            </label>
            <input
              type="text"
              value={word.word}
              onChange={(e) => setWord({ id: word.id, word: e.target.value })}
              placeholder="e.g. 食べる"
              className="w-full rounded-lg border border-slate-600 bg-slate-900 px-3 py-2 text-slate-100 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 focus:outline-none"
              required={true}
              minLength={1}
            />
          </div>

          <ArrayField
            name="意味"
            value={meaning}
            placeholder="例：to fall"
            onChange={(idx, v) =>
              setMeaning((p) => p.map((el, i) => (i === idx ? v : el)))
            }
            onAddNew={() => setMeaning((p) => [...p, ""])}
            onRemove={(idx) => setMeaning((p) => p.filter((_, i) => i !== idx))}
            onPaste={noop}
          />

          <ArrayField
            name="読み"
            required
            value={reading}
            placeholder="例：お.ちる"
            onChange={(idx, v) =>
              setReading((p) => p.map((el, i) => (i === idx ? v : el)))
            }
            onAddNew={() => setReading((p) => [...p, ""])}
            onRemove={(idx) => setReading((p) => p.filter((_, i) => i !== idx))}
            addInfo={
              <p className="mt-1 text-xs text-slate-500">
                各文字の読みはドットで区切って入力してください。ルビが不要な文字はドットの間を空白にしてください。
              </p>
            }
            onPaste={noop}
          />

          <ArrayField
            name="タグ"
            value={tags}
            placeholder="例：(v5)"
            onChange={(idx, v) =>
              setTags((p) => p.map((el, i) => (i === idx ? v : el)))
            }
            onAddNew={() => setTags((p) => [...p, ""])}
            onRemove={(idx) => setTags((p) => p.filter((_, i) => i !== idx))}
            onPaste={noop}
          />

          <div className="flex gap-3 pt-4">
            <button
              type="button"
              onClick={() => dialogRef.current?.close()}
              className="flex-1 rounded-lg bg-slate-700 py-2 font-medium text-slate-300 hover:bg-slate-600"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={updateWord.isPending}
              className={cn(
                "flex-1 rounded-lg bg-emerald-600 py-2 font-medium text-white hover:bg-emerald-500",
                "cursor-pointer disabled:cursor-default disabled:bg-emerald-600/50",
              )}
            >
              <SpinnerOrText
                loading={updateWord.isPending}
                spinnerStyle={{ className: cn("text-green-500 h-7 w-7") }}
                className="flex justify-center"
                text="Save"
              />
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}

export type KanjiEditData = {
  kanji: string;
  meaning: string[];
  onyomi: string[];
  kunyomi: string[];
  tags: string[];
};

export function MultiKanjiEditDialog({
  open,
  kanjis,
  onClose,
  onSubmit,
}: {
  open: boolean;
  kanjis: Weaken<KanjiEditData, "meaning" | `kunyomi` | `onyomi`>[];
  onClose: () => void;
  onSubmit: (data: (KanjiEditData | null)[]) => void;
}) {
  const [data, setData] = useState<KanjiEditData[]>([]);
  const [copiedKanji, setCopiedKanji] = useState<string | null>(null);

  const [allowForce, setAllowForce] = useState(false);

  const { mutateAsync: getKanjiData, isPending: gettingKanjiData } =
    api.db.getKanjiJishoData.useMutation();

  const updateArrayField = (
    kanji: string,
    field: Exclude<keyof KanjiEditData, "kanji">,
    idx: number,
    value: string,
  ) => {
    setData((prev) => {
      return prev.map((q) => {
        return q.kanji === kanji
          ? { ...q, [field]: q[field].map((q, i) => (i === idx ? value : q)) }
          : q;
      });
    });
  };
  const addArrayItem = (
    kanji: string,
    field: Exclude<keyof KanjiEditData, "kanji">,
    def?: string,
  ) => {
    setData((prev) => {
      return prev.map((q) =>
        q.kanji === kanji ? { ...q, [field]: [...q[field], def ?? ""] } : q,
      );
    });
  };
  const removeArrayItem = (
    kanji: string,
    field: Exclude<keyof KanjiEditData, "kanji">,
    index: number,
  ) => {
    setData((prev) =>
      prev.map((q) =>
        q.kanji === kanji
          ? { ...q, [field]: q[field].filter((_, i) => i !== index) }
          : q,
      ),
    );
  };

  useEffect(() => {
    if (open) {
      setData(
        kanjis
          .filter(
            (q, i1, a) => !a.find((z, i2) => i2 > i1 && q.kanji === z.kanji),
          )
          .map((q) => ({
            kanji: q.kanji,
            kunyomi: q.kunyomi ?? [""],
            meaning: q.meaning ?? [""],
            onyomi: q.onyomi ?? [""],
            tags: q.tags,
          })),
      );
    }
  }, [open, kanjis]);

  useEffect(() => {
    if (allowForce) {
      const timer = setTimeout(() => {
        setAllowForce(false);
      }, 3000);
      return () => {
        clearTimeout(timer);
      };
    }
  }, [allowForce]);

  if (!open) return null;
  if (!kanjis.length) return null;

  async function handleCopyKanji(kanji: string) {
    try {
      await navigator.clipboard.writeText(kanji);
      setCopiedKanji(kanji);
      setTimeout(
        () => setCopiedKanji((prev) => (prev === kanji ? null : prev)),
        1200,
      );
    } catch (e) {}
  }

  const handleSubmit: SubmitEventHandler = (e) => {
    e.preventDefault();
    onSubmit(data);
    onClose();
  };

  const handleInvalid: ReactEventHandler<HTMLFormElement> = (e) => {
    if (!allowForce) {
      setAllowForce(true);
      return;
    }
  };

  const handleForce = () => {
    const ok: (KanjiEditData | null)[] = [];
    for (const k of data) {
      if (
        (k.kunyomi.join("") + k.onyomi.join("") + k.meaning.join("")).length > 0
      )
        ok.push(k);
      else ok.push(null);
    }
    onSubmit(ok);
  };

  return (
    <div
      className="fixed top-0 left-0 z-50 flex h-screen w-screen items-center justify-center bg-black/70"
      style={{ backdropFilter: "blur(2px)" }}
    >
      <div
        className="relative max-w-[90vw] min-w-97.5 rounded-2xl border-2 border-emerald-800 bg-slate-900 p-8 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 className="mb-6 text-center text-2xl font-bold text-emerald-400">
          漢字情報変化
        </h2>
        <div className="absolute top-5 right-5 flex flex-col gap-2">
          <button
            type="button"
            onClick={() =>
              handleCopyKanji([...new Set(data.map((q) => q.kanji))].join(""))
            }
            className={cn(
              "rounded border border-slate-500 bg-slate-800 px-2 py-1 text-xs text-emerald-300",
              "cursor-pointer transition hover:bg-emerald-800",
            )}
            title="すべての漢字をコピー"
          >
            {copiedKanji === kanjis.join("") ? "〇 コピー" : "コピー"}
          </button>
          <a
            href={`https://jisho.org/search/${encodeURIComponent(kanjis.join(""))}%23kanji`}
            target="_blank"
            rel="noopener"
            aria-label={`Open all kanji in Jisho`}
            title="Open in Jisho.org (kanji page)"
            className={cn(
              "ml-0.5 inline-flex items-center justify-center rounded border",
              "border-blue-300 bg-blue-800 px-2 py-1 text-xs text-blue-100",
              "transition hover:bg-blue-700 active:scale-95",
            )}
            onContextMenu={async (e) => {
              e.preventDefault();

              // load data from jisho

              const kanjis = [...new Set(data.map((q) => q.kanji))];

              const jshoData = await getKanjiData(kanjis);

              setData((prev) =>
                prev.map((q) => {
                  const nD = jshoData.find((z) => z.kanji === q.kanji);
                  return nD
                    ? {
                        kanji: q.kanji,
                        kunyomi: nD.kunyomi,
                        meaning: nD.meaning,
                        onyomi: nD.onyomi,
                        tags: nD.tags.map((t) => t.name),
                      }
                    : q;
                }),
              );
            }}
          >
            {gettingKanjiData ? <Spinner /> : "Jisho"}
          </a>
        </div>
        <form
          onSubmit={(ev) => {
            handleSubmit(ev);
          }}
          onInvalid={(e) => {
            handleInvalid(e);
          }}
        >
          <div className="flex max-h-[60vh] flex-col gap-6 overflow-auto pb-3">
            {data.map(({ kanji, kunyomi, meaning, onyomi, tags }) => {
              return (
                <div
                  key={kanji}
                  className="flex flex-col gap-2 border-b border-slate-700 pb-4"
                >
                  <div className="flex items-center gap-3">
                    <span className="text-xl font-bold text-blue-200">
                      {kanji}
                    </span>
                    <button
                      type="button"
                      aria-label={`Copy kanji ${kanji}`}
                      title="Copy this kanji"
                      className={cn(
                        "ml-0.5 cursor-pointer rounded border border-slate-400",
                        "bg-slate-700 px-2 py-1 text-xs text-emerald-200 transition",
                        "hover:bg-emerald-800 active:scale-95",
                      )}
                      style={{ minWidth: 38 }}
                      onClick={() => handleCopyKanji(kanji)}
                    >
                      {copiedKanji === kanji ? "〇 コピー" : "コピー"}
                    </button>
                    <a
                      href={`https://jisho.org/search/${encodeURIComponent(
                        kanji,
                      )}%23kanji`}
                      target="_blank"
                      rel="noopener"
                      aria-label={`Open ${kanji} in Jisho`}
                      title="Open in Jisho.org (kanji page)"
                      className={cn(
                        "ml-0.5 inline-flex items-center justify-center rounded border",
                        "border-blue-300 bg-blue-800 px-2 py-1 text-xs text-blue-100",
                        "transition hover:bg-blue-700 active:scale-95",
                      )}
                    >
                      Jisho
                    </a>
                  </div>

                  <ArrayField
                    name="英語"
                    onAddNew={() => {
                      addArrayItem(kanji, "meaning");
                    }}
                    onChange={(idx, v) =>
                      updateArrayField(kanji, "meaning", idx, v)
                    }
                    onPaste={(i, pasted) => {
                      if (pasted.includes(",") || pasted.includes("、")) {
                        const items = pasted
                          .split(/,|、/)
                          .map((s) => s.trim())
                          .filter(Boolean);
                        if (items.length > 0) {
                          updateArrayField(kanji, "meaning", i, items[0] ?? "");
                          // Add the rest:
                          for (let idx = 1; idx < items.length; idx++) {
                            addArrayItem(kanji, "meaning", items[idx]);
                          }
                        }
                        return true;
                      }
                    }}
                    onRemove={(idx) => removeArrayItem(kanji, "meaning", idx)}
                    value={meaning}
                    placeholder="例： open"
                    required
                  />

                  <ArrayField
                    name="音読み"
                    onAddNew={() => {
                      addArrayItem(kanji, "onyomi");
                    }}
                    onChange={(idx, v) =>
                      updateArrayField(kanji, "onyomi", idx, v)
                    }
                    onPaste={(i, pasted) => {
                      if (pasted.includes(",") || pasted.includes("、")) {
                        const items = pasted
                          .split(/,|、/)
                          .map((s) => s.trim())
                          .filter(Boolean);
                        if (items.length > 0) {
                          updateArrayField(kanji, "onyomi", i, items[0] ?? "");
                          // Add the rest:
                          for (let idx = 1; idx < items.length; idx++) {
                            addArrayItem(kanji, "onyomi", items[idx]);
                          }
                        }
                        return true;
                      }
                    }}
                    onRemove={(idx) => removeArrayItem(kanji, "onyomi", idx)}
                    value={onyomi}
                    placeholder="例：クウ"
                    required
                  />

                  <ArrayField
                    name="訓読み"
                    onAddNew={() => {
                      addArrayItem(kanji, "kunyomi");
                    }}
                    onChange={(idx, v) =>
                      updateArrayField(kanji, "kunyomi", idx, v)
                    }
                    onPaste={(i, pasted) => {
                      if (pasted.includes(",") || pasted.includes("、")) {
                        const items = pasted
                          .split(/,|、/)
                          .map((s) => s.trim())
                          .filter(Boolean);
                        if (items.length > 0) {
                          updateArrayField(kanji, "kunyomi", i, items[0] ?? "");
                          // Add the rest:
                          for (let idx = 1; idx < items.length; idx++) {
                            addArrayItem(kanji, "kunyomi", items[idx]);
                          }
                        }
                        return true;
                      }
                    }}
                    onRemove={(idx) => removeArrayItem(kanji, "kunyomi", idx)}
                    value={kunyomi}
                    placeholder="例：あけ.る"
                    required
                  />

                  <ArrayField
                    name="タグ"
                    onAddNew={() => {
                      addArrayItem(kanji, "tags");
                    }}
                    onChange={(idx, v) =>
                      updateArrayField(kanji, "tags", idx, v)
                    }
                    onPaste={(i, pasted) => {
                      if (pasted.includes(",") || pasted.includes("、")) {
                        const items = pasted
                          .split(/,|、/)
                          .map((s) => s.trim())
                          .filter(Boolean);
                        if (items.length > 0) {
                          updateArrayField(kanji, "tags", i, items[0] ?? "");
                          // Add the rest:
                          for (let idx = 1; idx < items.length; idx++) {
                            addArrayItem(kanji, "tags", items[idx]);
                          }
                        }
                        return true;
                      }
                    }}
                    onKeyDown={tagShortcutOKD((val) => {
                      for (const v of val) addArrayItem(kanji, "tags", v);
                    })}
                    onRemove={(idx) => removeArrayItem(kanji, "tags", idx)}
                    value={tags}
                    placeholder="e.g. endure"
                    required
                  />
                </div>
              );
            })}
          </div>

          <div className="mt-5 flex flex-row justify-center gap-4">
            <button
              type="button"
              onClick={() => {
                onClose();
                setAllowForce(false);
              }}
              className="flex-1 cursor-pointer rounded-lg bg-slate-700 py-2 font-medium text-slate-300 hover:bg-slate-600"
            >
              取消
            </button>
            <div className="flex flex-1 flex-col">
              <button
                type="submit"
                onClick={allowForce ? handleForce : noop}
                className={cn(
                  "flex-1 cursor-pointer rounded-lg bg-emerald-600 py-2 font-medium text-white hover:bg-emerald-500",
                  allowForce &&
                    "border-red-400 bg-orange-600 hover:bg-orange-500",
                )}
              >
                {allowForce ? "強制保存" : "保存"}
              </button>
            </div>
          </div>
          {allowForce && (
            <>
              <div className="flex max-w-full items-center justify-center px-2 text-center text-orange-300">
                強制的に保存しますか？
                <br /> 漢字の無い単語無視する
              </div>
            </>
          )}
        </form>
      </div>
    </div>
  );
}

function InfoTagsField({
  tags,
  label,
  onChangeTags,
}: {
  tags: string[];
  label?: string;
  onChangeTags: (updater: (prev: string[]) => string[]) => void;
}) {
  return (
    <ArrayField
      name={label ?? "タグ"}
      small
      direction="horizontal"
      placeholder="(n1)"
      value={tags}
      onAddNew={() => onChangeTags((t) => [...t, ""])}
      onChange={(ci, v) => onChangeTags((t) => mset.patch(t, ci, () => v))}
      onRemove={(ci) => onChangeTags((t) => t.filter((_, idx) => idx !== ci))}
      onPaste={noop}
    />
  );
}

export type WordEditData = {
  word: string;
  meaning: Sense;
  reading: Reading[];
  tags: string[];
};

export function MultiDicEntryEditDialog({
  open,
  words,
  onClose,
  onSubmit,
}: {
  open: boolean;
  words: DicEntry[];
  onClose: () => void;
  onSubmit: (data: (DicEntry | null)[]) => void;
}) {
  const [data, setData] = useState<DicEntry[]>([]);
  const [copiedWords, setCopiedWords] = useState<string | null>(null);

  const [allowForce, setAllowForce] = useState(false);

  // log(log.c.value("Words").size(20).yellow, words)();

  // const {mutateAsync: getWordData, isPending: gettingWordData} = api.db.getWordJishoData.useMutation();
  useEffect(() => {
    if (open) {
      setData([...words.map((q) => ({ ...q }))]);
    }
  }, [open, words]);

  useEffect(() => {
    if (allowForce) {
      const timer = setTimeout(() => {
        setAllowForce(false);
      }, 3000);
      return () => {
        clearTimeout(timer);
      };
    }
  }, [allowForce]);

  const updateEntry = <T extends "sense" | "reading" | "representation">(
    widx: number,
    field: T,
    setter: (m: DicEntry[T]) => DicEntry[T],
  ) => {
    setData((prev) =>
      prev.map((w, i) =>
        i === widx ? { ...w, [field]: setter(w[field]) } : w,
      ),
    );
  };

  if (!open) return null;
  if (!words.length) return null;

  async function handleCopyWords(words: string) {
    try {
      await navigator.clipboard.writeText(words);
      setCopiedWords(words);
      setTimeout(
        () => setCopiedWords((p) => (p === words ? null : words)),
        1200,
      );
    } catch (e) {}
  }

  const handleForce = () => {
    const ok: (DicEntry | null)[] = [];

    for (const w of data) {
      if (
        w.id &&
        w.representation.length > 0 &&
        w.representation.every((r) => !!r.word.trim()) &&
        w.reading.length &&
        w.reading.every((r) => !!r.reading.trim()) &&
        w.sense.length > 0 &&
        w.sense.every(
          (s) => s.glos.length > 0 && s.glos.every((s) => !!s.trim()),
        )
      )
        ok.push(w);
      else ok.push(null);
    }
    onSubmit(ok);
  };

  return (
    <div
      className="fixed top-0 left-0 z-50 flex h-screen w-screen items-center justify-center bg-black/70"
      style={{ backdropFilter: "blur(2px)" }}
    >
      <div
        className="relative max-w-[90vw] min-w-97.5 rounded-2xl border-2 border-emerald-800 bg-slate-900 p-8 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 className="mb-6 text-center text-2xl font-bold text-emerald-400">
          言葉情報変更
        </h2>
        <div className="absolute top-5 right-5 flex flex-col gap-2">
          <button
            type="button"
            onClick={() =>
              handleCopyWords(
                [
                  ...new Set(
                    data.map((q) => q.representation.map((r) => r.word)),
                  ),
                ].join(" "),
              )
            }
            className={cn(
              "rounded border border-slate-500 bg-slate-800 px-2 py-1 text-xs text-emerald-300",
              "cursor-pointer transition hover:bg-emerald-800",
            )}
            title="すべての漢字をコピー"
          >
            {copiedWords === words.join(" ") ? "〇 コピー" : "コピー"}
          </button>
          <a
            href={`https://jisho.org/search/${encodeURIComponent(words.flatMap((w) => w.representation.map((r) => r.word)).join(" "))}`}
            target="_blank"
            rel="noopener"
            aria-label={`Open all kanji in Jisho`}
            title="Open in Jisho.org (kanji page)"
            className={cn(
              "ml-0.5 inline-flex items-center justify-center rounded border",
              "border-blue-300 bg-blue-800 px-2 py-1 text-xs text-blue-100",
              "transition hover:bg-blue-700 active:scale-95",
            )}
            // onContextMenu={async (e) => {
            //   e.preventDefault();

            //   // load data from jisho

            //   const kanjis = [...new Set(data.map((q) => q.kanji))];

            //   const jshoData = await getKanjiData(kanjis);

            //   setData((prev) =>
            //     prev.map((q) => {
            //       const nD = jshoData.find((z) => z.kanji === q.kanji);
            //       return nD
            //         ? {
            //             kanji: q.kanji,
            //             kunyomi: nD.kunyomi,
            //             meaning: nD.meaning,
            //             onyomi: nD.onyomi,
            //             tags: nD.tags.map((t) => t.name),
            //           }
            //         : q;
            //     }),
            //   );
            // }}
          >
            {"Jisho"}
          </a>
        </div>
        <form
          onSubmit={(ev) => {
            ev.preventDefault();
            onSubmit(data);
          }}
          onInvalid={(e) => {
            if (!allowForce) {
              setAllowForce(true);
            }
          }}
        >
          <div className="flex max-h-[60vh] flex-col gap-6 overflow-auto pb-3">
            {data.map(({ id, reading, representation, sense }, widx) => {
              return (
                <div
                  key={`wedit_${id}`}
                  className={cn(
                    "grid grid-flow-row grid-cols-2 gap-2 border-b border-slate-700 pb-4",
                  )}
                >
                  <ArrayField
                    name="漢字"
                    value={representation.map((q) => q.word)}
                    onAddNew={() =>
                      updateEntry(widx, "representation", (p) => [
                        ...p,
                        { info: [], word: "" },
                      ])
                    }
                    onChange={(i, v) =>
                      updateEntry(widx, "representation", (p) =>
                        mset.patch(p, i, (px) => ({ ...px, word: v })),
                      )
                    }
                    onPaste={() => log(log.c.nyi)()}
                    onRemove={(remIdx) =>
                      updateEntry(widx, "representation", (prev) =>
                        prev.filter((_, pi) => pi !== remIdx),
                      )
                    }
                    placeholder="例え"
                    required
                    valInfo={
                      new Map(
                        representation.map((r, i) => [
                          i,
                          <InfoTagsField
                            key={`wedit_t_${id}_${r.word}_${i}`}
                            tags={r.info}
                            onChangeTags={(v) =>
                              updateEntry(widx, "representation", (prev) => {
                                return mset.patch(prev, i, (p) => ({
                                  ...p,
                                  info: v(p.info),
                                }));
                              })
                            }
                          />,
                        ]),
                      )
                    }
                  />

                  <ArrayField
                    name="読み"
                    value={reading.map((r) => r.reading)}
                    required
                    onAddNew={() =>
                      updateEntry(widx, "reading", (r) => [
                        ...r,
                        { info: [], reading: "" },
                      ])
                    }
                    onChange={(i, v) =>
                      updateEntry(widx, "reading", (r) =>
                        mset.patch(r, i, (pr) => ({ ...pr, reading: v })),
                      )
                    }
                    onPaste={() => log(log.c.nyi)()}
                    onRemove={(remIdx) =>
                      updateEntry(widx, "reading", (r) =>
                        r.filter((_, idx) => remIdx !== idx),
                      )
                    }
                    valInfo={
                      new Map(
                        reading.map((r, i) => [
                          i,
                          <InfoTagsField
                            key={`wedit_rd_${id}_${r.reading}_${i}`}
                            tags={r.info}
                            onChangeTags={(change) => {
                              updateEntry(widx, "reading", (prev) =>
                                mset.patch(prev, i, (p) => ({
                                  ...p,
                                  info: change(p.info),
                                })),
                              );
                            }}
                          />,
                        ]),
                      )
                    }
                  />

                  {sense.map((s, sidx) => (
                    <ArrayField
                      key={`af_sense_${s}_${sidx}`}
                      name={
                        <span>
                          意味 #{sidx + 1}{" "}
                          <button
                            type="button"
                            className={cn(
                              `cursor-pointer rounded-lg bg-red-900/50 px-3 py-2 text-red-400 hover:bg-red-900/70`,
                            )}
                            onClick={() => {
                              updateEntry(widx, "sense", (ps) =>
                                ps.filter((_, si) => si !== sidx),
                              );
                            }}
                          >
                            x
                          </button>
                        </span>
                      }
                      value={s.glos}
                      onAddNew={() =>
                        updateEntry(widx, "sense", (ps) =>
                          ps.map((pss, si) =>
                            si === sidx
                              ? { ...pss, glos: [...pss.glos, ""] }
                              : pss,
                          ),
                        )
                      }
                      onChange={(i, v) =>
                        updateEntry(widx, "sense", (ps) =>
                          ps.map((pss, si) =>
                            si === sidx
                              ? {
                                  ...pss,
                                  glos: mset.patch(pss.glos, i, () => v),
                                }
                              : pss,
                          ),
                        )
                      }
                      onPaste={noop}
                      onRemove={(i) =>
                        updateEntry(widx, "sense", (ps) =>
                          ps.map((pss, si) =>
                            si === sidx
                              ? {
                                  ...pss,
                                  glos: pss.glos.filter((_, xi) => xi !== i),
                                }
                              : pss,
                          ),
                        )
                      }
                      className={cn(
                        "border border-dashed border-slate-500 px-2 py-2",
                        sidx === sense.length - 1 &&
                          sense.length % 2 === 1 &&
                          "col-span-2",
                      )}
                      addInfo={
                        <Fragment key={`wedit_st_${id}_${sidx}`}>
                          <InfoTagsField
                            tags={s.pos}
                            label="品詞"
                            onChangeTags={(change) =>
                              updateEntry(widx, "sense", (ps) =>
                                ps.map((pss, si) =>
                                  si === sidx
                                    ? { ...pss, pos: change(pss.pos) }
                                    : pss,
                                ),
                              )
                            }
                          />
                          <InfoTagsField
                            tags={s.info}
                            onChangeTags={(change) => {
                              updateEntry(widx, "sense", (ps) => {
                                return ps.map((ps, si) =>
                                  si === sidx
                                    ? { ...ps, info: change(ps.info) }
                                    : ps,
                                );
                              });
                            }}
                          />
                        </Fragment>
                      }
                    />
                  ))}
                  <div
                    className={cn(
                      `col-span-2`,
                      sense.length % 2 === 1 && "col-span-2",
                    )}
                  >
                    <button
                      type="button"
                      className={cn(
                        `w-full border border-dashed border-slate-500 text-white`,
                        `cursor-pointer hover:border-slate-400`,
                      )}
                      onClick={() =>
                        updateEntry(widx, "sense", (ps) => [
                          ...ps,
                          { glos: [], info: [], pos: [] },
                        ])
                      }
                    >
                      +
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="mt-5 flex flex-row justify-center gap-4">
            <button
              type="button"
              onClick={() => {
                onClose();
                setAllowForce(false);
              }}
              className="flex-1 cursor-pointer rounded-lg bg-slate-700 py-2 font-medium text-slate-300 hover:bg-slate-600"
            >
              取消
            </button>
            <div className="flex flex-1 flex-col">
              <button
                type="submit"
                onClick={allowForce ? handleForce : noop}
                className={cn(
                  "flex-1 cursor-pointer rounded-lg bg-emerald-600 py-2 font-medium text-white hover:bg-emerald-500",
                  allowForce &&
                    "border-red-400 bg-orange-600 hover:bg-orange-500",
                )}
              >
                {allowForce ? "強制保存" : "保存"}
              </button>
            </div>
          </div>
          {allowForce && (
            <>
              <div className="flex max-w-full items-center justify-center px-2 text-center text-orange-300">
                強制的に保存しますか？
                <br /> 漢字の無い単語無視する
              </div>
            </>
          )}
        </form>
      </div>
    </div>
  );
}
