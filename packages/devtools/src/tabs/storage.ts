import { defineDevtoolsApp } from "hamur/app"
import { element, tone, UI } from "../panel/ui.ts"
import type { ItemValue, StorageChange } from "../server/storage.ts"

export type EditorMode = "json" | "text" | "hex"

const MODES: Array<[EditorMode, string]> = [
  ["json", "JSON"],
  ["text", "Text"],
  ["hex", "Hex"],
]

const hexOf = (bytes: Uint8Array): string => Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("")

function bytesOf(hex: string): Uint8Array {
  const clean = hex.replace(/\s+/g, "")
  if (clean.length % 2 !== 0 || /[^0-9a-f]/i.test(clean)) throw new Error("Hex is two digits per byte, 0-9 and a-f")
  return Uint8Array.from({ length: clean.length / 2 }, (_, index) =>
    Number.parseInt(clean.slice(index * 2, index * 2 + 2), 16),
  )
}

/** The editor's mode and text for an item as `api/storage/item` answers it. */
export function editorOf(item: ItemValue): { mode: EditorMode; text: string } {
  if (item.type === "bytes") return { mode: "hex", text: item.value }
  if (item.type === "text") return { mode: "text", text: item.value }
  return { mode: "json", text: JSON.stringify(item.value, null, 2) }
}

/** The editor's text read in `from` and written in `to`: text and hex convert through UTF-8, JSON is kept as its text. */
export function convertEditor(text: string, from: EditorMode, to: EditorMode): string {
  if (from === to) return text
  if (to === "hex") return hexOf(new TextEncoder().encode(text))
  if (from === "hex") {
    try {
      return new TextDecoder("utf-8", { fatal: true }).decode(bytesOf(text))
    } catch {
      throw new Error("These bytes are not UTF-8 text; keep the Hex mode")
    }
  }
  return text
}

/** The `PUT` body for the editor's text in `mode`; `raw` is kept from the item that was opened. */
export function itemOf(text: string, mode: EditorMode, raw: boolean): ItemValue {
  const extra = raw ? { raw: true as const } : {}
  if (mode === "hex") return { type: "bytes", value: hexOf(bytesOf(text)), ...extra }
  if (mode === "text") return { type: "text", value: text, ...extra }
  try {
    return { type: "json", value: JSON.parse(text), ...extra }
  } catch (error) {
    throw new Error(`The value must be JSON: ${error instanceof Error ? error.message : String(error)}`)
  }
}

const mark = (button: HTMLElement, on: boolean): void => {
  if (on) button.setAttribute("aria-current", "true")
  else button.removeAttribute("aria-current")
  button.classList.toggle("bg-active", on)
}

const NOTE = `m-0 px-4 py-1 ${UI.hint} empty:hidden`
const NOTE_FAIL = `m-0 px-4 py-1 ${UI.fail} empty:hidden`
const LIST = "m-0 p-0 list-none"
const ITEM = `${UI.listButton} justify-between`

const messageOf = (error: unknown): string => (error instanceof Error ? error.message : String(error))

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`api/storage/${path}`, init)
  if (response.status === 204) return undefined as T
  const body = (await response.json().catch(() => ({}))) as { error?: string }
  if (!response.ok) throw new Error(body.error ?? `api/storage/${path} answered ${response.status}`)
  return body as T
}

const query = (params: Record<string, string>): string => new URLSearchParams(params).toString()

