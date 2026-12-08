import { describe, expect, test } from "vitest";
import { Multiset } from "./utils";

describe("arrSame", () => {
  const objSame = (a: number) => ({ a, b: a });
  const objDif = (a: number) => ({ a: a, b: a + 10 });

  test("empty arrs", () => expect(Multiset.equals([], [])).toBe(true));
  test("same-literal ordered", () =>
    expect(Multiset.equals([1, 2, 3], [1, 2, 3], { order: "ordered" })).toBe(
      true,
    ));
  test("same-literal order-agnostic", () =>
    expect(Multiset.equals([1, 2, 3], [1, 2, 3], { order: "agnostic" })).toBe(
      true,
    ));
  test("diff-literal order-agnostic", () =>
    expect(Multiset.equals([1, 2, 3], [1, 3, 2], { order: "agnostic" })).toBe(
      true,
    ));
  test("dif-obj order-agnostic", () =>
    expect(
      Multiset.equals([objSame(1), objSame(2)], [objSame(2), objSame(1)], {
        order: "agnostic",
        comparator(a, b) {
          return a.a === b.a;
        },
      }),
    ).toBe(true));
  test("same-obj ordered", () =>
    expect(
      Multiset.equals(
        [objSame(1), objSame(2), objSame(3)],
        [objSame(1), objSame(2), objSame(3)],
        {
          order: "ordered",
          comparator(a, b) {
            return a.a === b.a;
          },
        },
      ),
    ).toBe(true));
  test("same-obj agnostic", () =>
    expect(
      Multiset.equals(
        [objSame(1), objSame(2), objSame(3)],
        [objSame(1), objSame(2), objSame(3)],
        {
          order: "agnostic",
          comparator(a, b) {
            return a.a === b.a;
          },
        },
      ),
    ).toBe(true));
  test("same-obj ordered 2", () =>
    expect(
      Multiset.equals([objDif(1), objDif(2)], [objDif(1), objDif(2)], {
        order: "ordered",
        comparator(a, b) {
          return a.a === b.a;
        },
      }),
    ).toBe(true));
  test("same-obj agnostic 2", () =>
    expect(
      Multiset.equals([objDif(1), objDif(2)], [objDif(2), objDif(1)], {
        order: "agnostic",
        comparator(a, b) {
          return a.a === b.a && a.b === b.b;
        },
      }),
    ).toBe(true));
  test("ordered index, unordered values", () =>
    expect(
      Multiset.equals(
        [
          { a: 1, b: 12 },
          { a: 14, b: 1 },
        ],
        [
          { a: 1, b: 12 },
          { b: 12, a: 14 },
        ],
        {
          order: "ordered",
          comparator(a, b) {
            return a.a === b.a;
          },
        },
      ),
    ).toBe(true));

  test("different lengths", () => expect(Multiset.equals([], [1])).toBe(false));
  test("unordered w/ ordered", () =>
    expect(Multiset.equals([1, 2, 3], [1, 3, 2], { order: "ordered" })).toBe(
      false,
    ));
  test("duplicates 1", () =>
    expect(
      Multiset.equals([1, 2, 3], [1, 3, 2, 3], { order: "agnostic" }),
    ).toBe(false));
  test("duplicates 2 (samelen)", () =>
    expect(
      Multiset.equals([1, 2, 3, 2], [1, 3, 2, 3], { order: "agnostic" }),
    ).toBe(false));
  test("ordered, duplicates", () =>
    expect(
      Multiset.equals([1, 2, 3, 4], [1, 2, 2, 2], { order: "ordered" }),
    ).toBe(false));
  test("ordered, duplicates rev.", () =>
    expect(
      Multiset.equals([1, 2, 2, 2], [1, 2, 3, 4], { order: "ordered" }),
    ).toBe(false));
  test("dif-obj", () =>
    expect(
      Multiset.equals([objDif(1)], [objDif(2)], {
        order: "ordered",
        comparator(a, b) {
          return a.a === b.a;
        },
      }),
    ).toBe(false));
  test("dif-obj multi", () =>
    expect(
      Multiset.equals([objSame(1), objSame(2)], [objSame(3), objSame(1)], {
        order: "agnostic",
        comparator(a, b) {
          return a.a === b.a;
        },
      }),
    ).toBe(false));
  test("dif checked param", () =>
    expect(
      Multiset.equals([{ ...objDif(1), b: -1 }], [objDif(1)], {
        order: "agnostic",
        comparator(a, b) {
          return a.a === b.a && a.b === b.b;
        },
      }),
    ).toBe(false));
});

describe("arrDiff", () => {
  test("same", () =>
    expect(Multiset.difference([1, 2, 3], [1, 2, 3])).toStrictEqual([]));
  test("duplicates", () =>
    expect(Multiset.difference([1, 1, 1, 1], [2, 2, 1, 1])).toEqual([
      1, 1, 2, 2,
    ]));
  test("lit. A different", () =>
    expect(Multiset.difference([1, 2, 3], [1, 2])).toEqual([3]));
  test("lit. B different", () =>
    expect(Multiset.difference([1, 2], [1, 2, 3])).toEqual([3]));
  test("both different", () => {
    expect(Multiset.difference([1, 2, 3], [1, 2, 4])).toEqual([3, 4]);
  });
  test("obj. same", () => {
    const diff = Multiset.difference(
      [{ a: 1 }, { a: 2 }],
      [{ a: 1 }, { a: 2 }],
      {
        comparator(a, b) {
          return a.a === b.a;
        },
      },
    );
    expect(diff).toEqual([]);
  });
  test("obj. A different", () => {
    const diff = Multiset.difference([{ a: 1 }, { a: 2 }], [{ a: 1 }], {
      comparator(a, b) {
        return a.a === b.a;
      },
    });
    expect(diff).toEqual([{ a: 2 }]);
  });
  test("obj. B different", () => {
    const diff = Multiset.difference([{ a: 1 }], [{ a: 1 }, { a: 2 }], {
      comparator(a, b) {
        return a.a === b.a;
      },
    });
    expect(diff).toEqual([{ a: 2 }]);
  });
});
