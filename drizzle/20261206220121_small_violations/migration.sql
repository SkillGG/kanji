ALTER TABLE "reading" DROP CONSTRAINT "reading_word_word_word_fkey";--> statement-breakpoint
ALTER TABLE "tagToWord" DROP CONSTRAINT "tagToWord_word_word_word_fkey";--> statement-breakpoint
ALTER TABLE "wordToKanji" DROP CONSTRAINT "wordToKanji_word_word_word_fkey";--> statement-breakpoint
ALTER TABLE "reading" ADD COLUMN "wordId" integer;--> statement-breakpoint
UPDATE "reading" r SET "wordId" = w."id" FROM "word" w WHERE r."word" = w."word";--> statement-breakpoint
ALTER TABLE "reading" ALTER COLUMN "wordId" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "reading" DROP CONSTRAINT "reading_pkey";--> statement-breakpoint
ALTER TABLE "reading" ADD PRIMARY KEY ("wordId","reading");--> statement-breakpoint
ALTER TABLE "word" DROP CONSTRAINT "word_pkey";--> statement-breakpoint
ALTER TABLE "word" ADD PRIMARY KEY ("id");--> statement-breakpoint
-- Data Migration START
ALTER TABLE "tagToWord" ADD COLUMN "word_tmp" integer;--> statement-breakpoint
UPDATE "tagToWord" t SET "word_tmp" = w."id" FROM "word" w WHERE t."word" = w."word";--> statement-breakpoint
ALTER TABLE "tagToWord" ALTER COLUMN "word_tmp" SET NOT NULL;--> statement-breakpoint
DROP INDEX IF EXISTS "uidx_ttw";--> statement-breakpoint
ALTER TABLE "tagToWord" DROP COLUMN "word";--> statement-breakpoint
ALTER TABLE "tagToWord" RENAME COLUMN "word_tmp" TO "word";--> statement-breakpoint
CREATE UNIQUE INDEX "uidx_ttw" ON "tagToWord" ("word","tag");--> statement-breakpoint
ALTER TABLE "wordToKanji" ADD COLUMN "word_tmp" integer;--> statement-breakpoint
UPDATE "wordToKanji" t SET "word_tmp" = w."id" FROM "word" w WHERE t."word" = w."word";--> statement-breakpoint
ALTER TABLE "wordToKanji" ALTER COLUMN "word_tmp" SET NOT NULL;--> statement-breakpoint
DROP INDEX IF EXISTS "uidx_wtk";--> statement-breakpoint
ALTER TABLE "wordToKanji" DROP COLUMN "word";--> statement-breakpoint
ALTER TABLE "wordToKanji" RENAME COLUMN "word_tmp" TO "word";--> statement-breakpoint
-- Data Migration END
CREATE UNIQUE INDEX "uidx_wtk" ON "wordToKanji" ("kanji","word");--> statement-breakpoint
CREATE INDEX "idx_word_word" ON "word" ("word");--> statement-breakpoint
ALTER TABLE "reading" ADD CONSTRAINT "reading_wordId_word_id_fkey" FOREIGN KEY ("wordId") REFERENCES "word"("id") ON DELETE CASCADE ON UPDATE CASCADE;--> statement-breakpoint
ALTER TABLE "tagToWord" ADD CONSTRAINT "tagToWord_word_word_id_fkey" FOREIGN KEY ("word") REFERENCES "word"("id") ON DELETE CASCADE ON UPDATE CASCADE;--> statement-breakpoint
ALTER TABLE "wordToKanji" ADD CONSTRAINT "wordToKanji_word_word_id_fkey" FOREIGN KEY ("word") REFERENCES "word"("id") ON DELETE CASCADE ON UPDATE CASCADE;
