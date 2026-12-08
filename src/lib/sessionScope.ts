import chalk from "chalk";
import z from "zod";
import { SEARCH_PARAMS, URLSearchParamsWithDefault } from "./searchParams";
import { randomInt } from "./utils";

const SessionMode = z
  .literal("word_whole")
  .or(z.literal("word_hole"))
  .or(z.literal("sentence"));

export type SessionMode = z.infer<typeof SessionMode>;

export const MODE_ORDER: SessionMode[] = [
  "word_whole",
  "word_hole",
  "sentence",
];

const isSessionModeString = (s: string): s is SessionMode => {
  return (MODE_ORDER as string[]).includes(s);
};

export const Seed = z
  .string()
  .length(16, "Seed should be 16 characters long")
  .regex(/^[a-zA-Z0-9_]*$/, "Seed is invalid shape!");
export const isCorrectSeed = (seed: unknown): seed is Seed => {
  const check = Seed.safeParse(seed);
  if (!check.success) {
    // console.warn("Seed check failed", check.error);
  }
  return check.success;
};
export type Seed = z.infer<typeof Seed>;

const POSSIBLE_SEED_CHARS =
  "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ1234567890_";
export const generateSeed = (crash = false): Seed => {
  const s = [...Array(16)]
    .map((r) =>
      POSSIBLE_SEED_CHARS.charAt(randomInt(0, POSSIBLE_SEED_CHARS.length - 1)),
    )
    .join("");
  console.log(chalk.green("Generated a new seed!"), s);
  if (isCorrectSeed(s)) return s;
  else if (crash) throw new Error("Could not generate the seed!");
  else return generateSeed(true);
};

export type SessionLength = number | "all";
export const SessionLength = z.literal("all").or(z.number());
export type SessionScope = {
  modes: Set<SessionMode>;
  tags: string[];
  length: SessionLength;
  customrange?: string;
  gameData?: {
    seed: Seed;
    cardPage: number;
    cardIdx: number;
  };
};
export const SessionScope = z.object({
  modes: z.set(SessionMode),
  tags: z.string().array(),
  length: SessionLength,
  customrange: z.string().optional(),
  gameData: z
    .object({
      seed: Seed,
      cardPage: z.number().default(0),
      cardIdx: z.number().default(0),
    })
    .optional(),
});

export const DEFAULT_SESSION_SCOPE: SessionScope = {
  modes: new Set(["word_whole"]),
  tags: [],
  length: "all",
};

export type PoolCounts = Record<SessionMode, number> & { all: number };

export const isValidRangeId = (id: string) => {
  return !!id && !!/^[a-zA-Z0-9_ ]{3,}$/.exec(id);
};

export const loadStoredSessionScope = (): SessionScope => {
  console.warn(
    "Could not load session scope from localStorage! TODO: Implement scope loading",
  );
  return DEFAULT_SESSION_SCOPE;
};

export const storeSessionScope = (scope: SessionScope) => {
  console.warn(
    "Could not save session scope to localStorage! TODO: Implement scope loading",
  );
  return;
};

export const scopeToSearchParams = (scope: SessionScope) => {
  // URLSearchParamsWithDefault removes params that hae
  const params = new URLSearchParamsWithDefault();

  params.set(SEARCH_PARAMS.LENGTH, `${scope.length}`, "all");
  params.set(SEARCH_PARAMS.MODE, [...scope.modes], []);
  params.set(SEARCH_PARAMS.CUSTOMRANGE, scope.customrange ?? "", "");
  params.set(SEARCH_PARAMS.TAG, scope.tags, []);
  if (scope.gameData) {
    params.set(SEARCH_PARAMS.SEED, scope.gameData.seed);
    params.set(SEARCH_PARAMS.INDEX, scope.gameData.cardIdx);
    params.set(SEARCH_PARAMS.PAGE, scope.gameData.cardPage);
  }

  return params.toString();
};

export const searchParamsToScope = (
  sp: URLSearchParams,
): SessionScope | null => {
  const l = sp.get(SEARCH_PARAMS.LENGTH);
  const length: SessionLength = !l || l === "all" ? "all" : +l;
  const ms: string[] = sp.getAll(SEARCH_PARAMS.MODE);
  const modes = ms.filter(isSessionModeString);
  const tags: string[] = sp.getAll(SEARCH_PARAMS.TAG);
  const customrange = sp.get(SEARCH_PARAMS.CUSTOMRANGE);

  const seed = sp.get(SEARCH_PARAMS.SEED);
  const cidx = sp.get(SEARCH_PARAMS.INDEX);
  const cardIdx = Number(cidx) || 0;
  const cpx = sp.get(SEARCH_PARAMS.PAGE);
  const cardPage = Number(cpx) || 0;

  const sessionScope: SessionScope = {
    length,
    tags,
    modes: new Set(modes),
    customrange: customrange || undefined,
    gameData: isCorrectSeed(seed)
      ? {
          seed,
          cardIdx,
          cardPage,
        }
      : undefined,
  };

  return sessionScope;
};
