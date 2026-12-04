import { defineDevtoolsApp } from "hamur/app"
import type { AssetRow, AssetType } from "../dev/assets.ts"
import { element, pill, UI } from "../panel/ui.ts"
import { sourceLink } from "../source-link.ts"

export type AssetFilter = AssetType | "all"

export const FILTERS: Array<[AssetFilter, string]> = [
  ["all", "All"],
  ["image", "Images"],
  ["font", "Fonts"],
  ["text", "Text"],
  ["other", "Other"],
]

const TEXT_PREVIEW_BYTES = 64 * 1024

/** `1536` → `1.5 KB`: bytes below 1024, then KB and MB with one decimal. */
export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`
}

/** The rows of one type whose URL holds `text`, ignoring case. */
export function filterAssets(rows: AssetRow[], type: AssetFilter, text: string): AssetRow[] {
  const needle = text.trim().toLowerCase()
  return rows.filter(
    (row) => (type === "all" || row.type === type) && (needle === "" || row.url.toLowerCase().includes(needle)),
  )
}

/** The card's second line: size, then `width×height` for an image whose header was read. */
export function assetDetail(row: AssetRow): string {
  return row.width !== undefined && row.height !== undefined
    ? `${formatBytes(row.bytes)} · ${row.width}×${row.height}`
    : formatBytes(row.bytes)
}

const nameOf = (url: string): string => url.slice(url.lastIndexOf("/") + 1)

const CARD =
  "flex flex-col gap-1 w-full p-1.5 rounded-md border-0 bg-field ring-1 ring-inset text-left text-fg cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"

function lit(card: HTMLElement, on: boolean): void {
  card.setAttribute("aria-current", String(on))
  card.classList.toggle("ring-accent", on)
  card.classList.toggle("ring-line", !on)
}

const messageOf = (error: unknown): string => (error instanceof Error ? error.message : String(error))

async function copy(row: AssetRow, button: HTMLButtonElement): Promise<void> {
  try {
    await navigator.clipboard.writeText(new URL(row.url, location.origin).href)
    button.textContent = "Copied"
  } catch {
    button.textContent = "Copy failed"
  }
  setTimeout(() => void (button.textContent = "Copy"), 1200)
}

function thumbnail(row: AssetRow): HTMLElement {
  if (row.type === "image")
    return element("img", {
      src: row.url,
      alt: "",
      loading: "lazy",
      decoding: "async",
      className: "max-w-full max-h-full object-contain",
    })
  return element(
    "span",
    { className: "font-mono text-xs font-semibold text-fg-3" },
    row.url.includes(".")
      ? row.url
          .slice(row.url.lastIndexOf(".") + 1)
          .toUpperCase()
          .slice(0, 5)
      : "FILE",
  )
}

async function preview(row: AssetRow): Promise<HTMLElement> {
  if (row.type === "image")
    return element("img", { src: row.url, alt: nameOf(row.url), className: "block max-w-full max-h-80 mx-auto" })
  if (row.type === "font") {
    const family = `hamur-devtools-${row.url.replace(/[^a-z0-9]/gi, "-")}`
    try {
      const face = new FontFace(family, `url(${JSON.stringify(row.url)})`)
      document.fonts.add(await face.load())
      const sample = element(
        "p",
        { className: "m-0 text-xl break-words" },
        "The quick brown fox jumps over the lazy dog 0123456789",
      )
      sample.style.fontFamily = family
      return sample
    } catch (error) {
      return element("p", { className: UI.fail }, `This font does not load: ${messageOf(error)}`)
    }
  }
  if (row.type === "text") {
    const response = await fetch(row.url, { headers: { range: `bytes=0-${TEXT_PREVIEW_BYTES - 1}` } })
    const text = await response.text()
    return element(
      "pre",
      { className: "m-0 max-h-80 overflow-auto font-mono text-xs leading-normal whitespace-pre-wrap" },
      row.bytes > TEXT_PREVIEW_BYTES ? `${text}\n…` : text,
    )
  }
  return element("p", { className: UI.hint }, "No preview for this type")
}

async function upload(
  file: File,
  overwrite: boolean,
): Promise<{ status: number; body: { error?: string } & Partial<AssetRow> }> {
  const form = new FormData()
  form.append("file", file)
  const response = await fetch(`api/assets${overwrite ? "?overwrite=1" : ""}`, { method: "POST", body: form })
  return {
    status: response.status,
    body: (await response.json().catch(() => ({}))) as { error?: string } & Partial<AssetRow>,
  }
}

const STATUS = "flex flex-col gap-1 text-xs empty:hidden"
const statusClass = (failed: boolean): string => `${STATUS} ${failed ? "text-red" : "text-fg-3"}`
const dropClass = (over: boolean): string =>
  `flex flex-col items-center gap-2 p-4 border-2 border-dashed rounded-md text-center text-fg-3 ${over ? "border-accent" : "border-line-strong"}`

export default defineDevtoolsApp({
  async init(canvas) {
    canvas.className = "flex flex-1 min-h-0"
    const filterBar = element("div", { className: "flex gap-0.5" })
    filterBar.setAttribute("role", "group")
    filterBar.setAttribute("aria-label", "Type")
    const search = element("input", {
      type: "search",
      placeholder: "Filter by name",
      name: "filter",
      className: `${UI.field} w-56`,
    })
    search.setAttribute("aria-label", "Filter by name")
    const grid = element("ul", {
      className: "grid grid-cols-[repeat(auto-fill,minmax(8.5rem,1fr))] gap-2 m-0 p-2 list-none",
    })
    const note = element("p", { className: `${UI.notice} empty:hidden` })
    const pane = element("section", { className: "flex flex-col gap-2" })
    pane.dataset.pane = ""
    const picker = element("input", {
      type: "file",
      name: "file",
      multiple: true,
      className: "max-w-full text-xs text-fg-3",
    })
    picker.setAttribute("aria-label", "Upload to public/")
    const dropStatus = element("output", { className: statusClass(false) })
    const drop = element(
      "div",
      { className: dropClass(false) },
      element(
        "p",
        { className: "m-0 text-xs text-fg-3" },
        "Drop files here to write them to ",
        element("code", { className: "font-mono" }, "public/"),
      ),
      picker,
      dropStatus,
    )
    drop.dataset.drop = ""
    const side = element(
      "aside",
      { className: "w-80 flex-none flex flex-col gap-4 p-4 border-l border-line overflow-auto" },
      pane,
      drop,
    )
    const root = element(
      "div",
      { className: "flex flex-1 min-w-0 min-h-0" },
      element(
        "section",
        { className: "flex-1 min-w-0 flex flex-col" },
        element("div", { className: UI.strip }, filterBar, element("span", { className: "flex-1" }), search),
        note,
        element("div", { className: "flex-1 min-h-0 overflow-auto" }, grid),
      ),
      side,
    )
    canvas.append(root)

    let rows: AssetRow[] = []
    let filter: AssetFilter = "all"
    let selected: string | undefined

    function select(url: string): void {
      selected = url
      for (const card of grid.querySelectorAll<HTMLButtonElement>("button[data-url]"))
        lit(card, card.dataset.url === url)
      const row = rows.find((candidate) => candidate.url === url)
      if (!row) {
        pane.replaceChildren(element("p", { className: UI.hint }, "Choose an asset"))
        return
      }
      const copyButton = element("button", { type: "button", className: UI.button }, "Copy")
      copyButton.dataset.copy = ""
      copyButton.addEventListener("click", () => void copy(row, copyButton))
      const actions = element(
        "div",
        { className: "flex flex-wrap items-center gap-1.5" },
        element("code", { className: "font-mono text-xs text-fg-2 break-all" }, row.url),
        copyButton,
      )
      if (row.file) {
        const open = sourceLink(row.file)
        open.textContent = "Open in editor"
        open.title = row.file
        actions.append(open)
      }
      const body = element(
        "div",
        { className: "p-2 rounded-md bg-field ring-1 ring-inset ring-line" },
        element("p", { className: UI.hint }, "Loading…"),
      )
      pane.replaceChildren(
        element("h2", { className: "m-0 font-mono text-sm font-medium text-fg break-all" }, nameOf(row.url)),
        actions,
        element(
          "p",
          { className: `m-0 ${UI.hint} break-all` },
          assetDetail(row),
          row.module ? ` · from ${row.module}, read-only` : row.file ? ` · ${row.file}` : "",
        ),
        body,
      )
      pane.dataset.url = row.url
      void preview(row).then(
        (node) => selected === url && body.replaceChildren(node),
        (error) => selected === url && body.replaceChildren(element("p", { className: UI.fail }, messageOf(error))),
      )
    }

    function draw(): void {
      const shown = filterAssets(rows, filter, search.value)
      note.textContent = rows.length === 0 ? "No public files" : shown.length === 0 ? "No asset matches" : ""
      grid.replaceChildren(
        ...shown.map((row) => {
          const detail = element("span", { className: "text-2xs text-fg-3" }, assetDetail(row))
          detail.dataset.detail = ""
          const card = element(
            "button",
            { type: "button", className: CARD },
            element(
              "span",
              { className: "grid place-items-center h-20 rounded bg-panel overflow-hidden" },
              thumbnail(row),
            ),
            element("strong", { className: "font-mono text-xs font-semibold break-all" }, nameOf(row.url)),
            detail,
          )
          card.dataset.url = row.url
          card.dataset.type = row.type
          if (row.module) card.dataset.module = row.module
          lit(card, row.url === selected)
          card.addEventListener("click", () => select(row.url))
          const copyButton = element(
            "button",
            {
              type: "button",
              className: `${UI.button} absolute top-2 right-2 opacity-0 group-hover:opacity-100 focus:opacity-100`,
            },
            "Copy",
          )
          copyButton.dataset.copy = row.url
          copyButton.addEventListener("click", () => void copy(row, copyButton))
          return element("li", { className: "relative group" }, card, copyButton)
        }),
      )
    }

    for (const [value, label] of FILTERS) {
      const button = element("button", { type: "button", className: pill(value === filter) }, label)
      button.dataset.filter = value
      button.setAttribute("aria-pressed", String(value === filter))
      button.addEventListener("click", () => {
        filter = value
        for (const other of filterBar.querySelectorAll<HTMLButtonElement>("button")) {
          other.setAttribute("aria-pressed", String(other.dataset.filter === value))
          other.className = pill(other.dataset.filter === value)
        }
        draw()
      })
      filterBar.append(button)
    }
    search.addEventListener("input", draw)

    async function load(): Promise<void> {
      try {
        const response = await fetch("api/assets")
        const body = (await response.json()) as AssetRow[] | { error?: string }
        if (!response.ok || !Array.isArray(body))
          throw new Error((body as { error?: string }).error ?? `api/assets answered ${response.status}`)
        rows = body
        note.className = `${UI.notice} empty:hidden`
        draw()
        select(selected ?? rows[0]?.url ?? "")
      } catch (error) {
        note.className = `${UI.error} empty:hidden`
        note.textContent = messageOf(error)
      }
    }

    async function send(files: File[]): Promise<void> {
      dropStatus.className = statusClass(false)
      dropStatus.replaceChildren()
      let last: string | undefined
      for (const file of files) {
        let { status, body } = await upload(file, false)
        if (status === 409 && body.error?.endsWith("send overwrite=1 to replace it")) {
          const replace = await new Promise<boolean>((resolve) => {
            const yes = element("button", { type: "button", className: UI.button }, "Replace")
            yes.dataset.replace = ""
            const no = element("button", { type: "button", className: UI.button }, "Keep")
            yes.addEventListener("click", () => resolve(true))
            no.addEventListener("click", () => resolve(false))
            dropStatus.replaceChildren(element("span", {}, `public/${file.name} exists`), yes, no)
          })
          dropStatus.replaceChildren()
          if (!replace) continue
          ;({ status, body } = await upload(file, true))
        }
        if (status >= 400) {
          dropStatus.className = statusClass(true)
          dropStatus.append(element("span", {}, `${file.name}: ${body.error ?? `answered ${status}`}`))
          continue
        }
        last = body.url
        dropStatus.append(element("span", {}, `Wrote public/${file.name}`))
      }
      if (last) selected = last
      await load()
    }

    let depth = 0
    root.addEventListener("dragenter", (event) => {
      event.preventDefault()
      depth++
      drop.dataset.over = ""
      drop.className = dropClass(true)
    })
    root.addEventListener("dragleave", () => {
      if (--depth <= 0) {
        delete drop.dataset.over
        drop.className = dropClass(false)
      }
    })
    root.addEventListener("dragover", (event) => event.preventDefault())
    root.addEventListener("drop", (event) => {
      event.preventDefault()
      depth = 0
      delete drop.dataset.over
      drop.className = dropClass(false)
      const files = Array.from(event.dataTransfer?.files ?? [])
      if (files.length) void send(files)
    })
    picker.addEventListener("change", () => {
      const files = Array.from(picker.files ?? [])
      picker.value = ""
      if (files.length) void send(files)
    })

    await load()
  },
})
