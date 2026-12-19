import { beforeAll, describe, expect } from "bun:test"
import { adminBuilt } from "../utils/cms-admin.ts"
import {
  adminTest,
  button,
  click,
  copy,
  field,
  NOTICE,
  open,
  openEntry,
  press,
  pressUntil,
  saved,
  serveCms,
  shows,
  STATE,
  text,
  type,
} from "./cms-page.ts"
import { browserDescribe, SERVER_TIMEOUT, type Page } from "./runner.ts"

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

const tool = (name: string) =>
  `[...document.querySelector(".cms-toolbar").children].find((one) => (one.getAttribute("aria-label") ?? one.textContent) === ${JSON.stringify(name)})`
const CALLOUT_TYPE = field("type", ".cms-component")
const IN_TOOLBAR = 'document.querySelector(".cms-toolbar").contains(document.activeElement)'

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

/** Copies PASTED and pastes it into a new entry. */
async function pasteIntoNewEntry(page: Page): Promise<void> {
  await copy(page, PASTED, "Plan")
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
  beforeAll(adminBuilt, SERVER_TIMEOUT)

  describe("an app with no policy", () => {
    const target = serveCms("cms-editor")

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
      "a contributor saves a draft and has Ask for review in the place of Publish",
      target,
      "cy",
      async (page) => {
        await open(page, "/admin/new/posts")
        await click(page, text(""))
        await type(page, "A draft")
        expect(await saved(page)).toEqual([["p", {}, "A draft"]])
        await shows(page, `${button("Ask for review")}.checkVisibility()`, true)
        expect(await page.evaluate(`${button("Publish")}.checkVisibility()`)).toBe(false)
        expect(await page.evaluate(STATE)).toBe("draft · version 1")
      },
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
    const target = serveCms("cms-editor-trusted", { trusted: true })

    adminTest("pasted HTML keeps its structure, and no style or script", target, "ada", async (page) => {
      await pasteIntoNewEntry(page)
      const policy = await page.evaluate<string>(
        'fetch(location.href).then((answer) => answer.headers.get("content-security-policy"))',
      )
      expect(policy).toContain("require-trusted-types-for 'script'; trusted-types hamur")
    })
  })
})
