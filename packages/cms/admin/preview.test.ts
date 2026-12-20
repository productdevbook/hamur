import { expect, test } from "bun:test"
import { JSDOM } from "jsdom"
import type { MdNode } from "hamur/markdown"
import type { AdminBlock } from "../src/server/admin/types.ts"
import { createApi } from "./api.ts"
import { editorPage } from "./editor.ts"
import { CHECK_WAIT, CHECK_WAIT_MAX } from "./preview.ts"

const ORIGIN = "https://a.test"
const { window } = new JSDOM("<!doctype html><body></body>", { url: `${ORIGIN}/admin/c/posts/a` })
const doc = window.document as unknown as Document
const settle = async () => {
  for (let count = 0; count < 5; count++) await new Promise((resolve) => setTimeout(resolve, 0))
}
const button = (text: string) =>
  [...doc.querySelectorAll("button")].find((one) => one.textContent === text) as HTMLButtonElement
const field = (name: string) => doc.querySelector(`[data-cms-field="${name}"] input`) as HTMLInputElement

const schema = {
  type: "object",
  properties: {
    title: { type: "string" },
    count: { type: "number" },
    seo: { type: "object", properties: { title: { type: "string" } } },
  },
}
const BODY: MdNode[] = [
  ["p", {}, "One"],
  ["ul", {}, ["li", {}, "Item"]],
]

/** The editor of posts/a with its live preview open, and what is sent to the server and to the frame. */
async function opened(status = 200, body = BODY, blocks: AdminBlock[] = []) {
  const calls: Array<[string, string, unknown]> = []
  let version = 1
  let path = "/a"
  /** `theirs` is what another member stored since the entry was opened. */
  const server: { status: number; wait?: Promise<void>; theirs?: object; checked?: object } = { status }
  const api = createApi("/admin", async (url, init = {}) => {
    if (init.method) calls.push([init.method, url, JSON.parse(String(init.body))])
    await server.wait
    if (url.endsWith("/preview"))
      return Response.json(server.status === 200 ? { url: path } : { message: "No" }, { status: server.status })
    if (url.endsWith("/preview/fields"))
      return Response.json(server.checked ? { fields: server.checked } : { message: "Not checked" }, {
        status: server.checked ? 200 : 503,
      })
    if (init.method === "PATCH" && server.theirs && JSON.parse(String(init.body)).version === 1)
      return Response.json({ message: "Changed" }, { status: 409 })
    if (init.method === "PATCH") path = JSON.parse(String(init.body)).path
    if (init.method) return Response.json({ version: ++version })
    const entry = {
      id: "a",
      collection: "posts",
      locale: "",
      path,
      data: { title: "Old", seo: { title: "Found" } },
      body: ["root", {}, ...body],
      ...server.theirs,
    }
    if (server.theirs) version = 2
    return Response.json({ entry, status: "draft", version, trashed: false, page: path })
  })
  const collection = { name: "posts", type: "page" as const, schema }
  const editor = editorPage({ doc, api, base: "/admin", collection, id: "a", blocks, open: () => {} })
  doc.body.replaceChildren(editor.element)
  await editor.loaded
  button("Live preview").click()
  await settle()
  const frame = doc.querySelector("iframe") as HTMLIFrameElement | null
  const sent: unknown[] = []
  if (frame) frame.contentWindow!.postMessage = ((...message: unknown[]) => void sent.push(message)) as never
  const tell = async (data: object, { origin = ORIGIN, source = frame?.contentWindow as unknown } = {}) => {
    window.dispatchEvent(Object.assign(new window.Event("message"), { data, origin, source }))
    await settle()
  }
  const say = (type: string, more: object = {}) => tell({ type: `hamur-cms:${type}`, entry: "posts/a", ...more })
  const type = async (name: string, value: string) => {
    field(name).value = value
    field(name).dispatchEvent(new window.Event("input", { bubbles: true }) as never)
    await settle()
  }
  return { calls, editor, frame, sent: () => sent.splice(0), server, tell, say, type }
}
const edit = (name: string, value: unknown) => [
  { type: "hamur-cms:edit", entry: "posts/a", field: name, value },
  ORIGIN,
]
const START = [{ type: "hamur-cms:start", entry: "posts/a", body: ["root", {}, ...BODY] }, ORIGIN]