export default defineDevtoolsApp({
  async init(canvas, ctx) {
    canvas.className = "flex flex-1 min-h-0"
    const mountList = element("ul", { className: LIST })
    const prefix = element("input", {
      type: "search",
      placeholder: "Prefix",
      name: "prefix",
      className: `${UI.field} flex-1`,
    })
    prefix.setAttribute("aria-label", "Key prefix")
    const keyList = element("ul", { className: LIST })
    const keyNote = element("p", { className: NOTE })
    const editor = element(
      "section",
      { className: "flex-1 min-w-0 overflow-auto p-4" },
      element("p", { className: UI.hint }, "Choose a key"),
    )
    canvas.append(
      element(
        "aside",
        { className: "w-48 flex-none py-1.5 border-r border-line overflow-auto" },
        element("h2", { className: `m-0 ${UI.groupHead}` }, "Mounts"),
        mountList,
      ),
      element(
        "section",
        { className: "w-72 flex-none flex flex-col py-1.5 border-r border-line min-h-0" },
        element("h2", { className: `m-0 ${UI.groupHead}` }, "Keys"),
        element("div", { className: "flex-none flex px-1.5 py-1.5" }, prefix),
        keyNote,
        element("div", { className: "flex-1 min-h-0 overflow-auto" }, keyList),
      ),
      editor,
    )

    let mount: string | undefined
    let open:
      { key: string; raw: boolean; dirty: boolean; status: HTMLOutputElement; load: () => Promise<void> } | undefined

    async function loadKeys(): Promise<void> {
      if (mount === undefined) return
      try {
        const { keys, truncated } = await call<{ keys: string[]; truncated: boolean }>(
          `keys?${query({ mount, prefix: prefix.value })}`,
        )
        keyNote.textContent = truncated ? `The first ${keys.length} keys` : keys.length ? "" : "No keys"
        keyNote.className = NOTE
        keyList.replaceChildren(
          ...keys.map((key) => {
            const button = element("button", { type: "button", className: `${ITEM} break-all` }, key)
            button.dataset.key = key
            mark(button, open?.key === key)
            button.addEventListener("click", () => void openItem(key))
            return element("li", { className: "px-1.5" }, button)
          }),
        )
      } catch (error) {
        keyNote.className = NOTE_FAIL
        keyNote.textContent = messageOf(error)
        keyList.replaceChildren()
      }
    }

    async function openItem(key: string): Promise<void> {
      const at = mount!
      const textarea = element("textarea", { name: "value", rows: 14, spellcheck: false, className: UI.textarea })
      textarea.setAttribute("aria-label", `Value of ${key}`)
      const modeSelect = element(
        "select",
        { name: "mode", className: `${UI.field} w-24` },
        ...MODES.map(([value, label]) => element("option", { value }, label)),
      )
      modeSelect.setAttribute("aria-label", "Mode")
      const status = element("output")
      tone(status, false)
      const save = element("button", { type: "submit", className: UI.primary }, "Save")
      const remove = element("button", { type: "button", className: UI.button }, "Delete")
      remove.dataset.delete = ""
      const form = element(
        "form",
        { className: "flex flex-col gap-2" },
        element("div", { className: "flex items-center gap-1.5" }, modeSelect, save, remove),
        textarea,
        status,
      )
      editor.replaceChildren(
        element("h2", { className: "m-0 mb-2 font-mono text-sm font-medium text-fg break-all" }, key),
        form,
      )
      editor.dataset.key = key
      let mode: EditorMode = "json"
      const state = {
        key,
        raw: false,
        dirty: false,
        status,
        async load() {
          tone(status, false)
          try {
            const item = await call<ItemValue>(`item?${query({ mount: at, key })}`)
            const shown = editorOf(item)
            mode = shown.mode
            modeSelect.value = mode
            textarea.value = shown.text
            state.raw = item.raw === true
            state.dirty = false
            editor.dataset.type = item.type
          } catch (error) {
            tone(status, true)
            status.textContent = messageOf(error)
          }
        },
      }
      open = state
      for (const button of keyList.querySelectorAll<HTMLButtonElement>("button[data-key]"))
        mark(button, button.dataset.key === key)
      textarea.addEventListener("input", () => void (state.dirty = true))
      modeSelect.addEventListener("change", () => {
        const next = modeSelect.value as EditorMode
        try {
          textarea.value = convertEditor(textarea.value, mode, next)
          mode = next
          tone(status, false)
          status.textContent = ""
        } catch (error) {
          modeSelect.value = mode
          tone(status, true)
          status.textContent = messageOf(error)
        }
      })
      form.addEventListener("submit", async (event) => {
        event.preventDefault()
        tone(status, false)
        let item: ItemValue
        try {
          item = itemOf(textarea.value, mode, state.raw)
        } catch (error) {
          tone(status, true)
          status.textContent = messageOf(error)
          return
        }
        save.disabled = true
        try {
          await call(`item?${query({ mount: at, key })}`, {
            method: "PUT",
            headers: { "content-type": "application/json" },
            body: JSON.stringify(item),
          })
          state.dirty = false
          status.textContent = "Saved"
          editor.dataset.saved = ""
        } catch (error) {
          tone(status, true)
          status.textContent = messageOf(error)
        } finally {
          save.disabled = false
        }
      })
      remove.addEventListener("click", async () => {
        remove.disabled = true
        try {
          await call(`item?${query({ mount: at, key })}`, { method: "DELETE" })
          open = undefined
          editor.replaceChildren(element("p", { className: UI.hint }, `Deleted ${key}`))
          delete editor.dataset.key
          await loadKeys()
        } catch (error) {
          tone(status, true)
          status.textContent = messageOf(error)
          remove.disabled = false
        }
      })
      await state.load()
    }

    function selectMount(name: string): void {
      mount = name
      open = undefined
      editor.replaceChildren(element("p", { className: UI.hint }, "Choose a key"))
      delete editor.dataset.key
      for (const button of mountList.querySelectorAll<HTMLButtonElement>("button[data-mount]"))
        mark(button, button.dataset.mount === name)
      void loadKeys()
    }

    let typing: ReturnType<typeof setTimeout> | undefined
    prefix.addEventListener("input", () => {
      clearTimeout(typing)
      typing = setTimeout(() => void loadKeys(), 200)
    })

    let pending: ReturnType<typeof setTimeout> | undefined
    const off = ctx.on("devtools:storage", (data) => {
      const change = data as StorageChange
      if (change.mount !== mount) return
      clearTimeout(pending)
      pending = setTimeout(() => void loadKeys(), 100)
      if (open?.key !== change.key) return
      if (change.op === "remove") {
        tone(open.status, false)
        open.status.textContent = "Removed on the server; Save writes it again"
      } else if (open.dirty) {
        tone(open.status, false)
        open.status.textContent = "Changed on the server; Save overwrites it"
      } else void open.load()
    })

    try {
      const mounts = await call<Array<{ mount: string; driver: string }>>("mounts")
      mountList.replaceChildren(
        ...mounts.map(({ mount: name, driver }) => {
          const button = element(
            "button",
            { type: "button", className: ITEM },
            element("code", { className: "truncate" }, name),
            element("span", { className: "text-fg-4" }, driver),
          )
          button.dataset.mount = name
          button.addEventListener("click", () => selectMount(name))
          return element("li", { className: "px-1.5" }, button)
        }),
      )
      if (!mounts.length) mountList.replaceWith(element("p", { className: UI.notice }, "No mounts"))
    } catch (error) {
      mountList.replaceWith(element("p", { className: UI.error }, messageOf(error)))
    }

    return () => {
      off()
      clearTimeout(pending)
      clearTimeout(typing)
    }
  },
})
