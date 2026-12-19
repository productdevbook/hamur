import type { AdminCollection } from "../src/server/admin/types.ts"
import type { AdminEntry, AdminRow } from "../src/server/admin/entries.ts"
import type { CursorPage } from "hamur/server"
import { segment, type AdminApi, type Answer } from "./api.ts"
import { button, el } from "./dom.ts"
import { stateText } from "./list.ts"
import { entryForm, type Control } from "./form.ts"
import type { MediaClient } from "./media-client.ts"
import type { JsonSchema } from "./schema.ts"

export interface EditorContext {
  doc: Document
  api: AdminApi
  base: string
  collection: AdminCollection
  id: string
  /** The admin deployment of a static site, which renders no page to share. */
  separate?: boolean
  /** The media library, for a user who may use it. */
  media?: MediaClient | undefined
  open(path: string): void
}

/** The entries a reference field offers: the first page of the collection it names. */
export function referencesOf(api: AdminApi) {
  return async (collection: string) => {
    const answer = await api.get<CursorPage<AdminRow>>(`c/${segment(collection)}`)
    return answer.ok ? answer.data.items.map(({ id, title }) => ({ id, title })) : []
  }
}

/** The `path` of "Share preview": none for the entry's `own` page and an empty field, the path and query of a URL of this site, any other text as it is. */
function pageSent(value: string, own: string, here: string): { path?: string } {
  if (value === own || value === "") return {}
  const url = /^https?:\/\//i.test(value) && URL.canParse(value) ? new URL(value) : undefined
  return { path: url && url.origin === new URL(here).origin ? `${url.pathname}${url.search}` : value }
}

/**
 * One entry: its form from the collection's schema, its path, and save, publish, unpublish and trash, each with the version it was
 * opened at; "Share preview" makes a link to the page that shows the entry, which shows it as it is saved.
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
  let origin: string | undefined
  const show = (status: string, trashed: boolean) => {
    state.textContent = `${trashed ? "In the trash · " : ""}${status} · version ${version}${origin === undefined ? "" : ` · ${origin}`}`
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
    origin = stateText(answer.data.state)
    show(status, trashed)
    form = entryForm(
      { doc, references: referencesOf(api), media: ctx.media },
      collection.schema as JsonSchema,
      entry.data,
    )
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
    let own = answer.data.page ?? ""
    const page = el(doc, "input", { id: "cms-entry-page", type: "text", value: own }) as HTMLInputElement
    const write = async (
      run: () => Promise<Answer<{ version: number; status?: string; state?: AdminEntry["state"] }>>,
      done: string,
    ) => {
      const result = await run()
      if (!result.ok) return failed(result)
      version = result.data.version
      status = result.data.status ?? (origin === "file" ? "draft" : status)
      origin = stateText(result.data.state) ?? origin
      show(status, trashed)
      notice.replaceChildren(done)
    }
    let saved = path?.value
    const save = async () => {
      await write(
        () =>
          api.send("PATCH", target, {
            version,
            data: form!.value(),
            ...(path ? { path: path.value === "" ? null : path.value } : {}),
          }),
        "Saved",
      )
      if (path?.value === saved) return
      const again = await api.get<AdminEntry>(target)
      if (!again.ok) return
      saved = again.data.entry.path ?? ""
      if (page.value === own) page.value = again.data.page ?? ""
      own = again.data.page ?? ""
    }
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
      const result = await api.send<{ url: string }>(
        "POST",
        `${target}/preview`,
        pageSent(page.value.trim(), own, doc.baseURI),
      )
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
      ...(ctx.separate
        ? []
        : [
            el(doc, "div", { class: "cms-field" }, [
              el(doc, "label", { for: "cms-entry-page" }, ["Page that shows this entry"]),
              el(doc, "hamur-input", {}, [page]),
            ]),
          ]),
      el(doc, "div", { class: "cms-actions" }, [
        button(doc, "Save", () => void save()).element,
        button(doc, "Publish", () => void publish()).element,
        button(doc, "Unpublish", () => void unpublish()).element,
        ...(ctx.separate ? [] : [button(doc, "Share preview", () => void share()).element]),
        button(doc, "Move to trash", () => void trash()).element,
      ]),
      notice,
    )
  })
  return { element, loaded }
}
