import type { AdminCollection } from "../src/server/admin/types.ts"
import type { AdminEntry, AdminRow } from "../src/server/admin/entries.ts"
import type { CursorPage } from "hamur/server"
import { segment, type AdminApi, type Answer } from "./api.ts"
import { button, el } from "./dom.ts"
import { entryForm, type Control } from "./form.ts"
import type { JsonSchema } from "./schema.ts"

export interface EditorContext {
  doc: Document
  api: AdminApi
  base: string
  collection: AdminCollection
  id: string
  open(path: string): void
}

/** The entries a reference field offers: the first page of the collection it names. */
export function referencesOf(api: AdminApi) {
  return async (collection: string) => {
    const answer = await api.get<CursorPage<AdminRow>>(`c/${segment(collection)}`)
    return answer.ok ? answer.data.items.map(({ id, title }) => ({ id, title })) : []
  }
}

/**
 * One entry: its form from the collection's schema, its path, and save, publish, unpublish and trash, each with the version it was
 * opened at; a page's entry has "Share preview", whose link shows the entry as it is saved.
 */
export function editorPage(ctx: EditorContext): { element: HTMLElement; loaded: Promise<void> } {
  const { doc, api, collection, id } = ctx
  const target = `c/${segment(collection.name)}/${segment(id)}`
  const element = el(doc, "section", { class: "cms-page" }, [el(doc, "h1", {}, [id])])
  const notice = el(doc, "p", { class: "cms-notice", role: "status" })
  const state = el(doc, "p", { class: "cms-state" })
  let version = 0
  let form: Control | undefined
  let path: HTMLInputElement | undefined
  const show = (status: string, trashed: boolean) => {
    state.textContent = `${trashed ? "In the trash · " : ""}${status} · version ${version}`
  }
  const failed = (answer: Answer<unknown> & { ok: false }) => {
    notice.replaceChildren(answer.message)
    if (answer.status === 409) notice.append(" ", button(doc, "Reload", () => ctx.open(`/${target}`)).element)
  }
  const loaded = api.get<AdminEntry>(target).then((answer) => {
    if (!answer.ok) {
      element.append(el(doc, "p", { class: "cms-notice", role: "status" }, [answer.message]))
      return
    }
    const { entry, trashed } = answer.data
    let status: string = answer.data.status
    version = answer.data.version
    show(status, trashed)
    form = entryForm({ doc, references: referencesOf(api) }, collection.schema as JsonSchema, entry.data)
    const fields: Node[] = []
    if (collection.type === "page") {
      path = el(doc, "input", { id: "cms-entry-path", type: "text", value: entry.path ?? "" }) as HTMLInputElement
      fields.push(
        el(doc, "div", { class: "cms-field" }, [
          el(doc, "label", { for: "cms-entry-path" }, ["Path"]),
          el(doc, "hamur-input", {}, [path]),
        ]),
      )
    }
    const at = el(doc, "input", { id: "cms-entry-at", type: "datetime-local" }) as HTMLInputElement
    const write = async (run: () => Promise<Answer<{ version: number; status?: string }>>, done: string) => {
      const result = await run()
      if (!result.ok) return failed(result)
      version = result.data.version
      status = result.data.status ?? status
      show(status, trashed)
      notice.replaceChildren(done)
    }
    const save = () =>
      write(
        () =>
          api.send("PATCH", target, {
            version,
            data: form!.value(),
            ...(path ? { path: path.value === "" ? null : path.value } : {}),
          }),
        "Saved",
      )
    const publish = () =>
      write(
        () =>
          api.send("POST", `${target}/publish`, {
            version,
            ...(at.value ? { at: new Date(at.value).toISOString() } : {}),
          }),
        at.value ? "Scheduled" : "Published",
      )
    const unpublish = () => write(() => api.send("POST", `${target}/unpublish`, { version }), "Unpublished")
    const trash = async () => {
      const result = await api.send<{ version: number }>("DELETE", target, { version })
      if (!result.ok) return failed(result)
      ctx.open(`/c/${segment(collection.name)}`)
    }
    const share = async () => {
      const result = await api.send<{ url: string }>("POST", `${target}/preview`, {})
      if (!result.ok) return failed(result)
      const { href } = new URL(result.data.url, doc.baseURI)
      notice.replaceChildren("Preview link, open to anyone who has it for 24 hours: ", el(doc, "a", { href }, [href]))
    }
    element.append(
      state,
      ...fields,
      form.element,
      el(doc, "div", { class: "cms-field" }, [
        el(doc, "label", { for: "cms-entry-at" }, ["Publish at"]),
        el(doc, "hamur-input", {}, [at]),
      ]),
      el(doc, "div", { class: "cms-actions" }, [
        button(doc, "Save", () => void save()).element,
        button(doc, "Publish", () => void publish()).element,
        button(doc, "Unpublish", () => void unpublish()).element,
        ...(path ? [button(doc, "Share preview", () => void share()).element] : []),
        button(doc, "Move to trash", () => void trash()).element,
      ]),
      notice,
    )
  })
  return { element, loaded }
}
