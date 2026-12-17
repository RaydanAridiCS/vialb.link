import { APP_NAME } from "@/lib/constants";
import {
  BRANDS,
  EXACT,
  FILLERS,
  INNOCENT,
  MIXED,
  POSING,
  POSING_PAGE,
  STRONG,
  WORDS,
} from "./protected-words";

/**
 * Names nobody should get by simply typing them: ones that pose as a bank, a brand or an authority, and offensive or
 * adult ones. Used for bio page handles and for short codes people choose. Pure: no I/O.
 *
 * It looks at the name only, never at what a page or link contains, and it is a first line, not a guarantee: an
 * administrator can block and release names (see `InstanceSettings.blockedNames` and `allowedNames`).
 */

/** `posing`: could be mistaken for someone else. `offensive`: adult, abusive or hateful. `blocked`: by an administrator. */
export type NameProblem = "posing" | "offensive" | "blocked";

export interface NameRules {
  /** A bio page speaks for itself, so more names are protected there than for a link. */
  kind: "page" | "code";
  /** Released by an administrator, whatever the lists say. */
  allowed?: readonly string[];
  /** Added by an administrator. */
  blocked?: readonly string[];
}

/** One form for names that read the same: "Pay_Pal", "pay-pal" and "paypal". */
export function nameKey(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]/g, "");
}

const DIGITS: Readonly<Record<string, string>> = {
  "0": "o",
  "3": "e",
  "4": "a",
  "5": "s",
  "7": "t",
  "8": "b",
};

/** Digits as the letters they stand for. A text of digits only is a number: "455" is nobody's word. */
function decoded(text: string, one: "i" | "l"): string {
  if (!/[a-z]/.test(text)) return text;
  return text.replace(/[0134578]/g, (digit) => DIGITS[digit] ?? one);
}

/** As it is (in "5ara" the 5 is a sound) and with digits as letters (in "a55" it is one). */
const readings = (text: string): string[] => [text, decoded(text, "i"), decoded(text, "l")];

/** For brands `i` and `l` are the same letter, because "lnstagram" and "paypaI" fool people. */
const sameLook = (text: string): string => decoded(text, "l").replace(/i/g, "l");

/** Matches the word with any letter held longer: "fuuuck". A doubled letter has to stay doubled. */
function stretched(word: string): string {
  return word.replace(/(.)\1*/g, (run, char: string) =>
    run.length > 1 ? `${char}{${run.length},}` : `${char}+`,
  );
}

/** Look-alikes count from five letters on: shorter ones are other words ("claus" is not "CIA US"). */
const LOOK_ALIKE_FROM = 5;
const lookAlikes = (words: readonly string[]) =>
  words.filter((word) => word.length >= LOOK_ALIKE_FROM).map(sameLook);
const longBrands: ReadonlySet<string> = new Set(lookAlikes(BRANDS));
const brands: ReadonlySet<string> = new Set([...BRANDS, ...longBrands]);
const posingCode: ReadonlySet<string> = new Set([...POSING, ...lookAlikes(POSING)]);
const posingPage: ReadonlySet<string> = new Set([...posingCode, ...POSING_PAGE, ...lookAlikes(POSING_PAGE)]);
const exact: ReadonlySet<string> = new Set(EXACT);
const wordsAlone: ReadonlySet<string> = new Set(WORDS);
const rude: ReadonlySet<string> = new Set([...WORDS, ...MIXED]);
const fillers: ReadonlySet<string> = new Set(FILLERS);
const strong = new RegExp(STRONG.map(stretched).join("|"));
const innocent = new RegExp(INNOCENT.join("|"), "g");
const ownName = sameLook(APP_NAME.toLowerCase());
const LONGEST = Math.max(...[...brands, ...posingPage, ...rude, ...fillers].map((word) => word.length));

/** "BigApple-2024_x" → big, apple, 2024, x. */
function tokens(name: string): string[] {
  return name
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
}

