import { afterAll, beforeAll, expect } from "bun:test"
import { Database } from "bun:sqlite"
import { mkdir } from "node:fs/promises"
import { join } from "node:path"
import { browserTest, previewFixture, SERVER_TIMEOUT, type Page } from "./runner.ts"

const POLICY =
  "default-src 'self'; script-src 'self'; style-src 'self'; object-src 'none'; require-trusted-types-for 'script'; trusted-types hamur"

/** The admin answers for itself, past the policy `server.csp` gives the app's pages, so a route rule sends it one that requires Trusted Types too. */
const TRUSTED = `server: { csp: { trustedTypes: true } },
  routeRules: { "/admin/**": { headers: { "content-security-policy": ${JSON.stringify(POLICY)} } } },`

export interface CmsApp {
  /** `server.csp.trustedTypes` for the site, and a policy that requires Trusted Types for the admin. */
  trusted?: boolean
  /** Whether the site's pages run their app in the browser. */
  scripts?: boolean
  /** The locales of `@hamur/i18n`, the first the default one; without it the app does not have the module. */
  locales?: string[]
  /** `site.url`. */
  url?: string
  /** `devServer.allowedHosts`. */
  hosts?: string[]
  /** The options of `cms()`. */
  cms?: Record<string, unknown>
  /** The settings of the site, which has no row of its own without them. */
  settings?: Record<string, unknown>
  /** Files in place of those every app here has, or beside them. */
  files?: Record<string, string>
}

const configOf = (
  database: string,
  { trusted, scripts = false, locales, url, hosts, cms }: CmsApp,
) => `import auth from "@hamur/auth"
import blob from "@hamur/blob"
import cms from "@hamur/cms"
import content from "@hamur/content"
import db from "@hamur/db"
import { defineConfig } from "hamur"
${locales ? 'import i18n from "@hamur/i18n"' : ""}

export default defineConfig(() => ({
  framework: "html",
  preset: "bun",
  app: { scripts: ${scripts} },
  ${url ? `site: { url: ${JSON.stringify(url)} },` : ""}
  ${hosts ? `devServer: { allowedHosts: ${JSON.stringify(hosts)} },` : ""}
  ${trusted ? TRUSTED : ""}
  use: [
    content(),
    db({ migrate: "start", connections: { default: { connector: "bun-sqlite", path: ${JSON.stringify(database)} } } }),
    auth(),
    blob(),
    ${locales ? `i18n(${JSON.stringify({ locales, defaultLocale: locales[0] })}),` : ""}
    cms(${cms ? JSON.stringify(cms) : ""}),
  ],
}))
`

const FILES: Record<string, string> = {
  "content.config.ts": `import { defineCollection, defineContentConfig } from "@hamur/content"

const json = { type: "object", properties: { title: { type: "string" } } }
const schema = {
  "~standard": {
    version: 1,
    vendor: "test",
    validate: (value: unknown) => ({ value }),
    jsonSchema: { input: () => json, output: () => json },
  },
}
export default defineContentConfig({
  collections: { posts: defineCollection({ type: "page", store: "db", schema: schema as never }) },
})
`,
  "server/index.ts": 'export { login } from "./login.ts"\n',
  "server/login.ts": `import { setUserSession } from "@hamur/auth/server"
import { defineHandler } from "hamur/server"

export const login = defineHandler({
  route: "/test/login",
  method: "POST",
  raw: true,
  async handler(_, { event }) {
    const { user } = await event.request.json()
    await setUserSession(event, { user: { id: user } })
    return { user }
  },
})
`,
  "app/pages/index.ts": 'export default () => "<h1>Site</h1>"\n',
  "app/pages/[...slug].ts": `import { ContentRenderer, useContentPage } from "@hamur/content/html"
import Callout from "../components/content/Callout.ts"

export default function Post(): string {
  const post = useContentPage("posts")
  return "<main>" + (post ? ContentRenderer({ value: post, components: { callout: Callout } }) : "Nothing here") + "</main>"
}
`,
  "app/components/content/Callout.ts": `const json = {
  type: "object",
  properties: { type: { enum: ["tip", "warning"] }, title: { type: "string" } },
  required: ["type"],
}

export const propsSchema = {
  "~standard": {
    version: 1,
    vendor: "test",
    validate: (value: { title?: string }) =>
      (value.title ?? "").length > 10
        ? { issues: [{ message: "Must be at most 10 characters", path: ["title"] }] }
        : { value },
    jsonSchema: { input: () => json, output: () => json },
  },
}

export default function Callout({ type, title = "", children = "" }: Record<string, string>): string {
  return '<aside class="callout-' + type + '"><strong>' + title + "</strong>" + children + "</aside>"
}
`,
}

