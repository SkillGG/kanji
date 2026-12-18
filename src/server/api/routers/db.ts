import { z } from "zod";

import { createTRPCRouter, publicProcedure } from "~/server/api/trpc";

export type DicEntry = {
  id: string;
  representation: { word: string; info: string[] }[];
  reading: { reading: string; info: string[] }[];
  sense: { pos: string[]; glos: string[]; info: string[] }[];
};

import KanjiData from ".assets/jmdict.json";
import {
  kanji,
  reading,
  tag,
  tagToKanji,
  tagToWord,
  word,
  wordToKanji,
} from "@/drizzle/schema";
import console from "console";
import {
  and,
  EmptyFilter,
  eq,
  exists,
  ilike,
  inArray,
  like,
  or,
  sql,
} from "drizzle-orm";
import type { KanjiRecordData } from "~/app/_components/db/records";
import { KANJIPERPAGE, qb, WORDSPERPAGE } from "~/lib/db";
import { containsKanji } from "~/lib/jp";
import { extractTags } from "~/lib/tags";
import {
  dedupe,
  escapeRegexPattern,
  hasDefinedProp,
  isTruthy,
  type Solid,
} from "~/lib/utils";
import { setKanjiTags, setWordReading, setWordTags } from "~/server/db/crud";
import { getChunkedKanjiData } from "./external";

const wT = word;
const kT = kanji;

const WordSearch = (str: string | undefined, word: typeof wT = wT) => {
  if (!str) return undefined;
  const pattern = `%${str.trim().replace(/([%_])/g, "\\$1")}%`;
  if (pattern === "%%") return undefined;
  console.log(pattern);
  return or(
    exists(
      qb
        .select()
        .from(wordToKanji)
        .where(
          and(eq(wordToKanji.word, word.id), ilike(wordToKanji.kanji, pattern)),
        ),
    ), // { kanji: { some: { kanji: { contains: str } } } },
    ilike(word.word, pattern), // { word: { contains: str } },
    sql`exists( select 1 from unnest(${word.meaning}) as m where m ilike ${pattern})`, // { meaning: { hasSome: [str] } },
    exists(
      qb
        .select()
        .from(tagToWord)
        .where(and(eq(word.id, tagToWord.word), ilike(tagToWord.tag, pattern))),
    ), // { tags: { some: { name: { contains: str } } } }
    exists(
      qb
        .select()
        .from(reading)
        .where(and(eq(reading.wordId, word.id), ilike(reading.raw, pattern))), // { reading: { hasSome: [str] } },
    ),
  );
};

const KanjiSearch = (str: string | undefined, kanji: typeof kT = kT) => {
  if (!str) return undefined;
  const safeStr = str.trim().replace(/([%_])/g, "\\$1");
  if (!safeStr) return undefined;
  const pattern = `%${safeStr}%`;
  return or(
    eq(kanji.kanji, safeStr),
    exists(
      sql`(select 1 from unnest(${kanji.kunyomi}) as k where k ilike ${pattern})`,
    ),
    exists(
      sql`(select 1 from unnest(${kanji.onyomi}) as o where o ilike ${pattern})`,
    ),
    exists(
      sql`(select 1 from unnest(${kanji.meaning}) as m where m ilike ${pattern})`,
    ),
    exists(
      qb
        .select()
        .from(tagToKanji)
        .where(
          and(
            eq(tagToKanji.kanji, kanji.kanji),
            ilike(tagToKanji.tag, pattern),
          ),
        ),
    ),
  );
};

let cachedSeedData: DicEntry[] | null = null;

const jaCollator = new Intl.Collator("ja");

const getSortedSeedData = () => {
  if (!cachedSeedData) {
    cachedSeedData = [...(KanjiData as DicEntry[])].sort((a, b) => {
      const aReading = a.reading?.[0]?.reading ?? "";
      const bReading = b.reading?.[0]?.reading ?? "";
      return jaCollator.compare(aReading, bReading);
    });
  }
  return cachedSeedData;
};

