import type { AdminMedia } from "../src/server/media.ts"
import { button, el } from "./dom.ts"
import type { MediaClient } from "./media-client.ts"

/** The picture of a file, or its type where a browser shows none: a file in the trash has no URL that answers. */
export const thumbOf = (doc: Document, { type, trashed, thumb }: AdminMedia): HTMLElement =>
  type.startsWith("image/") && !trashed
    ? el(doc, "img", { src: thumb, alt: "", loading: "lazy" })
    : el(doc, "span", { class: "cms-media-type" }, [type])

export interface MediaBrowserContext {
  doc: Document
  media: MediaClient
  /** What a file's button does. */
  open(file: AdminMedia): void
  /** Shows and takes pictures alone. */
  images?: boolean
  /** Offers the trash too. */
  trash?: boolean
}

/** The files of the library, 50 at a time, searched by name and folder, and the upload of new ones into the folder shown. */
export function mediaBrowser({ doc, media, open, images = false, trash = false }: MediaBrowserContext): {
  element: HTMLElement
  reload(): Promise<void>
} {
  const search = el(doc, "input", {
    type: "search",
    "aria-label": "Search files",
    placeholder: "Search files",
  }) as HTMLInputElement
  const folder = el(doc, "select", { "aria-label": "Folder" }) as HTMLSelectElement
  const place = el(doc, "select", { "aria-label": "Show" }, [
    el(doc, "option", { value: "" }, ["Library"]),
    el(doc, "option", { value: "trash" }, ["Trash"]),
  ]) as HTMLSelectElement
  const files = el(doc, "input", {
    type: "file",
    multiple: "",
    "aria-label": "Upload files",
    accept: images ? "image/*" : undefined,
  }) as HTMLInputElement
  const notice = el(doc, "p", { class: "cms-notice", role: "status" })
  const grid = el(doc, "ul", { class: "cms-media" })
  let cursor: string | null = null
  let loads = 0
  const more = button(doc, "Load more", () => void load(cursor))
  more.element.hidden = true

  const itemOf = (file: AdminMedia) => {
    const native = el(doc, "button", { type: "button" }, [thumbOf(doc, file), el(doc, "span", {}, [file.name])])
    native.addEventListener("click", () => open(file))
    return el(doc, "li", {}, [native])
  }

  async function load(after: string | null): Promise<void> {
    const own = ++loads
    if (after === null) {
      cursor = null
      more.element.hidden = true
    }
    const answer = await media.list({
      text: search.value.trim(),
      ...(folder.value === "*" || folder.value === "" ? {} : { folder: folder.value.slice(1) }),
      ...(images ? { kind: "image" as const } : {}),
      trash: place.value === "trash",
      ...(after === null ? {} : { cursor: after }),
    })
    if (own !== loads) return
    if (!answer.ok) {
      notice.textContent = answer.message
      return
    }
    const items = answer.data.items.map(itemOf)
    if (after === null) grid.replaceChildren(...items)
    else grid.append(...items)
    cursor = answer.data.nextCursor
    more.element.hidden = cursor === null
  }

  async function reload(): Promise<void> {
    const folders = await media.folders()
    const chosen = folder.value || "*"
    folder.replaceChildren(
      el(doc, "option", { value: "*" }, ["All folders"]),
      ...folders.map((name) => el(doc, "option", { value: `/${name}` }, [name])),
    )
    folder.value = folders.includes(chosen.slice(1)) ? chosen : "*"
    await load(null)
  }

  search.addEventListener("input", () => void load(null))
  folder.addEventListener("change", () => void load(null))
  place.addEventListener("change", () => void load(null))
  files.addEventListener("change", async () => {
    const chosen = [...(files.files ?? [])]
    const to = folder.value === "*" ? "" : folder.value.slice(1)
    const refused: string[] = []
    files.disabled = true
    for (const [index, file] of chosen.entries()) {
      notice.textContent = `Uploading ${index + 1} of ${chosen.length}: ${file.name}`
      const answer = await media.upload(file, to)
      if (!answer.ok) refused.push(`${file.name}: ${answer.message}`)
    }
    files.disabled = false
    files.value = ""
    notice.textContent = refused.length ? refused.join(" · ") : "Uploaded"
    await reload()
  })

  const element = el(doc, "div", { class: "cms-media-browser" }, [
    el(doc, "div", { class: "cms-filters" }, [
      el(doc, "hamur-input", {}, [search]),
      folder,
      ...(trash ? [place] : []),
      files,
    ]),
    notice,
    grid,
    more.element,
  ])
  // A form the browser stands in would take Enter as its own.
  element.addEventListener("keydown", (event) => {
    if (event.key !== "Enter") return
    event.stopPropagation()
    if (event.target === search) event.preventDefault()
  })
  return { element, reload }
}
