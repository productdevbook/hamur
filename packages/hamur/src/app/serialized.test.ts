import { expect, test } from "bun:test"
import type { MarkdownDocument, MdNode, MdRoot } from "../markdown/index.ts"
import type { ActionFailure } from "./action.ts"
import type { HamurError } from "./error.ts"
import type { JsonSerialized, NotSerializable, Serialized, SerializedLoad } from "./serialized.ts"

type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false
const same = <T extends true>(): T | void => {}
const value = <T>(): T => ({}) as T

class Price {
  amount = 1
  format(): string {
    return ""
  }
}

class Money {
  cents = 1
  toJSON(): { cents: number } {
    return { cents: this.cents }
  }
}

test("Serialized keeps what the payload carries and maps members", () => {
  same<
    Equal<
      Serialized<{ at: Date; url: URL; re: RegExp; n: bigint; u: undefined; nil: null }>,
      { at: Date; url: URL; re: RegExp; n: bigint; u: undefined; nil: null }
    >
  >()
  same<Equal<Serialized<{ bytes: Uint8Array; buffer: ArrayBuffer }>, { bytes: Uint8Array; buffer: ArrayBuffer }>>()
  same<Equal<Serialized<Map<string, { at: Date }>>, Map<string, { at: Date }>>>()
  same<Equal<Serialized<Set<number>>, Set<number>>>()
  same<
    Equal<
      Serialized<{ post?: { title: string; tags: readonly string[] } }>,
      { post?: { title: string; tags: readonly string[] } }
    >
  >()
  same<Equal<Serialized<[Date, number]>, [Date, number]>>()
  same<Equal<Serialized<Error>, Error>>()
  same<Equal<Serialized<HamurError<{ at: Date }>>, Error & { status: number; data: { at: Date } }>>()
  same<Equal<Serialized<ActionFailure<{ field: string }>>, ActionFailure<{ field: string }>>>()
  same<Equal<Serialized<unknown>, unknown>>()
  same<Equal<Serialized<any>, any>>()
  same<Equal<Serialized<void>, void>>()
  same<Equal<Serialized<string | { at: Date }>, string | { at: Date }>>()
})

class QuotaError extends Error {
  limit = 1
}

test("Serialized maps an Error and a subclass to Error, and an object with name and message as an object", () => {
  type Entry = { id: number; name: string; message: string }
  same<Equal<Serialized<{ entry: Entry }>, { entry: Entry }>>()
  same<Equal<Serialized<Entry>["id"], number>>()
  same<Equal<Serialized<{ name: string; message: string }>, { name: string; message: string }>>()
  same<Equal<Serialized<{ name: string; message: string; at: Date }>["at"], Date>>()
  same<Equal<Serialized<QuotaError>, Error>>()
  same<Equal<Serialized<Error>, Error>>()
  same<Equal<Serialized<TypeError>, Error>>()
})

test("JsonSerialized keeps an object with name and message and refuses an Error", () => {
  type Entry = { id: number; name: string; message: string }
  same<Equal<JsonSerialized<{ entry: Entry }>, { entry: Entry }>>()
  same<
    Equal<
      JsonSerialized<{ error: QuotaError }>["error"],
      NotSerializable<"not serializable: output.error is an instance of Error, which JSON cannot carry; return plain data on a route">
    >
  >()
})

test("Serialized marks what the serializer throws on, one message per kind, naming the path", () => {
  same<
    Equal<
      Serialized<{ save(): void }>["save"],
      NotSerializable<"not serializable: data.save is a function; the payload cannot carry it">
    >
  >()
  same<
    Equal<
      Serialized<{ id: symbol }>["id"],
      NotSerializable<"not serializable: data.id is a symbol; the payload cannot carry it">
    >
  >()
  same<
    Equal<
      Serialized<{ money: Money }>["money"],
      NotSerializable<"not serializable: data.money is an instance of a class with toJSON; register it in app/transport.ts">
    >
  >()
  same<
    Equal<
      Serialized<{ list: Array<{ p: Promise<number> }> }>["list"][number]["p"],
      NotSerializable<"not serializable: data.list[].p is an instance of Promise; register it in app/transport.ts">
    >
  >()
  same<
    Equal<
      Serialized<{ price: Price }>["price"],
      {
        amount: number
        format: NotSerializable<"not serializable: data.price.format is a function; the payload cannot carry it">
      }
    >
  >()
  const data = value<Serialized<{ post: { title: string; save(): void }; at: Date }>>()
  expect(typeof data).toBe("object")
  void (() => data.at.getTime())
  void (() => data.post.title.length)
  // @ts-expect-error not serializable: data.post.save is a function
  void (() => data.post.save())
  // @ts-expect-error a toJSON class is not kept unless app/transport.ts registers it
  void (() => value<Serialized<{ money: Money }>>().money.cents)
  // @ts-expect-error a Promise does not cross the payload
  void (() => value<Serialized<{ later: Promise<number> }>>().later.then(() => {}))
})

