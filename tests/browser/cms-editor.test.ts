import { afterAll, beforeAll, describe, expect } from "bun:test"
import { Database } from "bun:sqlite"
import { mkdir, rm, symlink } from "node:fs/promises"
import { join } from "node:path"
import { buildAdmin } from "../../scripts/build-admin.ts"
import { browserDescribe, browserTest, previewFixture, SERVER_TIMEOUT, type Page } from "./runner.ts"

const POLICY =
  "default-src 'self'; script-src 'self'; style-src 'self'; object-src 'none'; require-trusted-types-for 'script'; trusted-types hamur"

/** The admin answers for itself, past the policy `server.csp` gives the app's pages, so a route rule sends it one that requires Trusted Types too. */
const TRUSTED = `server: { csp: { trustedTypes: true } },
  routeRules: { "/admin/**": { headers: { "content-security-policy": ${JSON.stringify(POLICY)} } } },`

const configOf = (database: string, trusted: boolean) => `import auth from "@hamur/auth"
import blob from "@hamur/blob"
import cms from "@hamur/cms"
import content from "@hamur/content"
import db from "@hamur/db"
import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "html",
  preset: "bun",
  app: { scripts: false },
  ${trusted ? TRUSTED : ""}
  use: [
    content(),
    db({ migrate: "start", connections: { default: { connector: "bun-sqlite", path: ${JSON.stringify(database)} } } }),
    auth(),
    blob(),
    cms(),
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

const PASTED = `<h2 style="color: red" class="title">Plan</h2>
<p style="font-size: 40px">Read <a href="https://example.com/a" style="color: red" onclick="window.__ran = 1">the docs</a> and <a href="javascript:window.__ran = 1">this</a>.<script>window.__ran = 1</script></p>
<style>p { color: red }</style>
<ul><li>One</li><li>Two<ul><li>Deep</li></ul></li></ul>
<table><tbody><tr><th>A</th><th>B</th></tr><tr><td>1</td><td>2</td></tr></tbody></table>`

const PASTED_BLOCKS = [
  ["h2", {}, "Plan"],
  ["p", {}, "Read ", ["a", { href: "https://example.com/a" }, "the docs"], " and this."],
  ["ul", {}, ["li", {}, "One"], ["li", {}, "Two", ["ul", {}, ["li", {}, "Deep"]]]],
  [
    "table",
    {},
    ["thead", {}, ["tr", {}, ["th", {}, "A"], ["th", {}, "B"]]],
    ["tbody", {}, ["tr", {}, ["td", {}, "1"], ["td", {}, "2"]]],
  ],
]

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
async function press(page: Page, keys: string): Promise<void> {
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

async function type(page: Page, text: string): Promise<void> {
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
async function pressUntil(page: Page, keys: string, done: string, what: string): Promise<void> {
  for (let count = 0; count < 150; count++) {
    if (await page.evaluate<boolean>(done)) return
    await press(page, keys)
  }
  throw new Error(
    `${keys} did not reach ${what}; the focus is on ${await page.evaluate("document.activeElement.outerHTML.slice(0, 200)")}`,
  )
}

/** Clicks the middle of the element an expression gives, with real mouse events, once it is there and nothing covers it. */
async function click(page: Page, element: string): Promise<void> {
  const at = await page.waitFor(
    () =>
      page.evaluate<{ x: number; y: number } | null>(`(() => {
        const element = ${element}
        if (!element || element.disabled) return null
        element.scrollIntoView({ block: "center" })
        const rect = element.getBoundingClientRect()
        const at = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }
        return element.contains(document.elementFromPoint(at.x, at.y)) ? at : null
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
const shows = (page: Page, read: string, expected: unknown) =>
  page.waitFor(
    () => page.evaluate(read),
    (found) => Bun.deepEquals(found, expected),
    `${read} to be ${JSON.stringify(expected)}`,
  )

const button = (name: string) =>
  `[...document.querySelectorAll(".cms-page button")].find((one) => one.textContent === ${JSON.stringify(name)})`
const text = (content: string) =>
  `[...document.querySelectorAll(".cms-blocks [data-text]")].find((one) => one.textContent === ${JSON.stringify(content)})`
/** The control a label of `scope` names. */
const field = (name: string, scope = ".cms-page") =>
  `document.getElementById([...document.querySelectorAll("${scope} label")].find((one) => one.textContent === ${JSON.stringify(name)})?.htmlFor)`
const tool = (name: string) =>
  `[...document.querySelector(".cms-toolbar").children].find((one) => (one.getAttribute("aria-label") ?? one.textContent) === ${JSON.stringify(name)})`
const CALLOUT_TYPE = field("type", ".cms-component")
const IN_TOOLBAR = 'document.querySelector(".cms-toolbar").contains(document.activeElement)'
const NOTICE = 'document.querySelector(".cms-notice").textContent'
const STATE = 'document.querySelector(".cms-state").textContent'

/** Loads a page and waits for what `ready` selects in it. */
async function open(page: Page, path: string, ready = ".cms-editor"): Promise<void> {
  const url = new URL(path, page.origin)
  await page.evaluate("window.__left = true")
  const { errorText } = await page.session.send("Page.navigate", { url: url.href })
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
async function openEntry(page: Page, id: string, blocks: unknown[]): Promise<void> {
  const sent = { id, path: `/${id}`, data: { title: id }, body: ["root", {}, ...blocks] }
  const status = await page.evaluate(
    `fetch("/admin/api/c/posts", { method: "POST", headers: { "content-type": "application/json" }, body: ${JSON.stringify(JSON.stringify(sent))} }).then((answer) => answer.status)`,
  )
  expect(status, `POST /admin/api/c/posts ${id}`).toBe(201)
  await open(page, `/admin/c/posts/${id}`)
}

/** Saves, and gives the blocks of the body the server has then. */
async function saved(page: Page): Promise<unknown[]> {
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

/** Chooses the option `name` of a select with the arrow keys; a mouse opens a list the page has no events of. */
async function choose(page: Page, select: string, name: string): Promise<void> {
  const left = await page.evaluate<number>(
    `[...${select}.options].findIndex((one) => one.textContent === ${JSON.stringify(name)}) - ${select}.selectedIndex`,
  )
  for (let count = 0; count < Math.abs(left); count++) {
    await page.evaluate(`${select}.focus()`)
    await press(page, left > 0 ? "ArrowDown" : "ArrowUp")
  }
  await shows(page, `${select}.selectedOptions[0].textContent`, name)
}

const insertByMouse = async (page: Page, kind: string) => {
  await choose(page, tool("Block to insert"), kind)
  await click(page, tool("Insert block"))
}

/** Goes from the block with the focus to the toolbar, along it to the list of blocks, and inserts `kind` after the block, all by keys. */
async function insertByKeys(page: Page, kind: string): Promise<void> {
  const list = tool("Block to insert")
  await press(page, "Alt+F10")
  expect(await page.evaluate(IN_TOOLBAR), "the toolbar has the focus").toBe(true)
  await press(page, "End")
  await pressUntil(page, "ArrowLeft", `document.activeElement === ${list}`, "the list of blocks")
  await press(page, "Home")
  await pressUntil(page, "ArrowRight", `document.activeElement === ${list}`, "the list of blocks from the start")
  await choose(page, list, kind)
  await press(page, "ArrowRight")
  await press(page, "Enter")
}

/** A test in a page signed in as `user`, with no violation of a policy and no line of the console but the answer `refused`. */
function adminTest(
  name: string,
  target: Parameters<typeof browserTest>[1],
  user: string,
  body: (page: Page) => Promise<void>,
  refused?: number,
): void {
  browserTest(name, target, async (page) => {
    await page.session.send("Emulation.setFocusEmulationEnabled", { enabled: true })
    await page.session.send("Page.addScriptToEvaluateOnNewDocument", {
      source: `window.__csp = []; document.addEventListener("securitypolicyviolation", (event) => window.__csp.push(event.violatedDirective + " " + event.blockedURI + " " + event.sample), true);`,
    })
    await open(page, "/", "h1")
    const status = await page.evaluate(
      `fetch("/test/login", { method: "POST", headers: { "content-type": "application/json" }, body: ${JSON.stringify(JSON.stringify({ user }))} }).then((answer) => answer.status)`,
    )
    expect(status, "POST /test/login").toBe(200)
    await body(page)
    expect(await page.evaluate("window.__csp")).toEqual([])
    expect(page.problems((entry) => refused !== undefined && entry.text.includes(`status of ${refused} `))).toEqual([])
  })
}

/** A build of an app with the CMS on its own SQLite file, with a member of each role the tests sign in as. */
function serveCms(label: string, trusted: boolean) {
  let server: Awaited<ReturnType<typeof previewFixture>> | undefined
  beforeAll(async () => {
    server = await previewFixture("base-html", label, async (root) => {
      await mkdir(join(root, ".data"), { recursive: true })
      await Bun.write(join(root, "hamur.config.ts"), configOf(join(root, ".data/cms.sqlite"), trusted))
      for (const [file, source] of Object.entries(FILES)) await Bun.write(join(root, file), source)
      // The published modules hold a copy of this package beside the sources the others import, and the CMS sets its store in one of them.
      const linked = join(root, "node_modules/@hamur/content")
      await rm(linked)
      await symlink(join(import.meta.dir, "../../packages/content"), linked)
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
    sqlite.close()
  }, SERVER_TIMEOUT)
  afterAll(() => server?.stop())
  return { label, origin: () => server!.origin, output: () => server?.output() ?? "" }
}

/** Puts PASTED on the clipboard as a page that is copied from does, with everything in it, and pastes it into a new entry. */
async function pasteIntoNewEntry(page: Page): Promise<void> {
  const copied = await page.session.send("Runtime.evaluate", {
    expression: `(() => {
      getSelection().selectAllChildren(document.body)
      document.addEventListener("copy", (event) => {
        event.preventDefault()
        event.clipboardData.setData("text/html", ${JSON.stringify(PASTED)})
        event.clipboardData.setData("text/plain", "Plan")
      }, { once: true })
      return document.execCommand("copy")
    })()`,
    userGesture: true,
    returnByValue: true,
  })
  expect(copied.result.value, "the copy").toBe(true)
  await open(page, "/admin/new/posts")
  await click(page, text(""))
  await press(page, "Control+v")
  await page.waitFor(
    () => page.evaluate<number>('document.querySelectorAll(".cms-blocks table").length'),
    (count) => count === 1,
    "the pasted table",
  )
  expect(
    await page.evaluate(
      '[...document.querySelectorAll(".cms-blocks *")].filter((one) => one.matches("script, style, [style], [onclick], [class=title]")).map((one) => one.outerHTML)',
    ),
  ).toEqual([])
  expect(await saved(page)).toEqual(PASTED_BLOCKS)
  expect(await page.evaluate("window.__ran")).toBeUndefined()
}

browserDescribe("the block editor of the CMS", () => {
  beforeAll(() => buildAdmin(), SERVER_TIMEOUT)

  describe("an app with no policy", () => {
    const target = serveCms("cms-editor", false)

    adminTest("a new entry is typed and saved, and is the same after a reload", target, "ada", async (page) => {
      await open(page, "/admin/new/posts")
      expect(await page.evaluate(STATE)).toBe("Not saved yet")
      await click(page, field("Path"))
      await type(page, "/first")
      await click(page, field("title"))
      await type(page, "First")
      await click(page, text(""))
      await type(page, "Hello ")
      await press(page, "Control+b")
      await type(page, "bold")
      await press(page, "Control+b")
      await press(page, "Enter")
      await type(page, "Second line")
      const blocks = [
        ["p", {}, "Hello ", ["strong", {}, "bold"]],
        ["p", {}, "Second line"],
      ]
      expect(await saved(page)).toEqual(blocks)
      const path = await page.path()
      expect(path).toMatch(/^\/admin\/c\/posts\/[\da-f-]{36}$/)
      await open(page, path)
      expect(
        await page.evaluate(
          `[${field("Path")}.value, ${field("title")}.value, [...document.querySelectorAll(".cms-blocks [data-text]")].map((one) => one.innerHTML)]`,
        ),
      ).toEqual(["/first", "First", ["Hello <strong>bold</strong>", "Second line"]])
      expect(await saved(page)).toEqual(blocks)
    })

    adminTest("a block of each type by mouse, undone and redone", target, "ada", async (page) => {
      await open(page, "/admin/new/posts")
      await click(page, text(""))
      for (const line of ["Head", "Bullet", "Number", "Task"]) {
        await type(page, line)
        await press(page, "Enter")
      }
      await type(page, "Quoted")
      await click(page, text("Head"))
      await choose(page, tool("Style"), "Heading 2")
      for (const [line, name] of [
        ["Bullet", "Bulleted list"],
        ["Number", "Numbered list"],
        ["Task", "Task list"],
        ["Quoted", "Quote"],
      ]) {
        await click(page, text(line!))
        await click(page, tool(name!))
        await shows(page, `${tool(name!)}.getAttribute("aria-pressed")`, "true")
      }
      await insertByMouse(page, "Paragraph")
      await type(page, "Para")
      await insertByMouse(page, "Code")
      await type(page, "ts")
      await press(page, "Tab")
      await type(page, "let a")
      await insertByMouse(page, "Table")
      await type(page, "Name")
      await insertByMouse(page, "Image")
      await type(page, "/a.png")
      await insertByMouse(page, "Thematic break")
      await insertByMouse(page, "Callout")
      await type(page, "Inside")
      await choose(page, CALLOUT_TYPE, "warning")

      const isLeft = 'document.querySelector(".cms-component") !== null'
      for (let count = 0; count < 20 && (await page.evaluate<boolean>(isLeft)); count++) await click(page, tool("Undo"))
      await shows(page, `[${isLeft}, document.querySelector(".cms-break") !== null]`, [false, true])
      const isDone = `${tool("Redo")}.getAttribute("aria-disabled") === "true"`
      for (let count = 0; count < 20 && !(await page.evaluate<boolean>(isDone)); count++)
        await click(page, tool("Redo"))
      await shows(page, `${CALLOUT_TYPE}.selectedOptions[0].textContent`, "warning")

      expect(await saved(page)).toEqual([
        ["h2", {}, "Head"],
        ["ul", {}, ["li", {}, "Bullet"]],
        ["ol", { start: 1 }, ["li", {}, "Number"]],
        ["ul", {}, ["li", { checked: false }, "Task"]],
        ["blockquote", {}, ["p", {}, "Quoted"]],
        ["p", {}, "Para"],
        ["pre", { language: "ts" }, ["code", {}, "let a\n"]],
        [
          "table",
          {},
          ["thead", {}, ["tr", {}, ["th", {}, "Name"], ["th", {}]]],
          ["tbody", {}, ["tr", {}, ["td", {}], ["td", {}]]],
        ],
        ["p", {}, ["img", { src: "/a.png", alt: "" }]],
        ["hr", {}],
        ["callout", { type: "warning" }, ["p", {}, "Inside"]],
      ])
    })

    adminTest("a block of each type by keyboard, undone and redone", target, "ada", async (page) => {
      await openEntry(page, "by-keys", [["p", {}, "Start"]])
      await pressUntil(page, "Tab", `document.activeElement === ${text("Start")}`, "the text")
      await press(page, "End")
      await insertByKeys(page, "Code")
      await press(page, "Tab")
      await type(page, "let a")
      await insertByKeys(page, "Table")
      await type(page, "Name")
      await insertByKeys(page, "Image")
      await type(page, "/a.png")
      await insertByKeys(page, "Paragraph")
      await type(page, "Para")
      await insertByKeys(page, "Thematic break")
      await shows(page, "document.activeElement.className", "cms-break")
      await insertByKeys(page, "Callout")
      await type(page, "Inside")
      await pressUntil(page, "Control+z", 'document.querySelector(".cms-component") === null', "the document before")
      await shows(page, `${text("Para")} !== undefined`, true)
      await pressUntil(
        page,
        "Control+Shift+z",
        `${tool("Redo")}.getAttribute("aria-disabled") === "true"`,
        "the document as it was",
      )
      expect(await saved(page)).toEqual([
        ["p", {}, "Start"],
        ["pre", {}, ["code", {}, "let a\n"]],
        [
          "table",
          {},
          ["thead", {}, ["tr", {}, ["th", {}, "Name"], ["th", {}]]],
          ["tbody", {}, ["tr", {}, ["td", {}], ["td", {}]]],
        ],
        ["p", {}, ["img", { src: "/a.png", alt: "" }]],
        ["p", {}, "Para"],
        ["hr", {}],
        ["callout", { type: "tip" }, ["p", {}, "Inside"]],
      ])
    })

    adminTest("pasted HTML keeps its structure, and no style or script", target, "ada", pasteIntoNewEntry)

    adminTest("Delete on a thematic break removes it alone, in a list item too", target, "ada", async (page) => {
      await openEntry(page, "rules", [
        ["p", {}, "Before"],
        ["hr", {}],
        ["p", {}, "After"],
        ["ul", {}, ["li", {}, ["hr", {}], ["p", {}, "In item"]], ["li", {}, ["p", {}, "Next"]]],
      ])
      const onBreak = 'document.activeElement.matches(".cms-break")'
      const breaks = 'document.querySelectorAll(".cms-break").length'
      await click(page, text("Before"))
      await pressUntil(page, "Tab", onBreak, "the first rule")
      await press(page, "Delete")
      await shows(page, breaks, 1)
      await pressUntil(page, "Tab", onBreak, "the rule in the item")
      await press(page, "Delete")
      await shows(page, breaks, 0)
      expect(await saved(page)).toEqual([
        ["p", {}, "Before"],
        ["p", {}, "After"],
        ["ul", {}, ["li", {}, ["p", {}, "In item"]], ["li", {}, ["p", {}, "Next"]]],
      ])
    })

    adminTest(
      "the props of a callout are edited, and one its schema refuses says why beside its field",
      target,
      "ada",
      async (page) => {
        await openEntry(page, "callouts", [
          ["p", {}, "Above"],
          ["callout", { type: "tip", title: "Note" }, ["p", {}, "Inside"]],
        ])
        // An empty line has no node, so the callout stays at the place it had in the body.
        await click(page, text("Above"))
        await press(page, "End")
        await press(page, "Enter")
        const title = field("title", ".cms-component")
        const problem = `(() => {
          const input = ${title}
          const line = document.getElementById(input.getAttribute("aria-describedby"))
          return [input.getAttribute("aria-invalid"), line?.textContent ?? null, line !== null && input.closest(".cms-field").contains(line)]
        })()`
        await click(page, title)
        await press(page, "Control+a")
        await type(page, "Much too long")
        await click(page, button("Save"))
        await shows(page, NOTICE, 'block "Callout" at body.children[1]: title: Must be at most 10 characters')
        expect(await page.evaluate(problem)).toEqual(["true", "Must be at most 10 characters", true])
        await click(page, title)
        await press(page, "Control+a")
        await type(page, "Short")
        await choose(page, CALLOUT_TYPE, "warning")
        expect(await saved(page)).toEqual([
          ["p", {}, "Above"],
          ["callout", { type: "warning", title: "Short" }, ["p", {}, "Inside"]],
        ])
        expect(await page.evaluate(problem)).toEqual([null, null, false])
      },
      422,
    )

    adminTest("Alt+Shift and the arrows move, nest and un-nest an item", target, "ada", async (page) => {
      await openEntry(page, "items", [["ul", {}, ["li", {}, "One"], ["li", {}, "Two"], ["li", {}, "Three"]]])
      const items = `(() => {
        const read = (list) => [...list.children].map((item) => [
          item.querySelector("[data-text]").textContent,
          ...[...item.children].filter((one) => one.tagName === "UL").map(read),
        ])
        return [read(document.querySelector(".cms-blocks > ul")), document.activeElement.textContent]
      })()`
      await click(page, text("Two"))
      await press(page, "End")
      await press(page, "Alt+Shift+ArrowRight")
      await shows(page, items, [[["One", [["Two"]]], ["Three"]], "Two"])
      await press(page, "Alt+Shift+ArrowLeft")
      await shows(page, items, [[["One"], ["Two"], ["Three"]], "Two"])
      await press(page, "Alt+Shift+ArrowDown")
      await shows(page, items, [[["One"], ["Three"], ["Two"]], "Two"])
      await press(page, "Alt+Shift+ArrowUp")
      await press(page, "Alt+Shift+ArrowUp")
      await shows(page, items, [[["Two"], ["One"], ["Three"]], "Two"])
      await press(page, "Alt+Shift+ArrowDown")
      await press(page, "Alt+Shift+ArrowRight")
      await type(page, "!")
      expect(await saved(page)).toEqual([
        ["ul", {}, ["li", {}, "One", ["ul", {}, ["li", {}, "Two!"]]], ["li", {}, "Three"]],
      ])
    })

    adminTest(
      "a contributor saves a draft and is told that publishing is not theirs",
      target,
      "cy",
      async (page) => {
        await open(page, "/admin/new/posts")
        await click(page, text(""))
        await type(page, "A draft")
        expect(await saved(page)).toEqual([["p", {}, "A draft"]])
        await click(page, button("Publish"))
        await shows(page, NOTICE, "You are not allowed to publish this entry")
        expect(await page.evaluate(STATE)).toBe("draft · version 1")
      },
      403,
    )

    adminTest("the shared preview shows the blocks as they are saved", target, "ada", async (page) => {
      await openEntry(page, "shared", [
        ["h2", {}, "Plan"],
        ["p", {}, "Saved text"],
        ["callout", { type: "tip", title: "Note" }, ["p", {}, "Inside"]],
      ])
      await click(page, text("Saved text"))
      await press(page, "End")
      await type(page, " not saved")
      await click(page, button("Share preview"))
      const href = await page.waitFor(
        () => page.evaluate<string | null>('document.querySelector(".cms-notice a")?.href ?? null'),
        (found) => found !== null,
        "the link",
      )
      expect(await (await fetch(new URL("/shared", page.origin))).text()).not.toContain("Saved text")
      await open(page, href!, "main aside")
      expect(
        await page.evaluate(
          '["h2", "p", "aside.callout-tip strong", "aside.callout-tip p"].map((one) => document.querySelector("main " + one).textContent)',
        ),
      ).toEqual(["Plan", "Saved text", "Note", "Inside"])
    })

    adminTest(
      "every control has a name and is reached by Tab or the arrows of the toolbar",
      target,
      "ada",
      async (page) => {
        await openEntry(page, "controls", [
          ["h2", {}, "Head"],
          ["ul", {}, ["li", { checked: false }, "Task"]],
          ["pre", {}, ["code", {}, "let a\n"]],
          ["table", {}, ["thead", {}, ["tr", {}, ["th", {}, "A"]]], ["tbody", {}, ["tr", {}, ["td", {}, "1"]]]],
          ["p", {}, ["img", { src: "/a.png", alt: "" }]],
          ["hr", {}],
          ["callout", { type: "tip" }, ["p", {}, "Inside"]],
        ])
        const { nodes } = await page.session.send<{
          nodes: Array<{
            ignored: boolean
            role?: { value: string }
            name?: { value: string }
            properties?: Array<{ name: string; value: { value?: unknown } }>
          }>
        }>("Accessibility.getFullAXTree")
        const controls = nodes.filter(
          ({ ignored, role, properties }) =>
            !ignored &&
            role?.value !== "RootWebArea" &&
            properties?.some(({ name, value }) => name === "focusable" && value.value === true),
        )
        expect(controls.length).toBeGreaterThan(30)
        expect(controls.filter(({ name }) => !name?.value).map(({ role }) => role?.value)).toEqual([])

        await page.evaluate(
          'window.__seen = new Set(); document.addEventListener("focusin", (event) => window.__seen.add(event.target)); document.activeElement.blur()',
        )
        const missed = (selector: string) =>
          `[...document.querySelectorAll(${JSON.stringify(selector)})].filter((one) => !one.disabled && one.checkVisibility() && !window.__seen.has(one)).map((one) => one.outerHTML.slice(0, 120))`
        const stops = `[...document.querySelectorAll(".cms-page :is(a[href], button, input, select, textarea, [tabindex], [contenteditable=true])")].filter((one) => !one.disabled && one.tabIndex >= 0 && one.checkVisibility() && !window.__seen.has(one)).length`
        await pressUntil(page, "Tab", `${stops} === 0`, "every control")
        await pressUntil(page, "Shift+Tab", IN_TOOLBAR, "the toolbar")
        await press(page, "Home")
        await pressUntil(
          page,
          "ArrowRight",
          `${missed(".cms-toolbar > *")}.length === 0`,
          "every control of the toolbar",
        )
        expect(
          await page.evaluate(missed(".cms-page button, .cms-page input, .cms-page select, .cms-page textarea")),
        ).toEqual([])
      },
    )
  })

  describe("server.csp.trustedTypes, and an admin under a policy that requires Trusted Types", () => {
    const target = serveCms("cms-editor-trusted", true)

    adminTest("pasted HTML keeps its structure, and no style or script", target, "ada", async (page) => {
      await pasteIntoNewEntry(page)
      const policy = await page.evaluate<string>(
        'fetch(location.href).then((answer) => answer.headers.get("content-security-policy"))',
      )
      expect(policy).toContain("require-trusted-types-for 'script'; trusted-types hamur")
    })
  })
})