test("the entry's page opens beside the form, gets each edit as a message to its own origin, and nothing is stored", async () => {
  const { calls, frame, sent, say, type } = await opened()
  expect(calls).toEqual([["POST", "/admin/api/preview", { collection: "posts", id: "a" }]])
  expect([frame!.src, frame!.title]).toEqual([`${ORIGIN}/a`, "Live preview of a"])
  await type("title", "Early")
  expect(sent()).toEqual([])
  await say("ready")
  expect(sent()).toEqual([START, edit("title", "Early")])
  await type("title", "New")
  await type("count", "3")
  await type("count", "")
  expect(sent()).toEqual([edit("title", "New"), edit("count", 3), edit("count", undefined)])
  expect(calls).toHaveLength(1)
  button("Close preview").click()
  await settle()
  expect(calls.slice(1)).toEqual([["DELETE", "/admin/api/preview", {}]])
  expect(doc.querySelector("iframe")).toBeNull()
  await type("title", "After")
  expect(sent()).toEqual([])
})

const callout = (title: string): MdNode => ["callout", { title }, ["p", {}, "Inside"]]
const CALLOUTS = [
  { name: "callout", schema: { type: "object", properties: { title: { type: "string" } } }, props: ["title"] },
]
const rest = () => new Promise((resolve) => setTimeout(resolve, CHECK_WAIT + 100))
/** Types the title of the callout. */
const write = async (value: string) => {
  const input = doc.querySelector(".cms-component input") as HTMLInputElement
  input.value = value
  input.dispatchEvent(new window.Event("input", { bubbles: true }) as never)
  await settle()
}

test("a component goes to the page as the server leaves it, asked for once the form rests and not again while it stays", async () => {
  const { calls, editor, say, sent, server, type } = await opened(200, [BODY[0]!, callout("Old")], CALLOUTS)
  const asked = () => calls.filter(([, url]) => url.endsWith("/preview/fields")).map(([, , body]) => body)
  await say("ready")
  sent()
  await write("javascript:")
  await write("javascript:alert(1)")
  await type("title", "New")
  expect([sent(), asked()]).toEqual([[edit("title", "New")], []])
  server.checked = { body: ["root", {}, callout("Checked")] }
  await rest()
  expect(asked()).toEqual([
    { collection: "posts", id: "a", fields: { body: ["root", {}, callout("javascript:alert(1)")] } },
  ])
  expect(sent()).toEqual([edit("body", ["root", {}, BODY[0], callout("Checked")])])

  button("Edit in place").click()
  await say("select", { field: "body.children[0]" })
  sent()
  await say("edited", { field: "body.children[0]", value: ["Two"] })
  expect(sent()).toEqual([edit("body", ["root", {}, ["p", {}, "Two"], callout("Checked")])])
  expect(asked()).toHaveLength(1)

  server.checked = { body: ["root", {}, ["html", {}]] }
  await write("Refused")
  await rest()
  expect(sent()).toEqual([edit("body", ["root", {}, ["p", {}, "Two"], ["html", {}]])])
  delete server.checked
  await write("Unknown")
  await rest()
  expect([sent(), doc.querySelector(".cms-notice")!.textContent]).toEqual([[], "Not checked"])
  editor.leave()
})

test("a click on a block does nothing while the page shows another body than the form has", async () => {
  const { editor, say, sent, server } = await opened(200, [BODY[0]!, callout("Old")], CALLOUTS)
  await say("ready")
  button("Edit in place").click()
  sent()
  await write("New")
  await rest()
  await say("select", { field: "body.children[0]" })
  expect(sent()).toEqual([])
  server.checked = { body: ["root", {}, callout("Newer")] }
  await write("Newer")
  await rest()
  sent()
  await say("select", { field: "body.children[0]" })
  expect(sent()).toEqual([
    [{ type: "hamur-cms:place", entry: "posts/a", field: "body.children[0]", value: ["One"] }, ORIGIN],
  ])
  editor.leave()
})

test("a component is asked for while somebody types on without a rest", async () => {
  const { calls, editor, say, server } = await opened(200, [BODY[0]!, callout("Old")], CALLOUTS)
  server.checked = { body: ["root", {}, callout("Checked")] }
  await say("ready")
  for (let count = 0; count < (CHECK_WAIT_MAX + CHECK_WAIT) / 100; count++) {
    await write(`Title ${count}`)
    await new Promise((resolve) => setTimeout(resolve, 100))
  }
  expect(calls.some(([, url]) => url.endsWith("/preview/fields"))).toBe(true)
  editor.leave()
})

