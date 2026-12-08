import { SQL, sql } from "drizzle-orm";
import {
  decimal as float,
  index,
  integer as int,
  serial as int_ai,
  jsonb,
  primaryKey,
  text as str,
  pgTable as table,
  uniqueIndex,
} from "drizzle-orm/pg-core";

const cascadeAll = { onDelete: "cascade", onUpdate: "cascade" } as const;
// const cascadeDelete = { onDelete: "cascade" } as const;

export const tag = table("tag", {
  name: str().primaryKey(),
});

export const kanji = table("kanji", {
  kanji: str().primaryKey(),
  onyomi: str().array(),
  kunyomi: str().array(),
  meaning: str().array().default([]),
});

export const sentence = table("sentence", {
  id: str().primaryKey(),
  text: str().notNull(),
});

export const sentenceanswer = table("sentenceanswer", {
  id: int_ai().primaryKey(),
  sentence: str()
    .notNull()
    .references(() => sentence.id, cascadeAll),
  answer: str().notNull(),
  relevance: float().notNull(),
});

export const word = table(
  "word",
  {
    id: int_ai().notNull().primaryKey(),
    word: str().notNull(),
    meaning: str().array().notNull().default([]),
  },
  (t) => [index("idx_word_word").on(t.word)],
);

export const reading = table(
  "reading",
  {
    reading: str().notNull(),
    word: str().notNull(),
    wordId: int()
      .notNull()
      .references(() => word.id, cascadeAll),
    raw: str()
      .notNull()
      .generatedAlwaysAs(
        (): SQL => sql`get_raw_reading(${reading.word}, ${reading.reading})`,
      ),
  },
  (t) => [
    primaryKey({ columns: [t.wordId, t.reading] }),
    index("reading_raw_idx").on(t.raw),
  ],
);

export const customtag = table("customtag", {
  tag: str().primaryKey(),
  sessionID: str().notNull(),
  scope: jsonb().notNull(),
});

export const tagToWord = table(
  "tagToWord",
  {
    relid: int_ai().primaryKey(),
    word: int()
      .notNull()
      .references(() => word.id, cascadeAll),
    tag: str()
      .notNull()
      .references(() => tag.name, cascadeAll),
  },
  (t) => [
    index("idx_ttw_tag").on(t.tag),
    uniqueIndex("uidx_ttw").on(t.word, t.tag),
  ],
);

export const tagToKanji = table(
  "tagToKanji",
  {
    relid: int_ai().primaryKey(),
    tag: str()
      .notNull()
      .references(() => tag.name, cascadeAll),
    kanji: str()
      .notNull()
      .references(() => kanji.kanji, cascadeAll),
  },
  (t) => [
    index("idx_ttk_tag").on(t.tag),
    uniqueIndex("uidx_ttk").on(t.kanji, t.tag),
  ],
);

export const tagToSentence = table(
  "tagToSentence",
  {
    relid: int_ai().primaryKey(),
    tag: str()
      .notNull()
      .references(() => tag.name, cascadeAll),
    sentence: str()
      .notNull()
      .references(() => sentence.id, cascadeAll),
  },
  (t) => [
    index("idx_tts_tag").on(t.tag),
    uniqueIndex("uidx_tts").on(t.sentence, t.tag),
  ],
);

export const wordToKanji = table(
  "wordToKanji",
  {
    relid: int_ai().primaryKey(),
    word: int()
      .notNull()
      .references(() => word.id, cascadeAll),
    kanji: str()
      .notNull()
      .references(() => kanji.kanji, cascadeAll),
  },
  (t) => [
    index("idx_wtk_word").on(t.word),
    uniqueIndex("uidx_wtk").on(t.kanji, t.word),
  ],
);
