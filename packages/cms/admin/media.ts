import type { AdminMediaFile } from "../src/server/admin/media.ts"
import type { AdminMedia } from "../src/server/media.ts"
import type { Answer } from "./api.ts"
import { button, el } from "./dom.ts"
import { mediaBrowser } from "./media-browser.ts"
import type { MediaClient } from "./media-client.ts"

export interface MediaContext {
  doc: Document
  media: MediaClient
  base: string
  open(path: string): void
}

const CACHED = "Copies that browsers and CDNs keep stay until they expire."
const percent = (value: number) => String(Math.round(value * 100))

/** The media library: its files, and the one chosen with its name, folder, alternative text, focal point and the entries that use it. */
export function mediaPage({ doc, media, base, open }: MediaContext): { element: HTMLElement; loaded: Promise<void> } {
  const notice = el(doc, "p", { class: "cms-notice", role: "status" })
  const detail = el(doc, "div", { class: "cms-media-detail" })
  let opened = 0
  const browser = mediaBrowser({
    doc,
    media,
    trash: true,
    open: (file) => {
      opened++
      void choose(file.id)
    },
  })
  let choices = 0
  /** What is typed in the fields of the file that is shown and differs from it, by the names of the fields. */
  let typed = (): Map<string, string> => new Map()

  /** Shows the file `id` as it is now, with what `kept` says is typed in its fields. */
  async function choose(id: string, kept: () => ReadonlyMap<string, string> = () => new Map()): Promise<void> {
    const own = ++choices
    const answer = await media.get(id)
    if (own !== choices) return
    notice.textContent = answer.ok ? "" : answer.message
    detail.replaceChildren(...(answer.ok ? [detailOf(answer.data, kept())] : []))
  }

  /**
   * Shows what a write answers, then the list and, unless another file was opened meanwhile, the file as they are now. What is typed
   * and is not in `sent`, the fields the write stored, stays.
   */
  async function write(
    run: () => Promise<Answer<unknown>>,
    done: string,
    id?: string,
    sent: ReadonlyMap<string, string> = new Map(),
  ): Promise<void> {
    const own = opened
    const answer = await run()
    if (answer.ok) {
      if (own === opened) {
        if (id === undefined) {
          choices++
          detail.replaceChildren()
        } else await choose(id, () => new Map([...typed()].filter(([name, value]) => sent.get(name) !== value)))
      }
      await browser.reload()
    }
    notice.textContent = answer.ok ? done : answer.message
  }

  /** Asks before a file leaves, with how many entries still name it. */
  const asked = (file: AdminMedia, question: string): boolean =>
    doc.defaultView!.confirm(
      file.uses === 0
        ? question
        : `${question} ${file.uses === 1 ? "1 entry uses" : `${file.uses} entries use`} it and will show it as missing.`,
    )

  function detailOf(file: AdminMediaFile, kept: ReadonlyMap<string, string>): HTMLElement {
    const inputs: Array<{ id: string; native: HTMLInputElement; stored: string }> = []
    const input = (id: string, label: string, value: string, attributes: Record<string, string> = {}) => {
      const native = el(doc, "input", { id: `cms-media-${id}`, type: "text", value, ...attributes }) as HTMLInputElement
      inputs.push({ id, native, stored: native.value })
      native.value = kept.get(id) ?? native.value
      const field = el(doc, "div", { class: "cms-field" }, [
        el(doc, "label", { for: `cms-media-${id}` }, [label]),
        el(doc, "hamur-input", {}, [native]),
      ])
      return { native, field }
    }
    const name = input("name", "Name", file.name)
    const folder = input("folder", "Folder", file.folder)
    const alt = input("alt", "Alternative text", file.alt ?? "")
    const range = { type: "number", min: "0", max: "100" }
    const x = input("focal-x", "Focal point, % from the left", file.focal ? percent(file.focal.x) : "", range)
    const y = input("focal-y", "Focal point, % from the top", file.focal ? percent(file.focal.y) : "", range)
    typed = () =>
      new Map(
        inputs.filter(({ native, stored }) => native.value !== stored).map(({ id, native }) => [id, native.value]),
      )
    const picture =
      file.type.startsWith("image/") && !file.trashed
        ? el(doc, "img", { src: file.url, alt: file.alt ?? "", class: "cms-media-picture" })
        : undefined
    picture?.addEventListener("click", (event) => {
      const box = picture.getBoundingClientRect()
      if (!box.width || !box.height) return
      x.native.value = percent((event.clientX - box.left) / box.width)
      y.native.value = percent((event.clientY - box.top) / box.height)
    })
    const save = async () => {
      // Another member may have changed the other fields since the file was opened.
      const sent = typed()
      const focal =
        x.native.value === "" || y.native.value === ""
          ? null
          : { x: Number(x.native.value) / 100, y: Number(y.native.value) / 100 }
      const changes = {
        ...(sent.has("name") ? { name: name.native.value } : {}),
        ...(sent.has("folder") ? { folder: folder.native.value } : {}),
        ...(sent.has("alt") ? { alt: alt.native.value || null } : {}),
        ...(sent.has("focal-x") || sent.has("focal-y") ? { focal } : {}),
      }
      await write(() => media.edit(file.id, changes), "Saved", file.id, sent)
    }
    const replace = el(doc, "input", { type: "file", "aria-label": `Replace ${file.name}` }) as HTMLInputElement
    replace.addEventListener("change", async () => {
      const [next] = replace.files ?? []
      if (!next) return
      replace.disabled = true
      const run = async () => {
        const answer = await media.replace(file, next)
        replace.disabled = false
        replace.value = ""
        return answer
      }
      await write(run, "Replaced", file.id)
    })
    const trash = async () => {
      if (!asked(file, `Move ${file.name} to the trash?`)) return
      await write(() => media.trash(file.id, file.uses > 0), `${file.name} is in the trash`, file.id)
    }
    const remove = async () => {
      if (!asked(file, `Delete ${file.name} for good? ${CACHED}`)) return
      await write(() => media.remove(file.id, file.uses > 0), `Deleted ${file.name}`)
    }
    const hidden = file.uses - file.usedBy.length
    const uses = file.usedBy.map(({ collection, id }) => {
      const path = `/c/${encodeURIComponent(collection)}/${encodeURIComponent(id)}`
      const link = el(doc, "a", { href: `${base}${path}` }, [`${collection}/${id}`])
      link.addEventListener("click", (event) => {
        event.preventDefault()
        open(path)
      })
      return el(doc, "li", {}, [link])
    })
    const size = file.width === null ? "" : ` · ${file.width} × ${file.height}`
    return el(doc, "section", { "aria-label": file.name }, [
      el(doc, "h2", {}, [file.name]),
      el(doc, "p", { class: "cms-state" }, [`${file.type}${size} · version ${file.version}`]),
      ...(picture ? [picture] : []),
      ...(file.trashed ? [] : [name.field, folder.field, alt.field, ...(picture ? [x.field, y.field] : [])]),
      el(doc, "h3", {}, ["Used by"]),
      el(doc, "ul", {}, [
        ...uses,
        ...(hidden > 0 ? [el(doc, "li", {}, [hidden === 1 ? "1 other entry" : `${hidden} other entries`])] : []),
        ...(file.uses === 0 ? [el(doc, "li", {}, ["No entry"])] : []),
      ]),
      el(
        doc,
        "div",
        { class: "cms-actions" },
        file.trashed
          ? [
              button(doc, "Restore", () => void write(() => media.restore(file.id), "Restored", file.id)).element,
              button(doc, "Delete", () => void remove()).element,
            ]
          : [
              button(doc, "Save", () => void save()).element,
              el(doc, "label", {}, ["Replace with ", replace]),
              button(doc, "Move to trash", () => void trash()).element,
            ],
      ),
    ])
  }

  const element = el(doc, "section", { class: "cms-page" }, [
    el(doc, "h1", {}, ["Media"]),
    notice,
    detail,
    browser.element,
  ])
  return { element, loaded: browser.reload() }
}
