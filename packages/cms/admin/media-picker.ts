import type { AdminMedia } from "../src/server/media.ts"
import { button, el } from "./dom.ts"
import { mediaBrowser, thumbOf } from "./media-browser.ts"
import type { MediaClient } from "./media-client.ts"

/** The media field: the file it names, and the library to choose another from. Its value is the file's id. */
export function mediaPicker(
  doc: Document,
  media: MediaClient,
  { id, value, required }: { id: string; value: unknown; required: boolean },
): { element: HTMLElement; value(): unknown } {
  let current = typeof value === "string" ? value : ""
  const shown = el(doc, "span", { class: "cms-media-chosen" })
  const panel = el(doc, "div", { class: "cms-media-panel" })
  panel.hidden = true
  const show = (file: AdminMedia | undefined, note = "") => {
    shown.replaceChildren(
      ...(file
        ? [thumbOf(doc, file), `${file.name}${file.trashed ? " (in the trash)" : ""}`]
        : [note || current || "No file"]),
    )
    remove.element.hidden = current === ""
  }
  const set = (next: string, file?: AdminMedia) => {
    current = next
    panel.hidden = true
    choose.native.setAttribute("aria-expanded", "false")
    show(file)
  }
  let browser: ReturnType<typeof mediaBrowser> | undefined
  const choose = button(
    doc,
    "Choose a file",
    () => {
      panel.hidden = !panel.hidden
      choose.native.setAttribute("aria-expanded", String(!panel.hidden))
      if (panel.hidden) return
      if (!browser) {
        browser = mediaBrowser({ doc, media, open: (file) => set(file.id, file) })
        panel.append(browser.element)
      }
      void browser.reload()
    },
    { id, "aria-expanded": "false" },
  )
  const remove = button(doc, "Remove the file", () => set(""))
  show(undefined)
  const first = current
  if (first !== "")
    void media.get(first).then((answer) => {
      if (current !== first) return
      if (answer.ok) show(answer.data)
      else show(undefined, answer.status === 404 ? `${first} is not in the library` : answer.message)
    })
  const element = el(doc, "div", { class: "cms-media-field", "data-cms-media": "" }, [
    el(doc, "div", { class: "cms-actions" }, [shown, choose.element, remove.element]),
    panel,
  ])
  return { element, value: () => (current === "" && !required ? undefined : current) }
}
