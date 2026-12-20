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
  saved,
  serveCms,
  shows,
  text,
  type,
} from "./cms-page.ts"
import { browserDescribe, SERVER_TIMEOUT, type Page } from "./runner.ts"

const FILES = {
  "app/pages/[...slug].ts": `import { ContentRenderer, editAttrs, useContentPage } from "@hamur/content/html"
import Callout from "../components/content/Callout.ts"

const escaped = (text: unknown) => String(text ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;")

export default function Post(): string {
  const post = useContentPage("posts")
  if (!post) return "<main>Nothing here</main>"
  const [mark] = Object.entries(editAttrs(post, "title"))
  const title = "<h1" + (mark ? " " + mark[0] + '="' + mark[1] + '"' : "") + ">" + escaped(post.title) + "</h1>"
  return "<main>" + title + ContentRenderer({ value: post, components: { callout: Callout } }) + "</main>"
}
`,
}

const SHOWN = 'document.querySelector(".cms-preview iframe").contentDocument'
const shown = (selector: string) => `${SHOWN}.querySelector(${JSON.stringify(selector)})`
const TITLE = `${shown("main h1")}?.textContent`
const BLOCKS = `[...${SHOWN}.querySelectorAll('[data-hamur-edit$="#body"] > *')].map((one) => one.textContent)`

/** The async data of the app of the page in the frame. */
const DATA = `(({ asyncData }) => asyncData.keys().map((key) => JSON.stringify(asyncData.get(key).data)))(${SHOWN}.defaultView[Symbol.for("hamur.draftPage")].app)`

/** Opens the live preview of the entry on the page, and waits until a click there reaches the form. */
async function openPreview(page: Page): Promise<void> {
  await click(page, button("Live preview"))
  await shows(page, `${shown("main h1")} !== null`, true)
  await page.waitFor(
    async () => {
      await page.evaluate(`document.activeElement.blur(), ${shown("main h1")}.click()`)
      await Bun.sleep(100)
      return page.evaluate<boolean>(`document.activeElement === ${field("title")}`)
    },
    Boolean,
    "the page in the frame to answer",
  )
}