test("SerializedLoad keeps a load result's top-level Promise<V> as Promise<Serialized<V>>; a nested promise is still refused", () => {
  type Load = {
    product: { at: Date }
    reviews: Promise<Array<{ at: Date; save(): void }>>
    later?: Promise<Map<string, bigint>>
  }
  type Data = SerializedLoad<Load>
  same<Equal<Data["product"], { at: Date }>>()
  same<Equal<Awaited<Data["reviews"]>[number]["at"], Date>>()
  same<
    Equal<
      Awaited<Data["reviews"]>[number]["save"],
      NotSerializable<"not serializable: data.reviews[].save is a function; the payload cannot carry it">
    >
  >()
  same<Equal<Data["later"], Promise<Map<string, bigint>> | undefined>>()
  same<Equal<SerializedLoad<{ a: { at: Date }; b: number }>, Serialized<{ a: { at: Date }; b: number }>>>()
  same<
    Equal<
      SerializedLoad<{ a: { p: Promise<number> } }>["a"]["p"],
      NotSerializable<"not serializable: data.a.p is an instance of Promise; register it in app/transport.ts">
    >
  >()
  same<Equal<SerializedLoad<unknown>, unknown>>()
  void (() => value<Data>().reviews.then((list) => list[0]?.at.getTime()))
  expect(true).toBe(true)
})

test("SerializedLoad of a blocking = false load's Promise<V> is Promise<Serialized<V>>", () => {
  type Data = SerializedLoad<Promise<{ stats: { at: Date }; n: number }>>
  same<Equal<Data, Promise<Serialized<{ stats: { at: Date }; n: number }>>>>()
  same<Equal<Awaited<Data>["stats"]["at"], Date>>()
  void (() => value<Data>().then((data) => data.stats.at.getTime()))
  expect(true).toBe(true)
})

interface Tree {
  at: Date
  save?: () => void
  children: Tree[]
}

type Deep<N extends number, Seen extends unknown[] = []> = Seen["length"] extends N
  ? { leaf: Date; fn: () => void }
  : { next: Deep<N, [...Seen, 1]> }
type Walk<T, N extends number, Seen extends unknown[] = []> = Seen["length"] extends N
  ? T
  : T extends { next: infer U }
    ? Walk<U, N, [...Seen, 1]>
    : never

test("a recursive or deep type maps at every level; past the counted levels the path in a message is …", () => {
  type J = JsonSerialized<Tree>
  same<
    Equal<
      J["children"][number]["children"][number]["children"][number]["children"][number]["children"][number]["children"][number]["children"][number]["children"][number]["children"][number]["children"][number]["children"][number]["children"][number]["children"][number]["children"][number]["children"][number]["children"][number]["children"][number]["children"][number]["at"],
      string
    >
  >()
  type S = Serialized<Tree>
  same<
    Equal<
      S["children"][number]["children"][number]["children"][number]["children"][number]["children"][number]["children"][number]["children"][number]["children"][number]["children"][number]["children"][number]["children"][number]["children"][number]["children"][number]["children"][number]["children"][number]["children"][number]["children"][number]["children"][number]["at"],
      Date
    >
  >()
  same<
    Equal<
      S["children"][number]["save"],
      NotSerializable<"not serializable: data.children[].save is a function; the payload cannot carry it"> | undefined
    >
  >()
  same<
    Equal<
      Walk<Serialized<Deep<30>>, 30>["fn"],
      NotSerializable<"not serializable: … is a function; the payload cannot carry it">
    >
  >()
  same<Equal<Walk<Serialized<Deep<30>>, 30>["leaf"], Date>>()
  same<Equal<Walk<JsonSerialized<Deep<30>>, 30>["leaf"], string>>()
  same<
    Equal<
      Walk<JsonSerialized<Deep<30>>, 30>["fn"],
      NotSerializable<"not serializable: … is a function, which JSON cannot carry; return plain data on a route">
    >
  >()
  const tree = value<JsonSerialized<Tree>>()
  void (() =>
    // @ts-expect-error a Date arrives as a string at every level
    tree.children[0]!.children[0]!.children[0]!.children[0]!.children[0]!.children[0]!.children[0]!.at.getTime())
})

type JsonTree = { name: string; meta: { [key: string]: string | number | null }; children: JsonTree[] }
interface TreeNode {
  name: string
  children: TreeNode[]
}
type Cell = Date | Cell[]
type JsonCell = string | JsonCell[]
type Callback = (() => void) | Callback[]

