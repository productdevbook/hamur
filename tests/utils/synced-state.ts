import { expect } from "bun:test"

/** The app of the synced state tests; `maxKeys` leaves room for the keys every case stores before the `maxKeys` case. */
export const SYNCED_APP = {
  "app/pages/index.ts": `export default () => "home";`,
  "server/index.ts": `import { defineServer } from "hamur/server";\nimport { guard } from "./guard.ts";\nexport default defineServer({ plugins: [guard] });\n`,
  "server/guard.ts": `import { createError } from "hamur/server";
import { revoked, revoke } from "./revoked.ts";
export const guard = (server) => {
  server.hooks.hook("syncedState:access", ({ event, room, mode }) => {
    if (!event?.url) throw createError({ status: 500, message: "No event" });
    if (room === "switch" && mode === "write") revoke();
    if (room === "revoke" && mode === "read" && revoked()) throw createError({ status: 403, message: "Revoked" });
    if (room === "secret" && mode === "read" && event.url.searchParams.get("role") === "reader") throw createError({ status: 403, message: "No secret" });
    if (room === "locked" && mode === "write") throw new Error("nope");
  });
};\n`,
  "server/revoked.ts": `let off = false;\nexport const revoked = () => off;\nexport const revoke = () => void (off = true);\n`,
}
export const SYNCED_MAX_KEYS = 8
export const SYNCED_MAX_SUBSCRIPTIONS = 8
export const SYNCED_CONFIG = `{ maxKeys: ${SYNCED_MAX_KEYS}, maxSubscriptions: ${SYNCED_MAX_SUBSCRIPTIONS} }`

type Frame = Record<string, unknown>

export function syncedClient(url: string) {
  const ws = new WebSocket(url)
  const inbox: Frame[] = []
  const waiting: Array<(frame: Frame) => void> = []
  ws.onmessage = ({ data }) => {
    const frame = JSON.parse(String(data)) as Frame
    const waiter = waiting.shift()
    if (waiter) waiter(frame)
    else inbox.push(frame)
  }
  const opened = new Promise<void>((resolve, reject) => {
    ws.onopen = () => resolve()
    ws.onerror = () => reject(new Error(`no socket on ${url}`))
  })
  const next = (ms = 5_000): Promise<Frame> => {
    if (inbox.length) return Promise.resolve(inbox.shift()!)
    return new Promise((resolve, reject) => {
      const waiter = (frame: Frame) => (clearTimeout(timer), resolve(frame))
      const timer = setTimeout(() => {
        waiting.splice(waiting.indexOf(waiter), 1)
        reject(new Error(`no frame on ${url} within ${ms} ms`))
      }, ms)
      waiting.push(waiter)
    })
  }
  const send = (frame: Frame | string) => ws.send(typeof frame === "string" ? frame : JSON.stringify(frame))
  return { ws, opened, next, send, close: () => ws.close(1000) }
}

type Client = ReturnType<typeof syncedClient>

/** `queries[i]`, when given, is appended to the URL of client `i`. */
async function clients(url: string, count: number, queries: string[] = []): Promise<Client[]> {
  const opened = Array.from({ length: count }, (_, i) => syncedClient(`${url}${queries[i] ?? ""}`))
  await Promise.all(opened.map((client) => client.opened))
  return opened
}

async function using(
  url: string,
  count: number,
  run: (clients: Client[]) => Promise<void>,
  queries?: string[],
): Promise<void> {
  const opened = await clients(url, count, queries)
  try {
    await run(opened)
  } finally {
    for (const client of opened) client.close()
  }
}

const val = (room: string, key: string, ...value: unknown[]) => ({
  t: "val",
  room,
  key,
  ...(value.length ? { value: value[0] } : {}),
})
const err = (room: string, key: string, status: number, message: string) => ({ t: "err", room, key, status, message })

async function subscribed(client: Client, room: string, key: string, ...value: unknown[]): Promise<void> {
  client.send({ t: "sub", room, key })
  expect(await client.next()).toEqual(val(room, key, ...value))
}