browserDescribe("the live preview of the CMS", () => {
  beforeAll(adminBuilt, SERVER_TIMEOUT)

  for (const scripts of [true, false])
    describe(scripts ? "a page whose app runs in the browser" : "a page without an app in the browser", () => {
      const target = serveCms(`cms-preview-${scripts ? "app" : "bare"}`, { scripts, files: FILES })

      adminTest(
        "typing in the form changes the frame, and asks the server once for the block beside it",
        target,
        "ada",
        async (page) => {
          await openEntry(page, "typed", [
            ["p", {}, "First"],
            ["callout", { type: "tip", title: "Note" }, ["p", {}, "Inside"]],
          ])
          await openPreview(page)
          await shows(page, BLOCKS, ["First", "NoteInside"])
          const before = page.requests.length
          await click(page, field("title"))
          await press(page, "End")
          await type(page, " and more")
          await shows(page, TITLE, "typed and more")
          await click(page, text("First"))
          await press(page, "End")
          await type(page, " line")
          await press(page, "Enter")
          await type(page, "Second")
          await shows(page, BLOCKS, ["First line", "Second", "NoteInside"])
          const requests = page.requests.slice(before).filter((url) => !url.endsWith("/presence"))
          expect(requests.map((url) => url.split("/admin/api/")[1])).toEqual(["preview/fields"])
          expect(await page.evaluate(`${shown("aside.callout-tip strong")}.textContent`)).toBe("Note")
          if (scripts)
            expect(await page.evaluate<string>(`${DATA}.join()`), "the data of the page's app").toContain("Second")

          expect(await saved(page)).toEqual([
            ["p", {}, "First line"],
            ["p", {}, "Second"],
            ["callout", { type: "tip", title: "Note" }, ["p", {}, "Inside"]],
          ])
          await shows(page, `[${TITLE}, ${BLOCKS}]`, ["typed and more", ["First line", "Second", "NoteInside"]])
        },
      )

      adminTest(
        "a message from another origin, or from another window, is dropped on both sides",
        target,
        "ada",
        async (page) => {
          await openEntry(page, "forged", [["p", {}, "Text"]])
          await openPreview(page)
          await click(page, button("Edit in place"))
          await click(page, shown("main h1"))
          await shows(page, `${shown("main h1")}.isContentEditable`, true)
          const entry = { entry: "posts/forged", field: "title", value: "Forged" }
          const script = `
            const tell = (to, type) => to.postMessage({ ...${JSON.stringify(entry)}, type: "hamur-cms:" + type }, "*")
            tell(parent, "edited")
            tell(parent.frames[0], "edit")
            tell(parent.frames[0], "place")
            parent.postMessage("told", "*")`
          for (const isApart of [true, false])
            expect(
              await page.evaluate<string>(`new Promise((done) => {
                addEventListener("message", (event) => event.data === "told" && done(event.origin))
                const frame = document.createElement("iframe")
                if (${isApart}) frame.sandbox = "allow-scripts"
                frame.srcdoc = ${JSON.stringify(`<script>${script}</script>`).replaceAll("</", "<\\/")}
                document.body.append(frame)
              })`),
            ).toBe(isApart ? "null" : page.origin)
          await press(page, "Enter")
          await Bun.sleep(200)
          expect(await page.evaluate(`[${field("title")}.value, ${TITLE}]`)).toEqual(["forged", "forged"])
        },
      )

      adminTest(
        "a text edited in place is saved as Markdown nodes, with no style or handler of what was pasted",
        target,
        "ada",
        async (page) => {
          await openEntry(page, "placed", [
            ["p", {}, "Hello "],
            ["h2", {}, "Head"],
          ])
          await copy(page, '<b style="color: red" onclick="window.__ran = 1">bold</b>', "bold")
          await openPreview(page)
          await click(page, button("Edit in place"))
          await click(page, shown("main p"))
          await shows(page, `${shown("main p")}.isContentEditable`, true)
          await press(page, "End")
          await type(page, "there ")
          await press(page, "Control+v")
          await shows(page, `${shown("main p")}.innerHTML`, "Hello there <strong>bold</strong>")
          await click(page, shown("main h1"))
          await shows(page, `${shown("main h1")}.isContentEditable`, true)
          await shows(page, `[${shown("main p")}.isContentEditable, ${shown("main p")}.textContent]`, [
            false,
            "Hello there bold",
          ])
          await press(page, "End")
          await type(page, "!")
          await press(page, "Escape")
          await shows(page, `${field("title")}.value`, "placed!")
          expect(await saved(page)).toEqual([
            ["p", {}, "Hello there ", ["strong", {}, "bold"]],
            ["h2", {}, "Head"],
          ])
          await shows(page, TITLE, "placed!")
          expect(await page.evaluate(`"__ran" in window || "__ran" in ${SHOWN}.defaultView`)).toBe(false)
        },
      )

      adminTest(
        "the Markdown of a body is edited, the page follows it, and a source that does not parse is not saved",
        target,
        "ada",
        async (page) => {
          const callout = ["callout", { type: "tip", title: "Note" }, ["p", {}, "Inside"]]
          await openEntry(page, "sourced", [["p", {}, "Hello"], callout])
          await openPreview(page)
          await click(page, button("Markdown"))
          const area = 'document.querySelector(".cms-source")'
          await shows(page, `${area}?.value`, 'Hello\n\n::callout{type="tip" title="Note"}\nInside\n::\n')
          const typeAfter = async (word: string, added: string) => {
            await click(page, area)
            await page.evaluate(
              `((area, at) => area.setSelectionRange(at, at))(${area}, ${area}.value.indexOf(${JSON.stringify(word)}) + ${word.length})`,
            )
            await type(page, added)
          }
          await typeAfter("Hello", " *there*")
          await shows(page, `${shown("main p")}.innerHTML`, "Hello <em>there</em>")
          await typeAfter("Inside", " :nope{}")
          await click(page, button("Save"))
          await shows(page, `${NOTICE}.startsWith("Not saved. Body: Line 4: Nope is no block of this site")`, true)
          await page.evaluate(
            `((area) => { area.value = area.value.replace(" :nope{}", ""); area.dispatchEvent(new Event("input", { bubbles: true })) })(${area})`,
          )
          expect(await saved(page)).toEqual([["p", {}, "Hello ", ["em", {}, "there"]], callout])
          await click(page, button("Markdown"))
          await shows(page, `${text("Hello there")} !== undefined`, true)
        },
        422,
      )

      adminTest(
        "an edit in place of an entry that was saved elsewhere meanwhile is refused, and stays in the form",
        target,
        "ada",
        async (page) => {
          await openEntry(page, "raced", [["p", {}, "Text"]])
          await openPreview(page)
          await page.evaluate(
            'fetch("/admin/api/c/posts/raced", { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ version: 1, data: { title: "Theirs" } }) }).then((answer) => answer.status)',
          )
          await click(page, button("Edit in place"))
          await click(page, shown("main h1"))
          await shows(page, `${shown("main h1")}.isContentEditable`, true)
          await press(page, "End")
          await type(page, "!")
          await press(page, "Enter")
          await shows(page, `${field("title")}.value`, "raced!")
          await click(page, button("Save"))
          await shows(page, `${NOTICE}.startsWith("This entry changed since you opened it (version 1, now 2).")`, true)
          expect(await page.evaluate(`${field("title")}.value`)).toBe("raced!")
        },
        409,
      )

      adminTest(
        "a page without draft mode has no edit markup and no script of the CMS, and one outside the frame no script",
        target,
        "ada",
        async (page) => {
          await openEntry(page, "public", [["p", {}, "Published text"]])
          await click(page, button("Publish"))
          await shows(page, NOTICE, "Published")
          const visit = async () => (await fetch(new URL("/public", page.origin))).text()
          const html = await visit()
          expect(html).toContain("Published text")
          for (const text of ["data-hamur-edit", "/_hamur/cms/", "hamur-cms"]) expect(html).not.toContain(text)

          await openPreview(page)
          const ofDraft = `[document.querySelectorAll("[data-hamur-edit]").length, document.querySelectorAll('script[src*="/_hamur/cms/"]').length]`
          expect(await page.evaluate(ofDraft.replaceAll("document", SHOWN))).toEqual([3, 1])
          expect(await visit()).not.toContain("data-hamur-edit")
          await open(page, "/public", "main h1")
          expect(await page.evaluate(ofDraft)).toEqual([3, 0])

          await open(page, "/admin/c/posts/public")
          await openPreview(page)
          await click(page, button("Close preview"))
          await shows(page, 'document.querySelector(".cms-preview") === null', true)
          await page.waitFor(
            () => page.evaluate<string>('fetch("/public", { cache: "no-store" }).then((answer) => answer.text())'),
            (found) => !found.includes("data-hamur-edit"),
            "a page without draft mode",
          )
        },
      )
    })
})
