import { cn } from "cn";
import {
  Fragment,
  type CSSProperties,
  type DetailedHTMLProps,
  type HTMLAttributes,
} from "react";

type ReadingData = { part: string; ruby: string }[];

export const parseReadingData = (
  word: string,
  reading: string,
): ReadingData => {
  const parts = reading.split(".");

  if (parts.length !== word.length) {
    const p: { part: string; ruby: string }[] = parts.map((p, i, a) =>
      i === a.length - 1
        ? { part: "", ruby: "" }
        : {
            part: word[i] || "",
            ruby: p,
          },
    );

    return [
      ...p.filter((p) => p.part),
      {
        part: word.substring(p.length - 1),
        ruby: reading
          .replaceAll(".", "")
          .substring(p.reduce((p, n) => p + n.ruby.length, 0)),
      },
    ];
  }

  return parts.map((q, i) => {
    return { part: word[i] || "", ruby: q };
  });
};

const accentToBorders = (word: string, q?: string) => {
  const kanji = [...word];
  const heiban = kanji.map((_, i) => (i === 0 ? 0 : 1));
  const atamadaka = kanji.map((_, i) => (i === 0 ? 1 : 0));
  if (!q) return heiban;
  const drop = /\d/.exec(q)?.[0];
  if (!drop) return heiban;

  const iDrop = +drop || 0;

  if (iDrop === 0) return [1, 0];

  return word.split("").map((_, i) => {
    return i < iDrop ? 0 : 1;
  });
};

export const JapaneseRuby = ({
  text,
  reading,
  ruby,
  accent,
  styleGenerator,
  ...rest
}: {
  text: string;
  reading: string;
  accent?: string[];
  styleGenerator?: (
    p: string,
    r: string,
  ) =>
    | undefined
    | {
        bottom?: { style?: CSSProperties; className?: string };
        top?: { style?: CSSProperties; className?: string };
      };
  ruby?: DetailedHTMLProps<HTMLAttributes<HTMLElement>, HTMLElement>;
} & DetailedHTMLProps<HTMLAttributes<HTMLSpanElement>, HTMLSpanElement>) => {
  const spReading = parseReadingData(text, reading);

  const wordAccent = accent?.find((q) => q.match(/a\d+/));
  const accentBorders = accentToBorders("", wordAccent);

  const newKey = typeof rest.key === "string" ? `${rest.key}_` : text;
  return (
    <span {...rest} data-jpruby="true">
      {spReading.map(({ part, ruby: r }, i) => {
        const css = styleGenerator?.(part, r);
        return (
          <ruby {...ruby} key={`${newKey}(${part}#${i})`}>
            <span
              style={css?.bottom?.style}
              className={css?.bottom?.className}
              key={`${newKey}(${part}#${i})_part`}
            >
              {part}
            </span>
            {r ? (
              <Fragment key={`${newKey}(${part}#${i})_wr`}>
                <rp>(</rp>
                <rt
                  className={cn(
                    `mb-1 text-xs text-slate-400`,
                    // `rounded-t-md border-t-3 border-white/50`,
                    css?.top?.className,
                  )}
                  style={css?.top?.style}
                >
                  {r}
                </rt>
                <rp>)</rp>
              </Fragment>
            ) : (
              <Fragment key={`${newKey}(${part}#${i})_nr`}>
                <rp>(</rp>
                <rt className={cn(`text-xs text-slate-400`)}></rt>
                <rp>)</rp>
              </Fragment>
            )}
          </ruby>
        );
      })}
    </span>
  );
};
