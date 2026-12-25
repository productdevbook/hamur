import { afterEach, beforeEach, test, expect } from "bun:test"
import { isActionFailure } from "hamur/server"
import { fakeApp, type FakeApp } from "../../test/fake-app.ts"

let app: FakeApp
beforeEach(async () => {
  app = await fakeApp({ baseURL: "/shop/" })
})
afterEach(async () => app.close())
const name = 'Size #1 / 20%? "<é> & 中文.txt'
const visit = () => app.visit("u1")
const list = () => app.downloads.getDownloads(visit())
async function buy() {
  await app.act("benefit", "handbook", { files: [{ name, text: "résumé" }] })
  await app.act("pay", "u1", "handbook")
  await app.settle()
}
test("a listing has the original name and a local path, the download checks the visitor and live files", async () => {
  const before = app.calls.length
  expect(await list()).toEqual([])
  expect(app.calls.length).toBe(before)
  await buy()
  const event = visit()
  const files = await app.downloads.getDownloads(event)
  const { id } = files[0]!
  expect(event.response.headers.get("cache-control")).toBe("private, no-store")
  expect(files).toEqual([
    {
      id,
      benefit: "handbook",
      name,
      type: "text/plain",
      size: 8,
      version: null,
      checksum: null,
      url: "/shop/_hamur/polar/download/" + id,
    },
  ])
  const { download } = app.downloads
  const guest = await download(app.visit(undefined), id)
  expect(guest.status).toBe(302)
  expect(guest.headers.get("location")).toEndWith("/shop/account")
  await app.act("benefit", "pro", { files: [{ name: "Other", text: "other" }] })
  await app.act("pay", "u2", "pro-monthly")
  await app.settle()
  expect((await download(app.visit("u2"), id)).status).toBe(404)
  const start = app.calls.length
  for (const bad of [
    "",
    "../",
    "../" + id,
    "?",
    "%2f",
    id + "/other",
    id + "?next=https://example.com",
    id + "#a",
    id + "\r\nX: y",
  ]) {
    expect((await download(visit(), bad)).status).toBe(404)
  }
  expect(app.calls.length).toBe(start)
  const response = await download(visit(), id)
  expect(response.status).toBe(302)
  expect(response.headers.get("cache-control")).toBe("private, no-store")
  expect(response.headers.get("referrer-policy")).toBe("no-referrer")
  const location = response.headers.get("location")!
  const token = new URL(location).pathname.split("/").at(-1)!
  expect(JSON.stringify([files, app.calls, app.logs])).not.toContain(token)
  const read = () => app.page("download", token)
  const file = await read()
  expect(file.headers.get("content-disposition")).toStartWith("attachment")
  expect(await file.text()).toBe("résumé")
  await app.act("holdWebhooks")
  await app.act("refund", "u1", "handbook", { revoke: true })
  expect(await app.access.hasAccess(visit(), "handbook")).toBe(true)
  expect((await download(visit(), id)).status).toBe(404)
  expect(await list()).toEqual([])
  expect((await read()).status).toBe(200)
  app.state.now += 3601000
  expect((await read()).status).toBe(404)
})
test("a 0.7.0 copy learns file grants once and the portal list follows pagination", async () => {
  const files = Array.from({ length: 101 }, (_, i) => ({ name: "file " + i, text: String(i) }))
  await app.act("benefit", "handbook", { files })
  await app.act("pay", "u1", "handbook")
  await app.act("pay", "u1", "pro-monthly")
  await app.settle()
  const copy = await app.copy()
  const old = {
    subscriptions: copy!.subscriptions,
    meters: copy!.meters,
    benefits: copy!.benefits.map(({ grant, benefit }) => ({ grant, benefit })),
  }
  await app.db.run`update polar_customers set state=${JSON.stringify(old)} where id='u1'`
  app.state.now += 10000
  const before = app.calls.length
  const current = await list()
  expect(current).toHaveLength(101)
  expect(await list()).toEqual(current)
  expect(app.calls.slice(before).filter((c) => c === "GET state")).toHaveLength(1)
  expect((await app.downloads.download(visit(), current.at(-1)!.id)).status).toBe(302)
})
test("only the holder can download a seat's files", async () => {
  const team = await fakeApp({ products: { group: { per: "seat", interval: "month", benefits: ["pro"] } } })
  try {
    await team.act("benefit", "pro", { files: [{ name: "Manual", text: "instructions" }] })
    await team.act("pay", "company", "group")
    await team.settle()
    const payer = () => team.visit("company")
    const holder = () => team.visit("alice")
    const place = await team.teamSeats.assignSeat(payer(), "group", { id: "alice", email: "alice@buyer.test" })
    if (isActionFailure(place)) throw new Error("expected a seat")
    await team.settle()
    const { getDownloads, download } = team.downloads
    const [file] = await getDownloads(holder())
    expect(file?.name).toBe("Manual")
    expect(await getDownloads(payer())).toEqual([])
    expect((await download(payer(), file!.id)).status).toBe(404)
    expect((await download(holder(), file!.id)).status).toBe(302)
    await team.teamSeats.revokeSeat(payer(), place.id)
    await team.settle()
    expect((await download(holder(), file!.id)).status).toBe(404)
  } finally {
    await team.close()
  }
})
test("30 per minute, per buyer", async () => {
  const id = crypto.randomUUID()
  for (let n = 0; n < 30; n++) await app.downloads.download(visit(), id)
  await expect(app.downloads.download(visit(), id)).rejects.toMatchObject({ status: 429 })
  expect((await app.downloads.download(app.visit("u2"), id)).status).toBe(404)
  app.state.now += 60000
  expect((await app.downloads.download(visit(), id)).status).toBe(404)
})

test("the download limit counts each member of each team separately", async () => {
  await app.close()
  let team = "team:1"
  app = await fakeApp({
    customerFile: async (event) => ({
      id: team,
      member: { id: event.request.headers.get("x-user") },
      pays: false,
    }),
  })
  const id = crypto.randomUUID()
  const open = (member: string) => app.downloads.download(app.visit(member), id)
  for (let n = 0; n < 30; n++) expect((await open("alice")).status).toBe(404)
  await expect(open("alice")).rejects.toMatchObject({ status: 429 })
  expect((await open("bob")).status).toBe(404)
  team = "team:2"
  expect((await open("alice")).status).toBe(404)
})