/** The words of a name, plus short pieces next to each other as one: "f_u_c_k", but not "push_it". */
function words(parts: readonly string[]): string[] {
  const result = [...parts];
  let run = "";
  for (const part of [...parts, "end"]) {
    if (part.length <= 2) run += part;
    else {
      if (run.length > 2) result.push(run);
      run = "";
    }
  }
  return result;
}

/** With letters that are held for effect shortened: "seeexy", "tiits" stays. */
const shortened = (text: string): string[] => [
  ...new Set([text, text.replace(/([a-z])\1{2,}/g, "$1"), text.replace(/([a-z])\1{2,}/g, "$1$1")]),
];

/** Whether a text is made of nothing but `core` words, `around` words and digits, with at least one `core` word. */
function madeOf(
  text: string,
  core: ReadonlySet<string>,
  around: ReadonlySet<string>,
  read: (piece: string) => string[],
): boolean {
  // Which positions can be reached from the start, before and after a core word.
  const before = new Set([0]);
  const after = new Set<number>();
  for (let from = 0; from < text.length; from++) {
    if (!before.has(from) && !after.has(from)) continue;
    const step = (to: number, isCore: boolean) => {
      if (after.has(from) || isCore) after.add(to);
      if (before.has(from) && !isCore) before.add(to);
    };
    if (/\d/.test(text.charAt(from))) step(from + 1, false);
    for (let to = from + 1; to <= Math.min(text.length, from + LONGEST); to++) {
      for (const piece of read(text.slice(from, to))) {
        if (core.has(piece)) step(to, true);
        if (around.has(piece)) step(to, false);
      }
    }
  }
  return after.has(text.length);
}

function isOffensive(name: string): boolean {
  const pieces = words(tokens(name));
  for (const piece of pieces) {
    if (readings(piece).some((text) => strong.test(text.replace(innocent, "-")))) return true;
    const bare = piece.replace(/^\d+|\d+$/g, "");
    if (
      [piece, bare]
        .flatMap(shortened)
        .flatMap(readings)
        .some((text) => wordsAlone.has(text))
    )
      return true;
  }
  return shortened(nameKey(name).replace(innocent, "-")).some((text) =>
    madeOf(text, rude, fillers, readings),
  );
}

function isPosing(name: string, kind: NameRules["kind"]): boolean {
  const key = nameKey(name);
  if (sameLook(key).includes(ownName)) return true;
  if (kind === "page" && exact.has(key)) return true;
  const around = kind === "page" ? posingPage : posingCode;
  const read = (piece: string) =>
    piece.length < LOOK_ALIKE_FROM ? readings(piece) : [piece, sameLook(piece)];
  if (shortened(key).some((text) => madeOf(text, brands, around, read))) return true;
  // "rn" is read as "m" and "vv" as "w": "arnazon".
  const merged = key.replace(/rn/g, "m").replace(/vv/g, "w");
  return merged !== key && madeOf(merged, longBrands, around, read);
}

/** Why a name cannot be taken, or `null` when it can. */
export function nameProblem(
  name: string,
  { kind, allowed = [], blocked = [] }: NameRules,
): NameProblem | null {
  const key = nameKey(name);
  const listed = (names: readonly string[]) => names.some((one) => nameKey(one) === key);
  if (listed(allowed)) return null;
  if (listed(blocked)) return "blocked";
  if (isOffensive(name)) return "offensive";
  return isPosing(name, kind) ? "posing" : null;
}

const SHORT_RUDE = [...WORDS, ...MIXED].filter((word) => word.length <= 6);

/** For codes nobody chose: no rude word in any position, even by accident and across upper and lower case. */
export function isCleanRandomCode(code: string): boolean {
  return readings(code.toLowerCase()).every(
    (text) => !strong.test(text) && !SHORT_RUDE.some((word) => text.includes(word)),
  );
}

/** For people. Says what to do next, without repeating the name. */
export const NAME_PROBLEM_MESSAGES: Readonly<Record<NameProblem, string>> = {
  posing: "This name is protected, so nobody can pose as its owner. Please choose another",
  offensive: "This name is not allowed here, please choose another",
  blocked: "This name is not available, please choose another",
};
