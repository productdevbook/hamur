import type { AdminBlock, AdminCollection } from "../src/server/admin/types.ts"
import type { AdminEntry, AdminRow } from "../src/server/admin/entries.ts"
import type { MdRoot } from "hamur/markdown"
import type { CursorPage } from "hamur/server"
import { segment, type AdminApi, type Answer, type Issue } from "./api.ts"
import { differencesBetween } from "./differences.ts"
import { button, el } from "./dom.ts"
import { stateText } from "./list.ts"
import { editorField, entryForm, issuesAt, type DocumentControl, type FormContext } from "./form.ts"
import type { MediaClient } from "./media-client.ts"
import { livePreview } from "./preview.ts"
import { emptyOf, type JsonSchema } from "./schema.ts"

export interface EditorContext {
  doc: Document
  api: AdminApi
  base: string
  collection: AdminCollection
  /** The entry; none for a new one, which the first save creates. */
  id?: string
  /** The components the editor offers as blocks. */
  blocks?: readonly AdminBlock[]
  /** The admin deployment of a static site, which renders no page to share. */
  separate?: boolean
  /** Whether the server parses Markdown, so the source of a document is edited. */
  markdown?: boolean
  /** The media library, for a user who may use it. */
  media?: MediaClient | undefined
  open(path: string): void
  /** Told the path of a new entry once it is created; the page stays. */
  created?(path: string): void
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
 * One entry: its form from the collection's schema, its path and the blocks of its body, and save, publish, unpublish and trash, each
 * with the version it was opened at; "Live preview" opens the page that shows the entry beside the form, and "Share preview" makes a link
 * to it, which shows the entry as it is saved.
 * A new entry holds the defaults of the schema, and its first save creates it. `leave` is for when another page takes its place, and
 * `isDirty` whether something here is not saved then.
 */
export function editorPage(ctx: EditorContext): {
  element: HTMLElement
  loaded: Promise<void>
  leave(): void
  isDirty(): boolean
} {
  const { doc, api, collection } = ctx
  const list = `c/${segment(collection.name)}`
  let id = ctx.id
  const target = () => `${list}/${segment(id!)}`
  const heading = el(doc, "h1", {}, [id ?? "New entry"])
  const element = el(doc, "section", { class: "cms-page" }, [heading])
  const notice = el(doc, "p", { class: "cms-notice", role: "status" })
  const state = el(doc, "p", { class: "cms-state" })
  const show = (text: string) => void (state.textContent = text)
  let leavePreview: (() => void) | undefined
  const leave = () => leavePreview?.()
  let hasUnsaved: (() => boolean) | undefined
  const isDirty = () => hasUnsaved?.() ?? false

  const mount = (opened: AdminEntry | undefined) => {
    const schema = collection.schema as JsonSchema
    let status: string = opened?.status ?? "draft"
    let version = opened?.version ?? 0
    let origin = stateText(opened?.state)
    const showState = () => {
      show(
        id === undefined
          ? "Not saved yet"
          : `${opened?.trashed ? "In the trash · " : ""}${status} · version ${version}${origin === undefined ? "" : ` · ${origin}`}`,
      )
      history.hidden = id === undefined
      fileEdit.hidden = !origin?.startsWith("file, edited")
      difference.replaceChildren()
    }
    const difference = el(doc, "div")
    const fileEdit = el(doc, "span", {}, [
      button(doc, "Show the difference with the file", async () =>
        difference.replaceChildren(
          await differencesBetween(doc, api, { collection: collection.name, id: id! }, "file"),
        ),
      ).element,
      " ",
      button(doc, "Drop the edit", () => void drop()).element,
    ])
    const history = el(doc, "div", { class: "cms-actions" }, [
      button(doc, "Revisions", () => ctx.open(`/${target()}/revisions`)).element,
      fileEdit,
    ])
    const refuse = (issues: readonly Issue[]) => {
      body?.refuse(issuesAt(issues, "body"))
      form.refuse(body ? issues.filter(({ path }) => path[0] !== "body") : issues)
    }
    const failed = (answer: Answer<unknown> & { ok: false }, act: string) => {
      if (answer.issues || act === "save") refuse(answer.issues ?? [])
      notice.replaceChildren(
        answer.message === "Forbidden" ? `You are not allowed to ${act} this entry` : answer.message,
      )
      if (answer.status === 409 && act !== "preview" && id !== undefined)
        notice.append(" ", button(doc, "Reload", () => ctx.open(`/${target()}`)).element)
    }
    showState()
    const sources: NonNullable<FormContext["sources"]> = new Set()
    const isRead = () => [...sources].every((source) => source.isRead())
    const readSources = () => Promise.all([...sources].map((source) => source.read()))
    const forms: FormContext = {
      doc,
      references: referencesOf(api),
      blocks: ctx.blocks ?? [],
      media: ctx.media,
      sources,
      readMarkdown: ctx.markdown
        ? (markdown) =>
            api.send<{ body: MdRoot }>("POST", "markdown", {
              collection: collection.name,
              ...(id === undefined ? {} : { id }),
              markdown,
            })
        : undefined,
    }
    const isRecord = (value: unknown) => typeof value === "object" && value !== null && !Array.isArray(value)
    const empty = emptyOf(schema)
    const form = entryForm(
      forms,
      schema,
      opened ? opened.entry.data : isRecord(empty) ? (empty as Record<string, unknown>) : {},
    )
    let path: HTMLInputElement | undefined
    let body: DocumentControl | undefined
    const fields: Node[] = []
    if (collection.type === "page") {
      path = el(doc, "input", {
        id: "cms-entry-path",
        type: "text",
        value: opened?.entry.path ?? "",
      }) as HTMLInputElement
      fields.push(
        el(doc, "div", { class: "cms-field" }, [
          el(doc, "label", { for: "cms-entry-path" }, ["Path"]),
          el(doc, "hamur-input", {}, [path]),
        ]),
      )
      body = editorField(forms, "Body", {}, opened?.entry.body ?? undefined)
    }
    const bodyText = () => JSON.stringify(body?.value() ?? null)
    let savedBody = bodyText()
    const at = el(doc, "input", { id: "cms-entry-at", type: "datetime-local" }) as HTMLInputElement
    let own = opened?.page ?? ""
    const page = el(doc, "input", { id: "cms-entry-page", type: "text", value: own }) as HTMLInputElement

    let isBusy = false
    let isSaveAsked = false
    let stored: string | undefined
    const written = () => JSON.stringify([form.value(), bodyText(), path?.value])
    let clean = written()
    let isGone = false
    hasUnsaved = () =>
      !isGone && (isBusy || element.querySelector("[data-cms-refused]") !== null || !isRead() || written() !== clean)
    const preview = ctx.separate
      ? undefined
      : livePreview({
          doc,
          api,
          host: element,
          schema,
          form,
          body,
          entry: () => ({ collection: collection.name, id: id! }),
          page: () => pageSent(page.value.trim(), own, doc.baseURI),
          isBusy: () => isBusy,
          failed: (answer) => failed(answer, "preview"),
        })
    leavePreview = preview?.leave
    /** Runs one write at a time, since each needs the version the one before it answers; a save asked for meanwhile follows when there is more to store. */
    const once = (run: () => Promise<void>) => async () => {
      if (isBusy) {
        isSaveAsked ||= run === save
        return
      }
      isBusy = true
      try {
        await run()
        while (isSaveAsked) {
          isSaveAsked = false
          if (!isRead()) await readSources()
          if (written() !== stored) await save()
        }
      } finally {
        isBusy = false
        isSaveAsked = false
        preview?.sync()
      }
    }
    const write = async (
      run: () => Promise<Answer<{ version: number; status?: string; state?: AdminEntry["state"] }>>,
      done: string,
      act: string,
    ): Promise<boolean> => {
      const result = await run()
      if (!result.ok) {
        failed(result, act)
        return false
      }
      version = result.data.version
      status = result.data.status ?? (origin === "file" ? "draft" : status)
      origin = stateText(result.data.state) ?? origin
      showState()
      if (act === "save") refuse([])
      notice.replaceChildren(done)
      return true
    }
    let saved = path?.value
    const readPage = async () => {
      const again = await api.get<AdminEntry>(target())
      if (!again.ok) return
      saved = again.data.entry.path ?? ""
      if (page.value === own) page.value = again.data.page ?? ""
      own = again.data.page ?? ""
    }
    const create = async () => {
      const sent = written()
      const sentBody = bodyText()
      const fields = preview?.fields()
      const answer = await api.send<{ id: string; version: number }>("POST", list, {
        data: form.value(),
        ...(sentBody === "null" ? {} : { body: JSON.parse(sentBody) }),
        ...(path && path.value !== "" ? { path: path.value } : {}),
      })
      if (!answer.ok) return failed(answer, "save")
      id = answer.data.id
      version = answer.data.version
      stored = clean = sent
      savedBody = sentBody
      if (fields) preview?.saved(fields)
      heading.textContent = id
      for (const native of later) native.disabled = false
      showState()
      refuse([])
      notice.replaceChildren("Saved")
      ctx.created?.(`/${target()}`)
      await readPage()
    }
    const save = async () => {
      // The save takes the form as it is now, unless a source has text that is not read.
      if (!isRead()) await readSources()
      const refused = element.querySelector<HTMLElement>("[data-cms-refused]")
      if (refused) {
        notice.replaceChildren(`Not saved. ${refused.dataset.cmsRefused}`)
        return refused.focus()
      }
      if (id === undefined) return create()
      const sent = written()
      const sentBody = bodyText()
      const fields = preview?.fields()
      const sentPath = path?.value
      const isSaved = await write(
        () =>
          api.send("PATCH", target(), {
            version,
            data: form.value(),
            ...(sentPath === undefined ? {} : { path: sentPath === "" ? null : sentPath }),
            ...(sentBody === savedBody ? {} : { body: JSON.parse(sentBody) }),
          }),
        "Saved",
        "save",
      )
      if (isSaved) {
        stored = clean = sent
        savedBody = sentBody
      }
      const isMoved = sentPath !== saved
      if (isMoved) await readPage()
      if (isSaved && fields) preview?.saved(fields, isMoved)
    }
    const publish = async () => {
      await write(
        () =>
          api.send("POST", `${target()}/publish`, {
            version,
            ...(at.value ? { at: new Date(at.value).toISOString() } : {}),
          }),
        at.value ? "Scheduled" : "Published",
        at.value ? "schedule" : "publish",
      )
    }
    const unpublish = async () => {
      await write(() => api.send("POST", `${target()}/unpublish`, { version }), "Unpublished", "unpublish")
    }
    const trash = async () => {
      const result = await api.send<{ version: number }>("DELETE", target(), { version })
      if (!result.ok) return failed(result, "trash")
      isSaveAsked = false
      isGone = true
      ctx.open(`/${list}`)
    }
    const drop = once(async () => {
      if (
        !doc.defaultView!.confirm("Drop the edit? The entry reads its file again, and what is not saved here is lost.")
      )
        return
      const result = await api.send("DELETE", `${target()}/edit`, { version })
      if (!result.ok) return failed(result, "drop the edit of")
      isSaveAsked = false
      ctx.open(`/${target()}`)
    })
    const share = async () => {
      const result = await api.send<{ url: string }>(
        "POST",
        `${target()}/preview`,
        pageSent(page.value.trim(), own, doc.baseURI),
      )
      if (!result.ok) return failed(result, "share")
      const { href } = new URL(result.data.url, doc.baseURI)
      notice.replaceChildren("Preview link, open to anyone who has it for 24 hours: ", el(doc, "a", { href }, [href]))
    }
    const actions = [
      button(doc, "Publish", once(publish)),
      button(doc, "Unpublish", once(unpublish)),
      ...(preview
        ? [button(doc, "Live preview", () => void preview.open()), button(doc, "Share preview", () => void share())]
        : []),
      button(doc, "Move to trash", once(trash)),
    ]
    const later = actions.map(({ native }) => native)
    for (const native of later) native.disabled = id === undefined
    element.append(
      state,
      history,
      difference,
      ...fields,
      form.element,
      ...(body ? [body.element] : []),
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
        button(doc, "Save", once(save)).element,
        ...actions.map((action) => action.element),
      ]),
      notice,
    )
  }

  if (id === undefined) {
    mount(undefined)
    return { element, loaded: Promise.resolve(), leave, isDirty }
  }
  const loaded = api.get<AdminEntry>(target()).then((answer) => {
    if (answer.ok) mount(answer.data)
    else element.append(el(doc, "p", { class: "cms-notice", role: "status" }, [answer.message]))
  })
  return { element, loaded, leave, isDirty }
}
