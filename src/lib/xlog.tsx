import { noop } from "./utils";

type BLPossiblestyles =
  | `background`
  | "background-attachment"
  | "background-clip"
  | "background-color"
  | "background-image"
  | "background-origin"
  | "background-position"
  | "background-repeat"
  | "background-size"
  | "border"
  | "border-width"
  | "border-style"
  | "border-color"
  | "border-radius"
  | "box-decoration-break"
  | "clear"
  | "float"
  | "color"
  | "cursor"
  | "display"
  | "font"
  | "font-family"
  | "font-size"
  | "font-width"
  | "font-style"
  | "font-variant"
  | "font-weight"
  | "line-height"
  | "margin"
  | "outline"
  | "outline-width"
  | "outline-style"
  | "outline-color"
  | "padding"
  | `text-${string}`
  | `white-space`
  | "word-spacing"
  | "word-break"
  | "writing-mode";

type BLStyles = Partial<Record<BLPossiblestyles, string>>;

const parseStylesToText = (s: BLStyles) => {
  const fStyle = { ...BLog.DEFAULT_STYLE, ...s };
  const ps = Object.entries(fStyle)
    .map(([k, v]) => (v ? `${k}:${v};` : ""))
    .filter((p) => !!p)
    .join(" ");
  return ps;
};

export class BLog {
  static COLORS = {
    undefined: "#6060a0",
    NaN: "#60a060",
    null: "#a06060",
    number: "#7c6",
    text: "white",
    default: "white",
    negNumber: "#7c6",
  };
  static DEFAULT_STYLE: BLStyles = {
    color: "initial",
    background: "none",
    clear: "both",
    border: "none",
    "text-decoration": "none",
    outline: "none",
    "font-size": "1em",
  };
  static insertSpaces = true;
  space(idx: number) {
    if (idx === 0) return "";
    return BLog.insertSpaces ? " " : "";
  }
  _t: string = "";
  _o: any[] = [];
  get objs() {
    return this._o;
  }
  set objs(v) {
    this._o = v;
  }
  get txt() {
    return this._t;
  }
  set txt(v) {
    this._t = v;
  }
  items: any[];
  constructor(...items: any[]) {
    this.items = items;
    let idx = 0;
    for (const i of items) {
      if (typeof i === "string") {
        this.txt += `${this.space(idx)}%c${i}%c`;
        this.objs.push(
          parseStylesToText({ color: BLog.COLORS["text"] }),
          parseStylesToText({}),
        );
      } else if (typeof i === "number" && !isNaN(i)) {
        this.txt += `${this.space(idx)}%c%s%c`;
        this.objs.push(
          parseStylesToText({
            color: i < 0 ? BLog.COLORS["negNumber"] : BLog.COLORS["number"],
          }),
          i,
          parseStylesToText({}),
        );
      } else if (i instanceof BLText) {
        this.txt += `${this.space(idx)}${i.txt}`;
        this.objs.push(...i.objs);
      } else if (typeof i === "object" && !!i) {
        this.txt += `${this.space(idx)}%o`;
        this.objs.push(i);
      } else if (i === undefined) {
        this.txt += `${this.space(idx)}%c${i}%c`;
        this.objs.push(
          parseStylesToText({ color: BLog.COLORS["undefined"] }),
          parseStylesToText({}),
        );
      } else if (isNaN(i)) {
        this.txt += `${this.space(idx)}%c${i}%c`;
        this.objs.push(
          parseStylesToText({ color: BLog.COLORS["NaN"] }),
          parseStylesToText({}),
        );
      } else if (null === i) {
        this.txt += `${this.space(idx)}%cnull%c`;
        this.objs.push(
          parseStylesToText({ color: BLog.COLORS["null"] }),
          parseStylesToText({}),
        );
      } else {
        this.txt += `${this.space(idx)}%c%s%c`;
        this.objs.push(
          parseStylesToText({ color: BLog.COLORS["default"] }),
          i,
          parseStylesToText({}),
        );
      }
      idx++;
    }
  }
  log() {
    return [this.txt, ...this.objs];
  }
}

Object.defineProperty(BLog.prototype, "_t", { enumerable: false });
Object.defineProperty(BLog.prototype, "_o", { enumerable: false });