const KEY_CODES: Record<string, number> = {
  Tab: 9,
  Enter: 13,
  End: 35,
  Home: 36,
  ArrowLeft: 37,
  ArrowUp: 38,
  ArrowRight: 39,
  ArrowDown: 40,
  Delete: 46,
  F10: 121,
}
const MODIFIERS: Record<string, number> = { Alt: 1, Control: 2, Shift: 8 }
/** The editing command a browser's own window runs for a key, which a key sent to the page does not reach. */
const COMMANDS: Record<string, string> = { "Control+a": "selectAll", "Control+v": "paste" }

/** Presses a key with its modifiers: `Tab`, `Control+Shift+z`. */
export async function press(page: Page, keys: string): Promise<void> {
  const parts = keys.split("+")
  const name = parts.pop()!
  const modifiers = parts.reduce((sum, part) => sum + MODIFIERS[part]!, 0)
  const key = parts.includes("Shift") && name.length === 1 ? name.toUpperCase() : name
  const event = {
    key,
    code: name.length === 1 ? `Key${name.toUpperCase()}` : name,
    windowsVirtualKeyCode: KEY_CODES[name] ?? name.toUpperCase().charCodeAt(0),
    modifiers,
  }
  await page.session.send("Input.dispatchKeyEvent", {
    ...event,
    ...(name === "Enter" ? { type: "keyDown", text: "\r" } : { type: "rawKeyDown" }),
    ...(COMMANDS[keys] ? { commands: [COMMANDS[keys]] } : {}),
  })
  await page.session.send("Input.dispatchKeyEvent", { ...event, type: "keyUp" })
}

export async function type(page: Page, text: string): Promise<void> {
  for (const character of text) {
    await page.session.send("Input.dispatchKeyEvent", {
      type: "keyDown",
      key: character,
      text: character,
      unmodifiedText: character,
    })
    await page.session.send("Input.dispatchKeyEvent", { type: "keyUp", key: character })
  }
}

/** Presses `keys` until the expression `done` is true. */
export async function pressUntil(page: Page, keys: string, done: string, what: string): Promise<void> {
  for (let count = 0; count < 150; count++) {
    if (await page.evaluate<boolean>(done)) return
    await press(page, keys)
  }
  throw new Error(
    `${keys} did not reach ${what}; the focus is on ${await page.evaluate("document.activeElement.outerHTML.slice(0, 200)")}`,
  )
}

/** Puts `html` and `plain` on the clipboard as a page that is copied from does, with everything in them. */
export async function copy(page: Page, html: string, plain: string): Promise<void> {
  const copied = await page.session.send("Runtime.evaluate", {
    expression: `(() => {
      getSelection().selectAllChildren(document.body)
      document.addEventListener("copy", (event) => {
        event.preventDefault()
        event.clipboardData.setData("text/html", ${JSON.stringify(html)})
        event.clipboardData.setData("text/plain", ${JSON.stringify(plain)})
      }, { once: true })
      return document.execCommand("copy")
    })()`,
    userGesture: true,
    returnByValue: true,
  })
  expect(copied.result.value, "the copy").toBe(true)
}

/** Clicks the middle of the element an expression gives, in a frame of this origin too, with real mouse events, once it is there and nothing covers it. */
export async function click(page: Page, element: string): Promise<void> {
  const at = await page.waitFor(
    () =>
      page.evaluate<{ x: number; y: number } | null>(`(() => {
        const element = ${element}
        if (!element || element.disabled) return null
        const own = element.ownerDocument
        const frame = own.defaultView.frameElement
        frame?.scrollIntoView({ block: "center" })
        element.scrollIntoView({ block: "center" })
        const rect = element.getBoundingClientRect()
        const at = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }
        if (!element.contains(own.elementFromPoint(at.x, at.y))) return null
        if (!frame) return at
        const around = frame.getBoundingClientRect()
        const inside = { x: around.left + at.x, y: around.top + at.y }
        return document.elementFromPoint(inside.x, inside.y) === frame ? inside : null
      })()`),
    (found) => found !== null,
    element,
  )
  const button = { ...at, button: "left", clickCount: 1 }
  await page.session.send("Input.dispatchMouseEvent", { type: "mouseMoved", ...at })
  await page.session.send("Input.dispatchMouseEvent", { ...button, type: "mousePressed", buttons: 1 })
  await page.session.send("Input.dispatchMouseEvent", { ...button, type: "mouseReleased", buttons: 0 })
}

