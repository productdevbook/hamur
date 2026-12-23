import { afterAll, beforeAll, expect, spyOn, test } from "bun:test"
import { join } from "node:path"
import { buildFixture, type Fixture } from "../../utils/app.ts"
import { serverFunctionStub } from "../../../packages/hamur/src/app/server-function-call.ts"
import { parse, setTransport, stringify } from "../../../packages/hamur/src/shared/serialize.ts"
import { transport } from "./app/transport.ts"
import { Money } from "./shared/money.ts"

let fixture: Fixture
const idOf = (label: string) =>
  new Bun.CryptoHasher("sha256")
    .update(`#server#${label.split("#")[1]}`)
    .digest("hex")
    .slice(0, 16)
const payloadOf = (html: string) => html.match(/id="__hamur_payload">(.*?)<\/script>/)![1]!

beforeAll(async () => {
  fixture = await buildFixture("transport-react")
  setTransport([["app/transport.ts", transport]])
})

afterAll(async () => {
  setTransport([])
  await fixture?.close()
})

test('the page renders a read\'s Money and writes it into the payload as ["$P", "Money", data]; a plugin\'s Tag in state too', async () => {
  const html = await fixture.html("/price")
  expect(html).toContain("Money 12.50 EUR")
  expect(html).toContain("Tag fresh")
  const text = payloadOf(html)
  expect(text).toContain('["$P","Money",{"c":1250,"a":"EUR"}]')
  expect(text).toContain('"tag":["$P","Tag","fresh"]')
  const payload = parse(text) as { reads: { price: { price: { price: unknown } } }; state: { tag: unknown } }
  expect(payload.reads.price.price.price).toBeInstanceOf(Money)
  expect(payload.state.tag).toBe("fresh")
})

test("a server function taking and returning a Money round-trips, alone, in a batch and as a stream", async () => {
  const fetchSpy = spyOn(globalThis, "fetch").mockImplementation(((input: string, init?: RequestInit) =>
    fixture.fetch(input, init)) as typeof fetch)
  try {
    const stub = <O>(label: string, batch = false) =>
      serverFunctionStub<Money, O>(idOf(label), {
        method: "POST",
        url: `/_hamur/fn/${idOf(label)}`,
        ...(batch ? { batch: true } : {}),
      })
    const doubled = await stub<Money>("money.ts#double")(new Money(300, "USD"))
    expect(doubled).toBeInstanceOf(Money)
    expect(doubled.cents).toBe(600)
    const all = await Promise.all([
      stub<Money>("money.ts#doubleAll", true)(new Money(1, "TRY")),
      stub<Money>("money.ts#doubleAll", true)(new Money(2, "TRY")),
    ])
    expect(all.map((money) => [money instanceof Money, money.cents])).toEqual([
      [true, 2],
      [true, 4],
    ])
    const chunks: unknown[] = []
    for await (const chunk of await stub<AsyncIterable<Money>>("money.ts#countUp")(new Money(5, "EUR")))
      chunks.push(chunk)
    expect(chunks.map((money) => money instanceof Money && money.cents)).toEqual([5, 10])
  } finally {
    fetchSpy.mockRestore()
  }
})

test("the server parses a Money in a raw function request with the same transport", async () => {
  const response = await fixture.fetch(`/_hamur/fn/${idOf("money.ts#double")}`, {
    method: "POST",
    body: stringify(new Money(7, "GBP"), "input"),
    headers: { "content-type": "application/json" },
  })
  expect(response.headers.get("x-hamur-fn")).toBe("value")
  expect((parse(await response.text()) as { value: Money }).value.cents).toBe(14)
})

test("a type the server has no reviver for answers 400 naming it, for a server function", async () => {
  const message = 'payload type "Tag" has no reviver on the server; define it in app/transport.ts'
  const fn = await fixture.fetch(`/_hamur/fn/${idOf("money.ts#double")}`, {
    method: "POST",
    body: '["$P","Tag","x"]',
    headers: { "content-type": "application/json" },
  })
  expect(fn.status).toBe(400)
  expect((parse(await fn.text()) as { error: { message: string } }).error.message).toBe(message)
})

test('the static preset\'s payload file keeps the Money as ["$P", "Money", data]', async () => {
  const served = await buildFixture("transport-react", { preset: "static" })
  try {
    const text = await Bun.file(join(served.root, ".output/public/price/_payload.json")).text()
    expect(text).toContain('["$P","Money",{"c":1250,"a":"EUR"}]')
    expect((parse(text) as { reads: { price: { price: { price: unknown } } } }).reads.price.price.price).toBeInstanceOf(
      Money,
    )
  } finally {
    await served.close()
  }
})
