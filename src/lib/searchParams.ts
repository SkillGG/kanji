export const SEARCH_PARAMS = {
  QUERY: "q",
  KANJI_QUERY: "qk",
  WORD_QUERY: "qw",

  PAGE: "p",
  WORD_PAGE: "wp",
  KANJI_PAGE: "kp",

  KANJI_PER_PAGE: "kpp",
  WORDS_PER_PAGE: "wpp",

  LENGTH: "l",
  MODE: "mode",
  CUSTOMRANGE: "cr",
  TAG: "t",
  SEED: "s",
  INDEX: "cx",
} as const;

/**
 * `URLSearchParams` with extended `.set` to feature defaultValue behavior
 */
export class URLSearchParamsWithDefault extends URLSearchParams {
  static removeOnDefault = true;
  /** By default this function checks the equality with **`===`** and emptiness with **`!value`** */
  static isValueDefault(
    v: (string | number) | (string | number)[],
    dv?: (string | number) | (string | number)[],
  ): boolean {
    return (dv !== undefined && dv === v) || (dv === undefined && !v);
  }

  /**
   * The **`set()`** method of the URLSearchParams interface sets the value associated with a given search parameter to the given value.
   *
   * [MDN Reference](https://developer.mozilla.org/docs/Web/API/URLSearchParams/set)
   *
   * This extension adds default value handling and accepts numbers as values.
   * @param defaultValue Default value of the param. Change `URLSearchParamsWithDefault.removeOnDefault` and `URLSearchParamsWithDefault.isValueDefault` to change default behavior.
   */
  set(
    key: string,
    value: string | number,
    defaultValue?: string | number,
  ): void;
  set(
    key: string,
    value: (string | number)[],
    defaultValue?: (string | number)[],
  ): void;
  set(
    key: string,
    value: (string | number) | (string | number)[],
    defaultValue?: (string | number) | (string | number)[],
  ) {
    if (typeof value !== "object") {
      super.set(key, `${value}`);
      if (
        URLSearchParamsWithDefault.removeOnDefault &&
        URLSearchParamsWithDefault.isValueDefault(value, defaultValue)
      )
        this.delete(key);
    } else {
      this.delete(key);
      if (
        !URLSearchParamsWithDefault.removeOnDefault ||
        !defaultValue ||
        !Array.isArray(defaultValue) ||
        !defaultValue.every((dv) => value.includes(dv)) ||
        !value.every((c) => defaultValue.includes(c))
      )
        for (const v of value) {
          this.append(key, `${v}`);
        }
    }
  }
}