/** Waits until an expression gives `expected`. */
export const shows = (page: Page, read: string, expected: unknown) =>
  page.waitFor(
    () => page.evaluate(read),
    (found) => Bun.deepEquals(found, expected),
    `${read} to be ${JSON.stringify(expected)}`,
  )

export const button = (name: string) =>
  `[...document.querySelectorAll(".cms-page button")].find((one) => one.textContent === ${JSON.stringify(name)})`
export const text = (content: string) =>
  `[...document.querySelectorAll(".cms-blocks [data-text]")].find((one) => one.textContent === ${JSON.stringify(content)})`
/** The control a label of `scope` names. */
export const field = (name: string, scope = ".cms-page") =>
  `document.getElementById([...document.querySelectorAll("${scope} label")].find((one) => one.textContent === ${JSON.stringify(name)})?.htmlFor)`
export const NOTICE = 'document.querySelector(".cms-notice").textContent'
export const STATE = 'document.querySelector(".cms-state").textContent'

/** Loads a page and waits for what `ready` selects in it. */
export async function open(page: Page, path: string, ready = ".cms-editor"): Promise<void> {
  const url = new URL(path, page.origin)
  await page.evaluate("window.__left = true")
  // The editor asks before it is left with an edit that is not saved.
  const stop = page.session.on("Page.javascriptDialogOpening", ({ type }) => {
    if (type === "beforeunload") void page.session.send("Page.handleJavaScriptDialog", { accept: true })
  })
  const { errorText } = await page.session.send("Page.navigate", { url: url.href }).finally(stop)
  if (errorText) throw new Error(`Page.navigate ${path}: ${errorText}`)
  await page.waitFor(
    () =>
      page.evaluate<boolean>(
        `!window.__left && document.readyState === "complete" && document.querySelector(${JSON.stringify(ready)}) !== null`,
      ),
    Boolean,
    `${ready} at ${path}`,
  )
}

/** An entry with `blocks` as its body, open in the editor. */
export async function openEntry(page: Page, id: string, blocks: unknown[]): Promise<void> {
  const sent = { id, path: `/${id}`, data: { title: id }, body: ["root", {}, ...blocks] }
  const status = await page.evaluate(
    `fetch("/admin/api/c/posts", { method: "POST", headers: { "content-type": "application/json" }, body: ${JSON.stringify(JSON.stringify(sent))} }).then((answer) => answer.status)`,
  )
  expect(status, `POST /admin/api/c/posts ${id}`).toBe(201)
  await open(page, `/admin/c/posts/${id}`)
}

/** Saves, and gives the blocks of the body the server has then. */
export async function saved(page: Page): Promise<unknown[]> {
  const before = await page.evaluate<string>(STATE)
  await click(page, button("Save"))
  await page.waitFor(
    () => page.evaluate<[string, string]>(`[${STATE}, ${NOTICE}]`),
    ([state, notice]) => state !== before && notice === "Saved",
    "the save",
  )
  const body = await page.evaluate<unknown[]>(
    `fetch(location.pathname.replace("/admin/", "/admin/api/")).then((answer) => answer.json()).then(({ entry }) => entry.body)`,
  )
  expect(body.slice(0, 2)).toEqual(["root", {}])
  return body.slice(2)
}