test("a save sends the form as it is, and the page that is loaded again gets only what was typed since", async () => {
  const { calls, sent, say, type } = await opened()
  await say("ready")
  await type("title", "Saved")
  sent()
  button("Save").click()
  await settle()
  expect(calls.at(-1)).toEqual([
    "PATCH",
    "/admin/api/c/posts/a",
    { version: 1, data: { title: "Saved", seo: { title: "Found" } }, path: "/a" },
  ])
  expect(sent()).toEqual([[{ type: "hamur-cms:saved", entry: "posts/a" }, ORIGIN]])
  await type("title", "Later")
  expect(sent()).toEqual([])
  await say("ready")
  expect(sent()).toEqual([START, edit("title", "Later")])
})

test("a save that ends while the page loads has it load once more, as it may have read the entry before", async () => {
  const { sent, say, type } = await opened()
  await type("title", "Saved")
  button("Save").click()
  await settle()
  expect(sent()).toEqual([])
  await say("ready")
  expect(sent()).toEqual([START, [{ type: "hamur-cms:saved", entry: "posts/a" }, ORIGIN]])
  await say("ready")
  expect(sent()).toEqual([START])
})

test("a save that moves the entry opens its page at the new address", async () => {
  const { calls, sent, say } = await opened()
  await say("ready")
  sent()
  const path = doc.getElementById("cms-entry-path") as HTMLInputElement
  path.value = "/b"
  button("Save").click()
  await settle()
  expect(calls.slice(1).map(([method, url]) => `${method} ${url}`)).toEqual([
    "PATCH /admin/api/c/posts/a",
    "POST /admin/api/preview",
  ])
  expect([...doc.querySelectorAll("iframe")].map((one) => one.src)).toEqual([`${ORIGIN}/b`])
  expect(sent()).toEqual([])
})

test("the address that was sent decides whether the entry moved, not what is typed while it is saved", async () => {
  const { calls, server } = await opened()
  const path = doc.getElementById("cms-entry-path") as HTMLInputElement
  path.value = "/b"
  let go = () => {}
  server.wait = new Promise((resolve) => void (go = resolve))
  button("Save").click()
  await settle()
  path.value = "/a"
  go()
  await settle()
  await settle()
  expect(calls.slice(1).map(([method]) => method)).toEqual(["PATCH", "POST"])
  expect([doc.querySelector("iframe")!.src, path.value]).toEqual([`${ORIGIN}/b`, "/a"])
})

test("Close preview ends an open still on its way, and one that is refused says why and leaves the button", async () => {
  const { calls, server } = await opened()
  server.status = 503
  button("Close preview").click()
  await settle()
  expect([doc.querySelector(".cms-notice")!.textContent, doc.querySelectorAll("iframe").length]).toEqual(["No", 1])
  server.status = 200
  let go = () => {}
  server.wait = new Promise((resolve) => void (go = resolve))
  button("Live preview").click()
  button("Close preview").click()
  await settle()
  expect(calls.slice(1).map(([method]) => method)).toEqual(["DELETE", "POST"])
  go()
  await settle()
  expect(calls.at(-1)![0]).toBe("DELETE")
  expect(doc.querySelector("iframe")).toBeNull()
})

test("a preview opened again while the one before closes is asked for after it, so draft mode stays on", async () => {
  const { calls, frame, server } = await opened()
  let go = () => {}
  server.wait = new Promise((resolve) => void (go = resolve))
  button("Close preview").click()
  button("Live preview").click()
  await settle()
  expect(calls.slice(1).map(([method]) => method)).toEqual(["DELETE"])
  go()
  await settle()
  await settle()
  expect(calls.slice(1).map(([method]) => method)).toEqual(["DELETE", "POST"])
  const frames = [...doc.querySelectorAll("iframe")]
  expect([frames.length, frames[0] === (frame as unknown)]).toEqual([1, false])
})

test("an editor that is left follows its frame no more", async () => {
  const { editor, sent, say } = await opened()
  editor.leave()
  await say("ready")
  expect([sent(), doc.querySelector("iframe")]).toEqual([[], null])
})

test("a message of another origin or window is dropped, and one of another entry too", async () => {
  const { sent, tell, say } = await opened()
  await tell({ type: "hamur-cms:ready" }, { origin: "https://evil.example" })
  await tell({ type: "hamur-cms:ready" }, { source: window })
  await tell({ type: "hamur-cms:ready" }, { source: null })
  expect(sent()).toEqual([])
  await say("ready")
  button("Edit in place").click()
  await say("select", { field: "title" })
  sent()
  const forged = { type: "hamur-cms:edited", entry: "posts/a", field: "title", value: "Forged" }
  await tell(forged, { origin: "https://evil.example" })
  await tell(forged, { source: window })
  await tell({ ...forged, entry: "posts/b" })
  await say("edited", { field: "seo.title", value: "Not asked for" })
  await say("edited", { field: "title", value: ["Nodes"] })
  expect([field("title").value, sent()]).toEqual(["Old", []])
})