export const dbRouter = createTRPCRouter({
  countWords: publicProcedure
    .input(z.object({ search: z.string().optional() }).optional())
    .query(
      async ({ ctx, input }) =>
        await ctx.db.$count(word, WordSearch(input?.search, word)),
    ),
  countKanji: publicProcedure
    .input(z.object({ search: z.string().optional() }).optional())
    .query(
      async ({ ctx, input }) =>
        await ctx.db.$count(kanji, KanjiSearch(input?.search)),
    ),
  getWords: publicProcedure
    .input(
      z.object({
        limit: z.number().optional(),
        page: z.number().optional(),
        search: z.string().optional(),
      }),
    )
    .query(async ({ ctx, input: { limit, page, search } }) => {
      const offset = (page ?? 0) * (limit ?? WORDSPERPAGE) || undefined;
      return (
        await ctx.db.query.word.findMany({
          where: search?.trim()
            ? { RAW: (t) => WordSearch(search?.trim(), t) ?? sql`true` }
            : EmptyFilter,
          with: {
            tag: true,
            reading: { columns: { reading: true, raw: true } },
          },
          orderBy: { reading: { raw: "asc(min)" }, word: "asc" },
          limit,
          offset,
        })
      ).map((w) => ({
        ...w,
        reading: w.reading.map((r) => r.reading),
        rawReading: w.reading.map((r) => r.raw),
      }));
    }),
  getKanji: publicProcedure
    .input(
      z.object({
        limit: z.number().optional(),
        page: z.number().optional(),
        search: z.string().optional(),
        nosort: z.boolean().optional(),
      }),
    )
    .query(async ({ ctx, input: { limit, page, search, nosort } }) => {
      const offset = (page ?? 0) * (limit ?? KANJIPERPAGE) || undefined;
      return await ctx.db.query.kanji.findMany({
        where: search?.trim()
          ? { RAW: (t) => KanjiSearch(search?.trim(), t) ?? sql`true` }
          : EmptyFilter,
        with: { tag: true },
        orderBy: !!nosort ? undefined : { kanji: "asc" },
        limit,
        offset,
      });
    }),

  updateKanji: publicProcedure
    .input(
      z.object({
        kanji: z.string(),
        meaning: z.string().array().optional().nullable(),
        onyomi: z.string().array(),
        kunyomi: z.string().array(),
        tags: z.string().array(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      return ctx.db.transaction(async (tx) => {
        await tx
          .update(kanji)
          .set({
            kunyomi: input.kunyomi,
            meaning: input.meaning,
            onyomi: input.onyomi,
          })
          .where(eq(kanji.kanji, input.kanji));

        await setKanjiTags(tx, input.kanji, input.tags);
      });
    }),
  updateKanjiMany: publicProcedure
    .input(
      z.array(
        z.object({
          kanji: z.string(),
          meaning: z.string().array().optional().nullable(),
          onyomi: z.string().array().optional(),
          kunyomi: z.string().array().optional(),
          sentences: z.string().array().optional(),
          tags: z.string().array().optional(),
        }),
      ),
    )
    .mutation(async ({ ctx, input }) => {
      if (!input.length) return;

      return await ctx.db.transaction(async (tx) => {
        // update kanjis
        await tx
          .insert(kanji)
          .values(
            input.map((i) => ({
              kanji: i.kanji,
              kunyomi: i.kunyomi ?? null,
              onyomi: i.onyomi ?? null,
              meaning: i.meaning ?? null,
            })),
          )
          .onConflictDoUpdate({
            target: kanji.kanji,
            set: {
              kunyomi: sql`coalesce(excluded.kunyomi, ${kanji.kunyomi})`,
              onyomi: sql`coalesce(excluded.onyomi, ${kanji.onyomi})`,
              meaning: sql`coalesce(excluded.meaning, ${kanji.meaning})`,
            },
          });

        // update tags
        const tagUpdates = input.filter((i) => hasDefinedProp(i, "tags"));
        if (tagUpdates.length) {
          const uniqueTags = dedupe(tagUpdates.flatMap((i) => i.tags));

          if (uniqueTags.length > 0) {
            await tx
              .insert(tag)
              .values(uniqueTags.map((name) => ({ name })))
              .onConflictDoNothing();
          }

          await tx.delete(tagToKanji).where(
            inArray(
              tagToKanji.kanji,
              tagUpdates.map((i) => i.kanji),
            ),
          );

          const tagLinks = tagUpdates.flatMap((i) =>
            dedupe(i.tags).map((t) => ({ kanji: i.kanji, tag: t })),
          );
          if (tagLinks.length > 0) {
            await tx.insert(tagToKanji).values(tagLinks);
          }
        }

        // Auto-link any existing words in DB that contain these kanji
        const kanjis = dedupe(input.map((i) => i.kanji));
        const matchingWords = await tx
          .select({ id: word.id, word: word.word })
          .from(word)
          .where(or(...kanjis.map((k) => like(word.word, `%${k}%`))));

        const wordLinks = matchingWords.flatMap((w) =>
          kanjis
            .filter((k) => w.word.includes(k))
            .map((k) => ({ kanji: k, word: w.id })),
        );

        if (wordLinks.length > 0) {
          await tx.insert(wordToKanji).values(wordLinks).onConflictDoNothing();
        }
      });
    }),
  updateWordTagsMultiple: publicProcedure
    .input(
      z
        .object({
          id: z.number(),
          tag: z.string().array(),
        })
        .array(),
    )
    .mutation(async ({ ctx, input }) => {
      if (!input.length) return;

      return await ctx.db.transaction(async (tx) => {
        // remove tags
        await tx.delete(tagToWord).where(
          inArray(
            tagToWord.word,
            input.map((q) => q.id),
          ),
        );

        // insert tags
        const newTags = dedupe(input.flatMap((q) => q.tag));
        if (newTags.length > 0)
          await tx
            .insert(tag)
            .values(dedupe(newTags.map((q) => ({ name: q }))))
            .onConflictDoNothing();

        // connect tags to words
        const wtConn = input.flatMap((q) =>
          q.tag.map((t) => ({ word: q.id, tag: t })),
        );
        if (wtConn.length > 0) await tx.insert(tagToWord).values(wtConn);
      });
    }),
  updateWordReadingMultiple: publicProcedure
    .input(z.object({ id: z.number(), reading: z.string().array() }).array())
    .mutation(async ({ ctx, input }) => {
      if (!input.length) return;
      await ctx.db.transaction(async (tx) => {
        // remove old readings
        await tx.delete(reading).where(
          inArray(
            reading.wordId,
            input.map((w) => w.id),
          ),
        );

        const words = await tx
          .select({ word: word.word, id: word.id })
          .from(word)
          .where(
            inArray(
              word.id,
              input.map((i) => i.id),
            ),
          );

        const readingInserts = dedupe(
          input
            .filter((q) => q.reading.length)
            .flatMap((w) => {
              const wx = words.find((x) => x.id === w.id);
              if (!wx) return null;
              return w.reading.map((r) => ({
                word: wx.word,
                wordId: w.id,
                reading: r,
              }));
            })
            .filter(isTruthy),
          (a, b) => a.wordId === b.wordId && a.reading === b.reading,
        );

        if (readingInserts.length) {
          await tx.insert(reading).values(readingInserts);
        }
      });
    }),
  updateWord: publicProcedure
    .input(
      z.object({
        wordId: z.number(),
        word: z.string(),
        reading: z.string().array(),
        meaning: z.string().array().optional().nullable(),
        tags: z.string().array(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      return await ctx.db.transaction(async (tx) => {
        // update word
        await tx
          .update(word)
          .set({
            word: input.word,
            meaning: input.meaning ?? (input.meaning === null ? [] : undefined),
          })
          .where(eq(word.id, input.wordId));

        // update reading
        await setWordReading(tx, input.wordId, input.word, input.reading);

        // update tags
        await setWordTags(tx, input.wordId, input.tags);

        // update kanjis
        await tx.delete(wordToKanji).where(eq(wordToKanji.word, input.wordId));
        const kanjiChars = dedupe(
          [...input.word].filter((k) => containsKanji(k)),
        );
        if (kanjiChars.length) {
          await tx
            .insert(kanji)
            .values(kanjiChars.map((k) => ({ kanji: k })))
            .onConflictDoNothing();
          await tx
            .insert(wordToKanji)
            .values(kanjiChars.map((k) => ({ kanji: k, word: input.wordId })));
        }
      });
    }),
  addKanji: publicProcedure
    .input(
      z.object({
        kanji: z.string(),
        meaning: z.string().array(),
        onyomi: z.string().array(),
        kunyomi: z.string().array(),
        tag: z.string().array(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      return await ctx.db.transaction(async (tx) => {
        await tx.insert(kanji).values({
          kanji: input.kanji,
          kunyomi: input.kunyomi,
          onyomi: input.onyomi,
          meaning: input.meaning,
        });
        await setKanjiTags(tx, input.kanji, input.tag);
      });
    }),
  addWord: publicProcedure
    .input(
      z.object({
        word: z.string(),
        reading: z.string().array(),
        meaning: z.string().array().optional().nullable(),
        tags: z.string().array(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      return await ctx.db.transaction(async (tx) => {
        const w = await tx
          .insert(word)
          .values({ word: input.word, meaning: input.meaning ?? [] })
          .returning({ id: word.id });
        const w0 = w[0];
        if (!w || !w0) throw new Error("Could not insert word to DB");
        await setWordReading(tx, w0.id, input.word, input.reading);
        await setWordTags(tx, w0.id, input.tags);

        const kanjiToInsert = dedupe(
          [...input.word].filter((k) => containsKanji(k)),
        ).map((k) => ({ kanji: k, word: w0.id }));
        if (kanjiToInsert.length)
          await tx.insert(wordToKanji).values(kanjiToInsert);
      });
    }),
  removeWord: publicProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ ctx, input }) => {
      return await ctx.db.delete(word).where(eq(word.id, input.id));
    }),
  removeKanji: publicProcedure
    .input(z.object({ kanji: z.string() }))
    .mutation(async ({ ctx, input }) => {
      return ctx.db.delete(kanji).where(eq(kanji.kanji, input.kanji));
    }),
  seed: publicProcedure
    .input(
      z.object({
        words: z
          .object({
            word: z.string(),
            reading: z.string().array(),
            meaning: z.string().array(),
            tags: z.string().array(),
          })
          .array(),
        kanji: z
          .object({
            kanji: z.string(),
            meaning: z.string().array(),
            onyomi: z.string().array(),
            kunyomi: z.string().array(),
            tags: z.string().array(),
          })
          .array(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      return await ctx.db.transaction(async (tx) => {
        // tags
        const allTags = dedupe([
          ...input.words.flatMap((w) => w.tags),
          ...input.kanji.flatMap((k) => k.tags ?? []),
        ]);

        if (allTags.length) {
          await tx
            .insert(tag)
            .values(allTags.map((name) => ({ name })))
            .onConflictDoNothing();
        }

        // kanji

        if (input.kanji.length) {
          await tx.insert(kanji).values(input.kanji).onConflictDoNothing();
        }

        // tagToKanji link
        const kanjiTagLinks = dedupe(
          input.kanji.flatMap((k) =>
            (k.tags ?? []).map((t) => ({ kanji: k.kanji, tag: t })),
          ),
          (a, b) => a.kanji === b.kanji && a.tag === b.tag,
        );
        if (kanjiTagLinks.length)
          await tx.insert(tagToKanji).values(kanjiTagLinks);

        // words

        const cleanWords = input.words.map((w) => ({
          ...w,
          meaning: dedupe(w.meaning),
          reading: dedupe(w.reading),
          tags: dedupe(w.tags),
        }));

        const inserted = cleanWords.length
          ? await tx
              .insert(word)
              .values(
                cleanWords.map((w) => ({
                  word: w.word,
                  meaning: w.meaning,
                })),
              )
              .returning({ id: word.id })
          : [];

        const validWords = cleanWords
          .map((w, idx) => {
            const id = inserted[idx]?.id;
            return id !== undefined ? { ...w, wordId: id } : null;
          })
          .filter(isTruthy);

        const failedWords = cleanWords
          .filter((_, idx) => inserted[idx]?.id === undefined)
          .map((w) => w.word);

        // readings

        const readingLinks = dedupe(
          validWords.flatMap((vw) =>
            vw.reading.map((r) => ({
              wordId: vw.wordId,
              word: vw.word,
              reading: r,
            })),
          ),
          (a, b) => a.wordId === b.wordId && a.reading === b.reading,
        );
        if (readingLinks.length) {
          await tx.insert(reading).values(readingLinks);
        }

        // tagToWord
        const tagLinks = dedupe(
          validWords.flatMap((vw) =>
            vw.tags.map((t) => ({ word: vw.wordId, tag: t })),
          ),
          (a, b) => a.word === b.word && a.tag === b.tag,
        );
        if (tagLinks.length) {
          await tx.insert(tagToWord).values(tagLinks);
        }

        // wordToKanji
        const wtkLinks = validWords.flatMap((vw) =>
          [...new Set([...vw.word])]
            .filter((k) => containsKanji(k))
            .map((kanji) => ({ word: vw.wordId, kanji })),
        );
        if (wtkLinks.length) await tx.insert(wordToKanji).values(wtkLinks);

        return failedWords.length ? { failedWords } : "OK";
      });
    }),
  getSeedData: publicProcedure
    .input(
      z.object({
        slice: z.tuple([z.number(), z.number()]),
        search: z.string().default(""),
      }),
    )
    .query(({ input: { slice, search: fnd } }) => {
      const data = getSortedSeedData();
      if (!fnd) {
        return { seedData: data.slice(...slice), len: data.length };
      }
      const pattern = /^\/(?<pattern>.*?)\/(?<flags>)$/.exec(fnd);
      const escapedFind = `${escapeRegexPattern(fnd)}`;
      const rx = new RegExp(
        pattern?.groups?.pattern ?? escapedFind,
        pattern?.groups?.flags ?? "",
      );

      const search = data.filter((q) => {
        return (
          q.sense.some(
            (s) =>
              s.glos.some((x) => !!x.match(rx) || !!`m:${x}`.match(rx)) ||
              s.pos
                .flatMap((x) => extractTags(x))
                .some((x) => !!x.match(rx) || !!`pos:${x}`.match(rx)) ||
              s.info
                .flatMap((x) => extractTags(x))
                .some(
                  (x) =>
                    !!x.match(rx) ||
                    !!`t:${x}`.match(rx) ||
                    `mt:${x}`.match(rx),
                ),
          ) ||
          q.representation.some(
            (s) =>
              s.info
                .flatMap((x) => extractTags(x))
                .some(
                  (x) =>
                    !!x.match(rx) ||
                    !!`t:${x}`.match(rx) ||
                    !!`wt:${x}`.match(rx),
                ) ||
              s.word.match(rx) ||
              `w:${s.word}`.match(rx),
          ) ||
          q.reading.some(
            (s) =>
              s.info.some(
                (x) =>
                  !!x.match(rx) ||
                  !!`t:${x}`.match(rx) ||
                  !!`rt:${x}`.match(rx),
              ) ||
              s.reading.match(rx) ||
              `r:${s.reading}`.match(rx),
          )
        );
      });
      return { seedData: search.slice(...slice), len: search.length };
    }),

  getKanjiJishoData: publicProcedure
    .input(z.array(z.string()))
    .mutation(async ({ input: kanjiToCheck }) => {
      const ktc = [...new Set(kanjiToCheck)];
      const data: Solid<KanjiRecordData>[] = [];
      const CHUNKSIZE = 10;
      let chunkNum = 0;

      while (chunkNum * CHUNKSIZE < ktc.length) {
        data.push(...(await getChunkedKanjiData(ktc, chunkNum, CHUNKSIZE)));
        chunkNum++;
      }

      return data;
    }),
});