/** Records in each window what decides an edit: the messages, the presses and the moves of the focus, and what is taken out of the page. */
const TRACE = `(() => {
  const lines = window.__trace = []
  const name = (node) => node?.nodeType === 1 ? node.localName + "[" + (node.getAttribute("data-hamur-edit") ?? node.id) + "]" : String(node?.nodeName)
  const add = (line) => void (lines.push(Math.round(performance.now()) + " " + line) > 80 && lines.shift())
  addEventListener("message", ({ data }) => add("message " + JSON.stringify(data)?.slice(0, 300)), true)
  for (const type of ["mousedown", "mouseup", "mousemove", "click", "focusin", "focusout", "beforeinput"])
    addEventListener(type, (event) => add(type + " " + name(event.target) + " buttons " + event.buttons), true)
  addEventListener("error", ({ message }) => add("error " + message), true)
  new MutationObserver((records) => {
    for (const { target, removedNodes } of records)
      for (const node of removedNodes) if (node.nodeType === 1) add("removed " + name(node) + " from " + name(target))
  }).observe(document, { childList: true, subtree: true })
})()`
/** What `TRACE` recorded in the page and in its frame, what the frame shows, and the async data its app holds. */
const TRACED = `[window, ...document.querySelectorAll("iframe")].map((one) => {
  const view = one.contentWindow ?? one
  const own = one === window ? undefined : view.document
  const data = view[Symbol.for("hamur.draftPage")]?.app.asyncData
  return [
    (own ? "frame " : "page ") + view.location.href,
    ...(view.__trace ?? ["no trace"]),
    ...(own ? ["shows " + own.body.innerHTML.slice(0, 3000)] : []),
    ...(data ? data.keys().map((key) => key + " " + data.get(key).status + (data.refreshHook(key) ? " mounted " : " ") + JSON.stringify(data.get(key).data)) : ["no app"]),
  ].join("\\n  ")
}).join("\\n")`

/** A test in a page signed in as `user`, with no violation of a policy and no line of the console but the answer `refused`. */
export function adminTest(
  name: string,
  target: Parameters<typeof browserTest>[1],
  user: string,
  body: (page: Page) => Promise<void>,
  refused?: number,
): void {
  browserTest(name, target, async (page) => {
    await page.session.send("Emulation.setFocusEmulationEnabled", { enabled: true })
    await page.session.send("Page.addScriptToEvaluateOnNewDocument", {
      source: `${TRACE};window.__csp = []; document.addEventListener("securitypolicyviolation", (event) => window.__csp.push(event.violatedDirective + " " + event.blockedURI + " " + event.sample), true);`,
    })
    await open(page, "/", "h1")
    const status = await page.evaluate(
      `fetch("/test/login", { method: "POST", headers: { "content-type": "application/json" }, body: ${JSON.stringify(JSON.stringify({ user }))} }).then((answer) => answer.status)`,
    )
    expect(status, "POST /test/login").toBe(200)
    try {
      await body(page)
    } catch (error) {
      console.log(await page.evaluate<string>(TRACED).catch((reason) => `no trace: ${reason}`))
      throw error
    }
    expect(await page.evaluate("window.__csp")).toEqual([])
    expect(page.problems((entry) => refused !== undefined && entry.text.includes(`status of ${refused} `))).toEqual([])
  })
}

/** A build of an app with the CMS on its own SQLite file, with a member of each role the tests sign in as. */
export function serveCms(label: string, app: CmsApp = {}) {
  let server: Awaited<ReturnType<typeof previewFixture>> | undefined
  beforeAll(async () => {
    server = await previewFixture("base-html", label, async (root) => {
      await mkdir(join(root, ".data"), { recursive: true })
      await Bun.write(join(root, "hamur.config.ts"), configOf(join(root, ".data/cms.sqlite"), app))
      for (const [file, source] of Object.entries({ ...FILES, ...app.files })) await Bun.write(join(root, file), source)
    })
    const sqlite = new Database(join(server.root, ".data/cms.sqlite"))
    sqlite.run("pragma busy_timeout = 5000")
    const member = sqlite.prepare(
      "insert into cms_memberships (tenant_id, user_id, role, created_at) values ('base', ?, ?, ?)",
    )
    for (const [user, role] of [
      ["ada", "admin"],
      ["cy", "contributor"],
    ])
      member.run(user!, role!, new Date().toISOString())
    if (app.settings)
      sqlite.run(
        "insert into cms_tenants (id, slug, name, plan, status, settings, created_at) values ('base', 'base', 'Site', 'free', 'active', ?, ?)",
        [JSON.stringify(app.settings), new Date().toISOString()],
      )
    sqlite.close()
  }, SERVER_TIMEOUT)
  afterAll(() => server?.stop())
  return { label, origin: () => server!.origin, output: () => server?.output() ?? "" }
}