test("a type the serializer keeps as it is comes back unchanged, a recursive array or tuple too", () => {
  same<Equal<Serialized<MdRoot>, MdRoot>>()
  same<Equal<Serialized<{ ast: MdRoot }>, { ast: MdRoot }>>()
  same<Equal<Serialized<{ ast: MdRoot; save(): void }>["ast"], MdRoot>>()
  same<Equal<Serialized<MarkdownDocument>["ast"], MdRoot>>()
  same<Equal<JsonSerialized<{ ast: MdRoot }>, { ast: MdRoot }>>()
  same<Equal<JsonSerialized<{ ast: MdRoot; at: Date }>, { ast: MdRoot; at: string }>>()
  same<Equal<Serialized<JsonTree>, JsonTree>>()
  same<Equal<JsonSerialized<JsonTree>, JsonTree>>()
  same<Equal<Serialized<TreeNode>, TreeNode>>()
  same<Equal<JsonSerialized<TreeNode>, TreeNode>>()
  same<Equal<Serialized<Cell>, Cell>>()
  const rendered: MdNode | MdNode[] | MarkdownDocument = value<Serialized<{ ast: MdRoot }>>().ast
  const tree: TreeNode = value<Serialized<TreeNode>>()
  expect([rendered, tree]).toHaveLength(2)
})

test("a recursive array maps every level: a Date becomes a string in JSON, a function is refused", () => {
  same<Equal<JsonSerialized<Cell>, JsonCell>>()
  same<Equal<JsonSerialized<{ rows: Cell[][] }>, { rows: JsonCell[][] }>>()
  type Mapped = Serialized<Callback>
  same<
    Equal<
      Extract<Mapped, NotSerializable<string>>,
      NotSerializable<"not serializable: data is a function; the payload cannot carry it">
    >
  >()
  same<
    Equal<
      Extract<Exclude<Mapped, NotSerializable<string>>[number], NotSerializable<string>>,
      NotSerializable<"not serializable: data[] is a function; the payload cannot carry it">
    >
  >()
  const cell: JsonCell = value<JsonSerialized<Cell>>()
  expect(typeof cell).toBe("object")
})

test("JsonSerialized is what a route's JSON answer holds", () => {
  same<Equal<JsonSerialized<{ at: Date; url: URL }>, { at: string; url: string }>>()
  same<Equal<JsonSerialized<{ money: Money }>, { money: { cents: number } }>>()
  same<
    Equal<
      JsonSerialized<{ a: string; b?: number; c: string | undefined; d: undefined }>,
      { a: string; b?: number; c?: string }
    >
  >()
  same<Equal<JsonSerialized<{ list: { at: Date }[] }>, { list: { at: string }[] }>>()
  same<Equal<JsonSerialized<{ nested: { deeper: { at: Date } } }>, { nested: { deeper: { at: string } } }>>()
  same<Equal<JsonSerialized<[Date, number]>, [string, number]>>()
  same<Equal<JsonSerialized<Response>, Response>>()
  same<Equal<JsonSerialized<unknown>, unknown>>()
  same<Equal<JsonSerialized<void>, void>>()
  same<Equal<JsonSerialized<{ a: string } | undefined>, { a: string } | undefined>>()
})

test("JsonSerialized marks what JsonSafe refuses instead of mapping it to {}", () => {
  same<
    Equal<
      JsonSerialized<{ m: Map<string, number> }>["m"],
      NotSerializable<"not serializable: output.m is an instance of Map, which JSON cannot carry; return plain data on a route">
    >
  >()
  same<
    Equal<
      JsonSerialized<{ s: Set<number> }>["s"],
      NotSerializable<"not serializable: output.s is an instance of Set, which JSON cannot carry; return plain data on a route">
    >
  >()
  same<
    Equal<
      JsonSerialized<{ n: bigint }>["n"],
      NotSerializable<"not serializable: output.n is a bigint, which JSON cannot carry; return plain data on a route">
    >
  >()
  same<
    Equal<
      JsonSerialized<{ re: RegExp }>["re"],
      NotSerializable<"not serializable: output.re is an instance of RegExp, which JSON cannot carry; return plain data on a route">
    >
  >()
  same<
    Equal<
      JsonSerialized<{ f(): void }>["f"],
      NotSerializable<"not serializable: output.f is a function, which JSON cannot carry; return plain data on a route">
    >
  >()
  same<
    Equal<
      JsonSerialized<(string | undefined)[]>[number],
      | string
      | NotSerializable<"not serializable: output[] is undefined as an array item, which JSON cannot carry; return plain data on a route">
    >
  >()
  const data = value<JsonSerialized<{ at: Date; m: Map<string, number> }>>()
  void (() => data.at.length)
  // @ts-expect-error a Date arrives as a string
  void (() => data.at.getTime())
  // @ts-expect-error a Map is refused, not {}
  void (() => data.m.get("x"))
})
