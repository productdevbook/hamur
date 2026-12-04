const leb = (value: number): number[] => {
  const out: number[] = []
  do {
    let byte = value & 0x7f
    value >>>= 7
    if (value) byte |= 0x80
    out.push(byte)
  } while (value)
  return out
}
const name = (text: string): number[] => {
  const bytes = [...new TextEncoder().encode(text)]
  return [...leb(bytes.length), ...bytes]
}
const vec = (items: number[][]): number[] => [...leb(items.length), ...items.flat()]
const section = (id: number, body: number[]): number[] => [id, ...leb(body.length), ...body]
const body = (code: number[]): number[] => [...leb(code.length + 1), 0x00, ...code]
const binary = (...sections: number[][]): Uint8Array<ArrayBuffer> =>
  new Uint8Array([0x00, 0x61, 0x73, 0x6d, 0x01, 0x00, 0x00, 0x00, ...sections.flat()])

const I32 = 0x7f
const I64 = 0x7e
const F32 = 0x7d
const F64 = 0x7c
const FUNC = 0x60
const LOCAL_GET = 0x20
const CALL = 0x10
const END = 0x0b

/** A hand-written module exporting `add(a: i32, b: i32): i32`. */
export function addWasm(): Uint8Array<ArrayBuffer> {
  return binary(
    section(1, vec([[FUNC, ...vec([[I32], [I32]]), ...vec([[I32]])]])),
    section(3, vec([[0]])),
    section(7, vec([[...name("add"), 0x00, 0]])),
    section(10, vec([body([LOCAL_GET, 0, LOCAL_GET, 1, 0x6a, END])])),
  )
}

/** A module importing `double(i32): i32` from `module` and exporting `quad(x: i32): i32`, which calls it twice. */
export function quadWasm(module: string): Uint8Array<ArrayBuffer> {
  return binary(
    section(1, vec([[FUNC, ...vec([[I32]]), ...vec([[I32]])]])),
    section(2, vec([[...name(module), ...name("double"), 0x00, 0]])),
    section(3, vec([[0]])),
    section(7, vec([[...name("quad"), 0x00, 1]])),
    section(10, vec([body([LOCAL_GET, 0, CALL, 0, CALL, 0, END])])),
  )
}

/**
 * A module for the interface reader only (its code section is absent): `split(i64, f64) -> (i32, f32)`, `none()`, a memory, a
 * mutable `i32` global and an export whose name is not an identifier.
 */
export function shapesWasm(): Uint8Array<ArrayBuffer> {
  return binary(
    section(0, [...name("note"), 1, 2, 3]),
    section(
      1,
      vec([
        [FUNC, ...vec([[I64], [F64]]), ...vec([[I32], [F32]])],
        [FUNC, ...vec([]), ...vec([])],
      ]),
    ),
    section(3, vec([[0], [1]])),
    section(5, vec([[0x00, 1]])),
    section(6, vec([[I32, 0x01, 0x41, 0x00, END]])),
    section(
      7,
      vec([
        [...name("split"), 0x00, 0],
        [...name("none"), 0x00, 1],
        [...name("memory"), 0x02, 0],
        [...name("count"), 0x03, 0],
        [...name("my-name"), 0x00, 1],
      ]),
    ),
  )
}