test("a click on the page goes to the field, a nested one and a block of the body too", async () => {
  const { say, sent } = await opened()
  await say("ready")
  sent()
  await say("select", { field: "seo.title" })
  expect(doc.activeElement).toBe(doc.querySelector('[data-cms-field="seo"] [data-cms-field="title"] input'))
  await say("select", { field: "body.children[1]" })
  expect(doc.activeElement?.textContent).toBe("Item")
  await say("select", { field: "nothing.here" })
  expect(sent()).toEqual([])
})

test("with Edit in place a text is edited on the page, and its value goes into the form as if it was typed there", async () => {
  const { calls, say, sent } = await opened()
  await say("ready")
  sent()
  button("Edit in place").click()
  expect(button("Edit in place").getAttribute("aria-pressed")).toBe("true")
  const placed = (name: string, value: unknown) => [
    { type: "hamur-cms:place", entry: "posts/a", field: name, value },
    ORIGIN,
  ]
  await say("select", { field: "title" })
  expect(sent()).toEqual([placed("title", "Old")])
  await say("select", { field: "seo.title", isFixed: true })
  expect([sent(), doc.activeElement]).toEqual([
    [],
    doc.querySelector('[data-cms-field="seo"] [data-cms-field="title"] input'),
  ])
  await say("edited", { field: "title", value: "On the page" })
  expect([field("title").value, sent()]).toEqual(["On the page", [edit("title", "On the page")]])

  void say("edited", { field: "title", value: "Then" })
  await say("select", { field: "body.children[0]" })
  expect(sent()).toEqual([edit("title", "Then"), placed("body.children[0]", ["One"])])
  const inline = ["One ", ["strong", {}, "bold"]]
  await say("edited", { field: "body.children[0]", value: inline })
  expect(sent()).toEqual([edit("body", ["root", {}, ["p", {}, ...inline], BODY[1]])])
  await say("edited", { field: "body.children[0]", value: [["strong", "x()"]] })
  expect(sent()).toEqual([])

  await say("select", { field: "body.children[1]" })
  expect([sent(), doc.activeElement?.textContent]).toEqual([[], "Item"])
  button("Save").click()
  await settle()
  expect(calls.at(-1)![2]).toMatchObject({
    version: 1,
    data: { title: "Then" },
    body: ["root", {}, ["p", {}, ...inline], BODY[1]],
  })
})

test.each([
  ["title", { data: { title: "Theirs", seo: { title: "Found" } } }, "Old!"],
  ["body.children[0]", { body: ["root", {}, ["p", {}, "Theirs"], BODY[1]] }, ["One!"]],
] as const)(
  "a save that others were before does not put their text under an edit of %s that is open on the page",
  async (name, theirs, typed) => {
    const { calls, frame, say, server, type } = await opened()
    await say("ready")
    button("Edit in place").click()
    await say("select", { field: name })
    frame!.focus()
    server.theirs = theirs
    await type("count", "3")
    button("Save").click()
    await settle()
    const saves = () => calls.filter(([method]) => method === "PATCH").map(([, , sent]) => sent)
    expect([saves().length, doc.querySelector(".cms-notice")!.textContent]).toEqual([1, "Changed Reload"])
    await say("edited", { field: name, value: typed })
    button("Save").click()
    await settle()
    expect(saves()).toHaveLength(2)
    expect(saves()[1]).toMatchObject(
      name === "title"
        ? { version: 1, data: { title: "Old!" } }
        : { version: 1, body: ["root", {}, ["p", {}, "One!"], BODY[1]] },
    )
  },
)

test("a field another member edits is not edited in place: a click goes to its control, and nothing typed there is taken", async () => {
  const { say, sent } = await opened()
  await say("ready")
  button("Edit in place").click()
  const control = doc.querySelector('[data-cms-field="title"]') as HTMLElement
  await say("select", { field: "title" })
  sent()
  control.dataset.cmsLocked = ""
  await say("edited", { field: "title", value: "On the page" })
  expect([field("title").value, doc.activeElement, sent()]).toEqual(["Old", field("title"), []])
  await say("select", { field: "title" })
  expect(sent()).toEqual([])
  delete control.dataset.cmsLocked
  await say("edited", { field: "title", value: "Late" })
  expect(field("title").value).toBe("Old")
})

test("a refusal shows its message and opens no frame", async () => {
  const { frame } = await opened(409)
  expect([frame, doc.querySelector(".cms-notice")!.textContent]).toEqual([null, "No"])
})
