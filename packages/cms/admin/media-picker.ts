import type { AdminMedia } from "../src/server/media.ts"
import { MEDIA_ROUTE } from "../src/server/media-url.ts"
import { button, el } from "./dom.ts"
import { mediaBrowser, thumbOf } from "./media-browser.ts"
import type { MediaClient } from "./media-client.ts"

/** A button that opens the library in a panel, which closes once `choose` got a file. */
function libraryPanel(
  doc: Document,
  media: MediaClient,
  {
    label,
    id,
    images = false,
    choose,
  }: { label: string; id?: string; images?: boolean; choose(file: AdminMedia): void },
): { button: HTMLElement; panel: HTMLElement; close(): void } {
  const panel = el(doc, "div", { class: "cms-media-panel" })
  let browser: ReturnType<typeof mediaBrowser> | undefined
  const show = (isOpen: boolean) => {
    panel.hidden = !isOpen
    native.setAttribute("aria-expanded", String(isOpen))
  }
  const open = (file: AdminMedia) => {
    show(false)
    choose(file)
  }
  const { element, native } = button(
    doc,
    label,
    () => {
      show(panel.hidden !== false)
      if (panel.hidden) return
      if (!browser) {
        browser = mediaBrowser({ doc, media, images, open })
        panel.append(browser.element)
      }
      void browser.reload()
    },
    id === undefined ? {} : { id },
  )
  show(false)
  return { button: element, panel, close: () => show(false) }
}

/** The media field: the file it names, and the library to choose another from. Its value is the file's id. */
export function mediaPicker(
  doc: Document,
  media: MediaClient,
  { id, value, required }: { id: string; value: unknown; required: boolean },
): { element: HTMLElement; value(): unknown } {
  let current = typeof value === "string" ? value : ""
  const shown = el(doc, "span", { class: "cms-media-chosen" })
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
    library.close()
    show(file)
    element.dispatchEvent(new doc.defaultView!.Event("input", { bubbles: true }))
  }
  const library = libraryPanel(doc, media, { label: "Choose a file", id, choose: (file) => set(file.id, file) })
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
    el(doc, "div", { class: "cms-actions" }, [shown, library.button, remove.element]),
    library.panel,
  ])
  return { element, value: () => (current === "" && !required ? undefined : current) }
}

/** The pictures of the library beside the URL of an image: `choose` gets the reference of one, which stays the same after a replace. */
export function imagePicker(doc: Document, media: MediaClient, choose: (src: string) => void): HTMLElement {
  const library = libraryPanel(doc, media, {
    label: "Choose from the library",
    images: true,
    choose: ({ id }) => choose(`${MEDIA_ROUTE}${id}`),
  })
  return el(doc, "div", { class: "cms-media-field" }, [library.button, library.panel])
}