/** The cases every runtime runs, in this order, each with fresh sockets on the route `url()`. */
export function syncedCases(url: () => string): Array<[name: string, run: () => Promise<void>]> {
  return [
    [
      "a set on socket A reaches B within 200 ms, the writer included, and a new subscriber gets the current value first",
      () =>
        using(url(), 3, async ([a, b, c]) => {
          await subscribed(a!, "r1", "count")
          await subscribed(b!, "r1", "count")
          const start = performance.now()
          a!.send({ t: "set", room: "r1", key: "count", value: 1 })
          expect(await b!.next(200)).toEqual(val("r1", "count", 1))
          expect(performance.now() - start).toBeLessThan(200)
          expect(await a!.next()).toEqual(val("r1", "count", 1))
          await subscribed(c!, "r1", "count", 1)
        }),
    ],
    [
      "a refused key answers err, its value is never sent and not stored, and the socket stays open",
      () =>
        using(
          url(),
          3,
          async ([reader, writer, other]) => {
            reader!.send({ t: "sub", room: "secret", key: "k" })
            expect(await reader!.next()).toEqual(err("secret", "k", 403, "No secret"))
            writer!.send({ t: "set", room: "secret", key: "k", value: "hidden" })
            await subscribed(writer!, "secret", "k", "hidden")
            await subscribed(reader!, "open", "k")

            await subscribed(reader!, "locked", "k")
            writer!.send({ t: "set", room: "locked", key: "k", value: 1 })
            expect(await writer!.next()).toEqual(err("locked", "k", 403, "Forbidden"))
            await subscribed(reader!, "open", "k")
            await subscribed(other!, "locked", "k")
            expect([reader!.ws.readyState, writer!.ws.readyState]).toEqual([WebSocket.OPEN, WebSocket.OPEN])
          },
          ["?role=reader"],
        ),
    ],
    [
      "a sub refused after access was revoked ends the subscription the socket held",
      () =>
        using(url(), 2, async ([a, b]) => {
          await subscribed(a!, "revoke", "k")
          await subscribed(b!, "revoke", "k")
          a!.send({ t: "set", room: "switch", key: "k", value: true })
          a!.send({ t: "sub", room: "revoke", key: "k" })
          expect(await a!.next()).toEqual(err("revoke", "k", 403, "Revoked"))
          b!.send({ t: "set", room: "revoke", key: "k", value: 1 })
          expect(await b!.next()).toEqual(val("revoke", "k", 1))
          await subscribed(a!, "open", "k")
        }),
    ],
    [
      "a socket holds at most maxSubscriptions subscriptions; an unsub frees one",
      () =>
        using(url(), 1, async ([client]) => {
          for (let i = 0; i < SYNCED_MAX_SUBSCRIPTIONS; i++) await subscribed(client!, "many", `k${i}`)
          client!.send({ t: "sub", room: "many", key: "over" })
          expect(await client!.next()).toEqual(
            err("many", "over", 413, `A synced state socket holds at most ${SYNCED_MAX_SUBSCRIPTIONS} subscriptions`),
          )
          await subscribed(client!, "many", "k0")
          client!.send({ t: "unsub", room: "many", key: "k0" })
          await subscribed(client!, "many", "over")
        }),
    ],
    [
      "a value whose JSON is above 65536 bytes answers 413 and is not stored; 65536 bytes is stored",
      () =>
        using(url(), 1, async ([client]) => {
          await subscribed(client!, "big", "k")
          client!.send({ t: "set", room: "big", key: "k", value: "x".repeat(65_535) })
          expect(await client!.next()).toEqual(err("big", "k", 413, "Synced value is above 65536 bytes"))
          const fits = "x".repeat(65_534)
          client!.send({ t: "set", room: "big", key: "k", value: fits })
          expect(await client!.next()).toEqual(val("big", "k", fits))
        }),
    ],
    [
      "unsub stops the values of that key; a frame that is not one of the shapes answers 400",
      () =>
        using(url(), 2, async ([a, b]) => {
          await subscribed(a!, "u", "k")
          await subscribed(b!, "u", "k")
          a!.send({ t: "unsub", room: "u", key: "k" })
          await subscribed(a!, "u", "other")
          b!.send({ t: "set", room: "u", key: "k", value: 2 })
          expect(await b!.next()).toEqual(val("u", "k", 2))
          await subscribed(a!, "u", "other")
          a!.send("not json")
          expect(await a!.next()).toEqual({ t: "err", status: 400, message: "Invalid synced state message" })
          a!.send({ t: "get", room: "u", key: "k" })
          expect(await a!.next()).toEqual(err("u", "k", 400, "Invalid synced state message"))
          a!.send({ t: "sub", room: "", key: "k" })
          expect(await a!.next()).toEqual(
            err("", "k", 400, "Synced room and key must be non-empty strings of at most 256 characters"),
          )
          const control = "\u0001".repeat(256)
          a!.send({ t: "sub", room: control, key: control })
          expect(await a!.next()).toEqual(
            err(control, control, 400, "Synced room and key must be non-empty strings of at most 256 characters"),
          )
        }),
    ],
  ]
}

/** Last, since it fills the store: a new key past `maxKeys` answers 413 and is not stored, and a stored key still takes a write. */
export function syncedFullCase(url: () => string): [name: string, run: () => Promise<void>] {
  return [
    "a new key past maxKeys answers 413 Synced state is full; a stored key still takes a write",
    () =>
      using(url(), 1, async ([client]) => {
        let refused = -1
        for (let i = 0; i <= SYNCED_MAX_KEYS && refused < 0; i++) {
          await subscribed(client!, "full", `k${i}`)
          client!.send({ t: "set", room: "full", key: `k${i}`, value: i })
          const answer = await client!.next()
          if (answer.t === "err") {
            expect(answer).toEqual(err("full", `k${i}`, 413, "Synced state is full"))
            refused = i
          } else expect(answer).toEqual(val("full", `k${i}`, i))
        }
        expect(refused).toBeGreaterThan(0)
        await subscribed(client!, "full", `k${refused}`)
        client!.send({ t: "set", room: "full", key: "k0", value: "again" })
        expect(await client!.next()).toEqual(val("full", "k0", "again"))
      }),
  ]
}