class BLText extends BLog {
  styles: BLStyles = {};
  constructor(text: string, styles: BLStyles = {}) {
    super();
    this.styles = styles;
    this.txt = text;
  }
  get objs() {
    return [parseStylesToText(this.styles), parseStylesToText({})];
  }
  set objs(v) {
    throw new Error("Cannot change objects in BLText!");
  }
  get txt() {
    return `%c${this._t}%c`;
  }
  set txt(t) {
    this._t = t;
  }
}

export const blog = (...t: any[]) => new BLog(...t).log();

class Colorizer extends BLText {
  constructor(t: string) {
    super(t);
  }

  color(c: string) {
    this.styles.color = c;
    return this;
  }

  bg(bg: string) {
    this.styles.background = bg;
    return this;
  }

  size(size: number) {
    this.styles["font-size"] = `${size}px`;
    return this;
  }

  value(text: string) {
    this._t = text;
    return this;
  }

  text(parameter: string, value: string) {
    if (!parameter) return this;
    this.styles[`text-${parameter}`] = value;
    return this;
  }

  css(param: keyof typeof this.styles, value: string) {
    if (!param) return this;
    this.styles[param] = value;
    return this;
  }

  get bold() {
    this.styles["font-weight"] = "bold";
    return this;
  }

  get red() {
    return this.color("red");
  }
  get blue() {
    return this.color("blue");
  }
  get green() {
    return this.color("green");
  }
  get yellow() {
    return this.color("yellow");
  }
  get orange() {
    return this.color("orange");
  }
  get pink() {
    return this.color("pink");
  }
  get purple() {
    return this.color("purple");
  }
  get brown() {
    return this.color("brown");
  }
  get gray() {
    return this.color("gray");
  }
  get bgRed() {
    return this.bg("red");
  }
  get bgBlue() {
    return this.bg("blue");
  }
  get bgGreen() {
    return this.bg("green");
  }
  get bgYellow() {
    return this.bg("yellow");
  }
  get bgOrange() {
    return this.bg("orange");
  }
  get bgPink() {
    return this.bg("pink");
  }
  get bgPurple() {
    return this.bg("purple");
  }
  get bgBrown() {
    return this.bg("brown");
  }
  get bgGray() {
    return this.bg("gray");
  }

  get italic() {
    this.styles["font-style"] = "italic";
    return this;
  }
  get underline() {
    this.styles["text-decoration"] = "underline";
    return this;
  }
  get strike() {
    this.styles["text-decoration"] = "line-through";
    return this;
  }
  get dim() {
    this.styles.color = "#94a3b8";
    return this;
  }
  get mono() {
    this.styles["font-family"] = "ui-monospace, monospace";
    return this;
  }

  pad(v: string | number = "2px 6px") {
    this.styles.padding = typeof v === "number" ? `${v}px` : v;
    return this;
  }
  rounded(r: string | number = 4) {
    this.styles["border-radius"] = typeof r === "number" ? `${r}px` : r;
    return this;
  }
  border(b = "1px solid currentColor") {
    this.styles.border = b;
    return this;
  }

  get nyi() {
    return this.value("To be implemented").err.size(20);
  }
  get badge() {
    return this.bold.pad("1px 6px").rounded(4);
  }
  get ok() {
    return this.badge.color("#052e16").bg("#4ade80");
  }
  get warn() {
    return this.badge.color("#422006").bg("#facc15");
  }
  get err() {
    return this.badge.color("#ffffff").bg("#ef4444");
  }
  get info() {
    return this.badge.color("#082f49").bg("#38bdf8");
  }
}

const c = (t?: string) => new Colorizer(t ?? "");

/** A creator of a colored console.log builder!
 *
 * Example use:
 *
 * `log(log.c("Hello").red.size(20))();`
 *
 * `log(log.c().ok.value("Hi!"))();`
 *
 * !!! REMEMBER TO CALL `log(...)()` !!!
 */
export const log: ((...x: any[]) => () => void) & {
  c: Colorizer;
} = ((...a: any[]) => console.log.bind(console, ...blog(...a))) as unknown as ((
  ...x: any[]
) => () => void) & {
  c: Colorizer;
};

Object.assign(log, {
  get c() {
    return c();
  },
});

const logged = new Map<string, number>();
export const logOnce = (
  options: { id: string; count: number } | string,
  ...vals: any
) => {
  const lId = typeof options === "string" ? options : options.id;
  const times = typeof options === "string" ? 1 : options.count;

  const n = logged.get(lId) ?? 0;
  if (n < times) {
    logged.set(lId, n + 1);

    return log(`[${lId}${times === 1 ? "" : `(${n})`}]: `, ...vals);
  }
  return noop;
};
