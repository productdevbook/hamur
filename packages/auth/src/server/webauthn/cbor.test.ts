import { describe, expect, test } from "bun:test"
import { decodeCBOR, decodeCBORItem, MAX_CBOR_BYTES } from "./cbor.ts"

const hex = (text: string) => Uint8Array.from(text.match(/../g) ?? [], (pair) => parseInt(pair, 16))
const decode = (text: string) => decodeCBOR(hex(text))

describe("RFC 8949 Appendix A, the definite items without tags", () => {
  const vectors: Array<[string, unknown]> = [
    ["00", 0],
    ["01", 1],
    ["0a", 10],
    ["17", 23],
    ["1818", 24],
    ["1819", 25],
    ["1864", 100],
    ["1903e8", 1000],
    ["1a000f4240", 1000000],
    ["1b000000e8d4a51000", 1000000000000],
    ["1bffffffffffffffff", 18446744073709551615n],
    ["3bffffffffffffffff", -18446744073709551616n],
    ["20", -1],
    ["29", -10],
    ["3863", -100],
    ["3903e7", -1000],
    ["f90000", 0],
    ["f93c00", 1],
    ["fb3ff199999999999a", 1.1],
    ["f93e00", 1.5],
    ["f97bff", 65504],
    ["fa47c35000", 100000],
    ["fa7f7fffff", 3.4028234663852886e38],
    ["fb7e37e43c8800759c", 1.0e300],
    ["f90001", 5.960464477539063e-8],
    ["f90400", 0.00006103515625],
    ["f9c400", -4],
    ["fbc010666666666666", -4.1],
    ["f97c00", Infinity],
    ["f9fc00", -Infinity],
    ["fa7f800000", Infinity],
    ["faff800000", -Infinity],
    ["fb7ff0000000000000", Infinity],
    ["fbfff0000000000000", -Infinity],
    ["f4", false],
    ["f5", true],
    ["f6", null],
    ["f7", undefined],
    ["f0", { simple: 16 }],
    ["f8ff", { simple: 255 }],
    ["40", new Uint8Array()],
    ["4401020304", new Uint8Array([1, 2, 3, 4])],
    ["60", ""],
    ["6161", "a"],
    ["6449455446", "IETF"],
    ["62225c", '"\\'],
    ["62c3bc", "ü"],
    ["63e6b0b4", "水"],
    ["64f0908591", "𐅑"],
    ["80", []],
    ["83010203", [1, 2, 3]],
    ["8301820203820405", [1, [2, 3], [4, 5]]],
    ["98190102030405060708090a0b0c0d0e0f101112131415161718181819", Array.from({ length: 25 }, (_, i) => i + 1)],
    ["a0", new Map()],
    [
      "a201020304",
      new Map([
        [1, 2],
        [3, 4],
      ]),
    ],
    [
      "a26161016162820203",
      new Map<unknown, unknown>([
        ["a", 1],
        ["b", [2, 3]],
      ]),
    ],
    ["826161a161626163", ["a", new Map([["b", "c"]])]],
    [
      "a56161614161626142616361436164614461656145",
      new Map(["a", "b", "c", "d", "e"].map((key) => [key, key.toUpperCase()])),
    ],
  ]
  for (const [encoded, expected] of vectors) {
    test(encoded, () => {
      expect(decode(encoded)).toEqual(expected)
    })
  }

  test("-0.0 and the three NaN widths", () => {
    expect(Object.is(decode("f98000"), -0)).toBe(true)
    for (const encoded of ["f97e00", "fa7fc00000", "fb7ff8000000000000"])
      expect(Number.isNaN(decode(encoded))).toBe(true)
  })
})

describe("what the decoder refuses", () => {
  const refused: Array<[string, string]> = [
    ["c074323031332d30332d32315432303a30343a30305a", 'a tag (RFC 8949 A: 0("2013-03-21T20:04:00Z"))'],
    ["c249010000000000000000", "a bignum tag"],
    ["5f42010243030405ff", "an indefinite byte string"],
    ["7f657374726561646d696e67ff", "an indefinite text string"],
    ["9fff", "an indefinite array"],
    ["bf61610161629f0203ffff", "an indefinite map"],
    ["ff", "a lone break"],
    ["1c", "reserved additional information"],
    ["f818", "a two-byte simple value below 32"],
    ["1a0001", "an argument cut short"],
    ["450102", "a byte string past the input"],
    ["62c3", "a text string past the input"],
    ["62c328", "invalid UTF-8"],
    ["a201020103", "a repeated map key"],
    ["0001", "bytes after the item"],
    ["", "no item"],
  ]
  for (const [encoded, what] of refused) {
    test(what, () => {
      expect(() => decode(encoded)).toThrow()
    })
  }

  test("16 levels of arrays decode, 17 do not", () => {
    expect(decode(`${"81".repeat(16)}00`)).toEqual([[[[[[[[[[[[[[[[0]]]]]]]]]]]]]]]])
    expect(() => decode(`${"81".repeat(17)}00`)).toThrow("CBOR nests deeper than 16")
    expect(() => decode(`${"a101".repeat(17)}00`)).toThrow("CBOR nests deeper than 16")
  })

  test("an input over 64 KB is refused before it is read", () => {
    const bytes = new Uint8Array(MAX_CBOR_BYTES + 1)
    expect(() => decodeCBOR(bytes)).toThrow(`CBOR input is over ${MAX_CBOR_BYTES} bytes`)
    expect(decodeCBOR(new Uint8Array([0x59, 0xff, 0xfc, ...new Uint8Array(0xfffc)]))).toHaveLength(0xfffc)
  })
})

test("decodeCBORItem stops at the end of its item, for a COSE key followed by extensions", () => {
  expect(decodeCBORItem(hex("ffa1010200"), 1)).toEqual({ value: new Map([[1, 2]]), end: 4 })
})
