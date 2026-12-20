import { sameField } from "../src/same-field.ts"
import type { AdminBlock, AdminCollection } from "../src/server/admin/types.ts"
import type { AdminEntry, AdminRow } from "../src/server/admin/entries.ts"
import type { MdRoot } from "hamur/markdown"
import type { CursorPage } from "hamur/server"
import { segment, type AdminApi, type Answer, type Fetcher, type Issue } from "./api.ts"
import { differencesBetween } from "./differences.ts"
import { momentField, shownZone } from "./dates.ts"
import { button, el } from "./dom.ts"
import { stateText } from "./list.ts"
import type { Extensions } from "./extensions.ts"
import { editorField, entryForm, issuesAt, REFERENCES_MAX, type DocumentControl, type FormContext } from "./form.ts"
import { ownBody } from "./edited.ts"
import { entryHolds, type BodyShare, type EntryHolds } from "./holds.ts"
import type { MediaClient } from "./media-client.ts"
import { sourceOf } from "./merge.ts"
import { livePreview } from "./preview.ts"
import { emptyOf, type JsonSchema } from "./schema.ts"
import { Together, type TypingChanges, type TypingMessage } from "./together.ts"
import { translationsList } from "./translations.ts"
import type { TypingDocument } from "../src/server/typing.ts"
import { TYPING_FORM, TYPING_TABS } from "../src/typing-format.ts"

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
  /** The extensions of the site, whose field types the form renders. */
  extensions?: Extensions | undefined
  /** Reads who else has the entry open and carries what several type in its body; without it the editor shows nobody. */
  fetcher?: Fetcher
  /** The site's time zone, in which its dates are shown and picked; UTC without one. */
  timeZone?: string | undefined
  open(path: string): void
  /** Told the path of a new entry once it is created; the page stays. */
  created?(path: string): void
}

/** The entries a reference field offers: the pages of the collection it names, until there are more than `REFERENCES_MAX`. Fields that ask at once share one read. */
export function referencesOf(api: AdminApi): FormContext["references"] {
  const read = async (collection: string) => {
    const entries: Array<{ id: string; title: string }> = []
    let cursor: string | null = null
    do {
      const query: URLSearchParams | undefined = cursor === null ? undefined : new URLSearchParams({ cursor })
      const answer: Answer<CursorPage<AdminRow>> = await api.get(`c/${segment(collection)}`, query)
      if (!answer.ok) throw new Error(answer.message)
      entries.push(...answer.data.items.map(({ id, title }) => ({ id, title })))
      cursor = answer.data.nextCursor
    } while (cursor && entries.length <= REFERENCES_MAX)
    return entries
  }
  const reads = new Map<string, ReturnType<typeof read>>()
  return (collection) => {
    const asked = reads.get(collection) ?? read(collection).finally(() => reads.delete(collection))
    reads.set(collection, asked)
    return asked
  }
}

/** The `path` of "Share preview": none for the entry's `own` page and an empty field, the path and query of a URL of this site, any other text as it is. */
function pageSent(value: string, own: string, here: string): { path?: string } {
  if (value === own || value === "") return {}
  const url = /^https?:\/\//i.test(value) && URL.canParse(value) ? new URL(value) : undefined
  return { path: url && url.origin === new URL(here).origin ? `${url.pathname}${url.search}` : value }
}

/** What a write answers of the entry it wrote. */
type Written = { version: number; status?: string; state?: AdminEntry["state"] }

/** Whether a save was refused for a field another member edits. */
const isOfHold = ({ message }: { message: string }) => message.includes(" is being edited by ")

const NOT_CONNECTED = "Not connected. What you type is joined with the others' text when the connection is back."
const NOT_READ = "The body was started anew and could not be read. It is tried again; what you type meanwhile is kept."
/** The first wait before the body is read again; each next one is twice as long, up to 30 s. */
const READ_RETRY = 1000
/** Whether asking again may get another answer. */
const isPassing = ({ status }: { status: number }) => status < 400 || status >= 500 || status === 408 || status === 429
const CROWDED = `${TYPING_TABS} others type in this body. What you type is joined with theirs when you save.`

/** A name for a tab, which no other one has. */
const tabName = () =>
  [...crypto.getRandomValues(new Uint8Array(12))].map((byte) => byte.toString(16).padStart(2, "0")).join("")

const reviewText = ({ state, by, note }: NonNullable<AdminEntry["review"]>) => {
  const who = by && (by.name ?? by.id)
  return state === "requested"
    ? `Waits for review${who ? `, asked by ${who}` : ""}`
    : `Sent back${who ? ` by ${who}` : ""}${note === undefined ? "" : `: ${note}`}`
}

/**
 * One entry: its form from the collection's schema, its path and the blocks of its body, and save, publish, unpublish, trash, a review and
 * new dates, each with the version it was opened at; "Live preview" opens the page that shows the entry beside the form, and "Share preview" makes a link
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
  let leaveBody: (() => void) | undefined
  let holds: EntryHolds | undefined
  let isLeft = false
  const leave = () => {
    isLeft = true
    leavePreview?.()
    leaveBody?.()
    holds?.leave()
  }
  let hasUnsaved: (() => boolean) | undefined
  const isDirty = () => hasUnsaved?.() ?? false

  const tab = tabName()
  /** The shared document of the body, or what others stored of it since; none where the server gives none, as to one who may only read. */
  const askDocument = (known?: { doc: string; after: number }) =>
    api.send<TypingDocument>("POST", `${target()}/document`, { tab, ...known })
  const documentIn = (answer: Answer<TypingDocument>) =>
    answer.ok && answer.data?.form === TYPING_FORM ? answer.data : undefined
  const readDocument = async (known?: { doc: string; after: number }): Promise<TypingDocument | undefined> =>
    documentIn(await askDocument(known))

  const mount = (opened: AdminEntry | undefined, typing?: TypingDocument) => {
    const schema = collection.schema as JsonSchema
    let status: string = opened?.status ?? "draft"
    let version = opened?.version ?? 0
    let origin = stateText(opened?.state)
    let review = opened?.review
    let may = opened?.may
    let translations = opened?.translations
    const inLocales = translationsList({
      doc,
      href: (other) => `${ctx.base}/${list}/${segment(other)}`,
      open: (other) => ctx.open(`/${list}/${segment(other)}`),
      translate: (locale) => void once(() => translate(locale))(),
      restore: (other, from) => void once(() => restoreTranslation(other, from))(),
    })
    const hasDates = () => (status === "scheduled" || status === "published") && origin !== "file"
    const publishes = button(doc, "Publish", () => void once(publish)())
    const moves = button(doc, "Save dates", () => void once(saveDates)())
    const asks = button(doc, "Ask for review", () => void once(askReview)())
    const reviewed = el(doc, "p", { class: "cms-review" })
    const note = el(doc, "textarea", { id: "cms-entry-note", rows: "3", maxlength: "2000" }) as HTMLTextAreaElement
    const answers = el(doc, "div", { class: "cms-field" }, [
      el(doc, "label", { for: "cms-entry-note" }, ["What to change"]),
      note,
      button(doc, "Send back", () => void once(sendBack)()).element,
    ])
    /** What the status, the review and the policies leave to do; the server refuses the rest as well. */
    const showReview = () => {
      const isDraft = status === "draft" && id !== undefined
      const isAsked = isDraft && review?.state === "requested"
      reviewed.textContent = isDraft && review ? reviewText(review) : ""
      publishes.element.hidden = hasDates() || (may?.publish === false && !may.schedule)
      moves.element.hidden = !hasDates() || may?.schedule === false
      asks.element.hidden = !isDraft || isAsked || may?.publish !== false
      answers.hidden = !isAsked || may?.publish === false
      at.disable(status === "published")
    }
    const zone = shownZone(ctx.timeZone)
    const at = momentField(doc, "cms-entry-at", "Publish at", zone)
    const until = momentField(doc, "cms-entry-until", "Unpublish at", zone)
    const storedDate = (value: string | null | undefined) => (value && hasDates() ? new Date(value) : null)
    at.set(storedDate(opened?.publishedAt))
    until.set(storedDate(opened?.unpublishAt))
    const showState = () => {
      show(
        id === undefined
          ? "Not saved yet"
          : `${opened?.trashed ? "In the trash · " : ""}${status} · version ${version}${origin === undefined ? "" : ` · ${origin}`}`,
      )
      history.hidden = id === undefined
      fileEdit.hidden = !origin?.startsWith("file, edited")
      difference.replaceChildren()
      inLocales.show(translations, { id, status })
      showReview()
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
      // A field another member holds is free again soon; a reload would lose what is typed here for nothing.
      if (answer.status === 409 && act !== "preview" && id !== undefined && !isOfHold(answer))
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
      extensions: ctx.extensions,
      timeZone: ctx.timeZone,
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
    }
    /** The body as several type in it; without it a save sends the whole body. */
    let together = typing && sharedBody(typing)
    if (path) {
      body = editorField(forms, "Body", {}, opened?.entry.body ?? undefined, together)
      // A body the editor shows as JSON is edited as one value.
      if (!body.texts) together = undefined
    }
    const bodyHint = el(doc, "p", { class: "cms-hint", role: "status" })
    const hint = (text: string) => {
      if (bodyHint.textContent !== text) bodyHint.textContent = text
    }
    function sharedBody(typing: TypingDocument): Together {
      const own: Together = new Together(
        {
          load: readDocument,
          send: async (message: TypingMessage, isLast: boolean) => {
            const response = await ctx.fetcher!(`${ctx.base}/api/${target()}/typing`, {
              method: "POST",
              credentials: "same-origin",
              headers: { accept: "application/json", "content-type": "application/json" },
              body: JSON.stringify({ tab, message }),
              keepalive: isLast,
            })
            return response.ok
          },
          changed: (isNew) => {
            if (own !== together) return
            body!.texts!.changed(isNew)
            preview?.sync()
          },
          moved: () => {
            if (own === together) body!.texts!.moved()
          },
          ended: () => {
            if (own === together) void startAgain(own)
          },
        },
        typing,
      )
      return own
    }
    const bodyText = () => (together ? "" : JSON.stringify(body?.value() ?? null))
    const isBodyEdited = () => (together ? together.unsaved().changes.length > 0 : bodyText() !== savedBody)
    let savedBody = bodyText()
    let savedData = form.value() as Record<string, unknown>
    let savedPath = path?.value
    /** The content of the version the form was opened with or stored last. */
    let known = opened?.entry
    const controlOf = (field: string) =>
      ([...form.element.children] as HTMLElement[]).find((control) => control.dataset.cmsField === field)
    /** Whether `field` has something that is not stored, a Markdown source that is not read or is refused included. */
    const isEdited = (field: string) => {
      if (path && field === "path") return path.value !== savedPath
      const isBody = body !== undefined && field === "body"
      const control = isBody ? body!.element : controlOf(field)
      if (!isRead() && control?.querySelector(".cms-source")) return true
      if (isBody) return isBodyEdited()
      return JSON.stringify((form.value() as Record<string, unknown>)[field]) !== JSON.stringify(savedData[field])
    }
    const startHolds = () => {
      if (!ctx.fetcher || id === undefined || isLeft || opened?.trashed) return
      const held = new Map<string, HTMLElement>()
      if (path) held.set("path", fields[0] as HTMLElement)
      for (const field of [...form.element.children] as HTMLElement[])
        if (field.dataset.cmsField !== undefined) held.set(field.dataset.cmsField, field)
      const url = `${ctx.base}/api/${target()}/presence`
      const share: BodyShare = {
        tab,
        open: (first, isGap) => {
          hint(together && !first.shares ? CROWDED : "")
          together?.open(first, isGap)
          if (together) body!.texts!.moved()
        },
        receive: (data) => together?.receive(data),
        away: () => {
          together?.leave(true)
          together?.lost()
          if (together) body!.texts!.moved()
        },
        lost: (isOver) => {
          if (!together) return
          together.lost()
          body!.texts!.moved()
          hint(isOver ? "" : NOT_CONNECTED)
        },
        isNeeded: () => together !== undefined && together.unsaved().changes.length > 0,
      }
      holds = entryHolds({
        doc,
        fetcher: ctx.fetcher,
        host: element,
        fields: held,
        isEdited,
        url,
        share: together && share,
      })
      state.after(holds.element)
    }
    let own = opened?.page ?? ""
    const page = el(doc, "input", { id: "cms-entry-page", type: "text", value: own }) as HTMLInputElement

    let isBusy = false
    let isSaveAsked = false
    let stored: string | undefined
    const written = () => JSON.stringify([form.value(), path?.value])
    let clean = written()
    let isGone = false
    const hasNote = () => !answers.hidden && note.value.trim() !== ""
    const isFormEdited = () => element.querySelector("[data-cms-refused]") !== null || !isRead() || written() !== clean
    const hasOwnEdits = () => isFormEdited() || at.isChanged() || until.isChanged() || hasNote()
    const hasEdits = () => hasOwnEdits() || isBodyEdited()
    /** Whether something typed in this tab is not stored, its dates aside; what others type in the body is theirs to save. */
    const hasUnsent = () => isFormEdited() || (together ? together.isTyped : isBodyEdited()) || hasNote()
    // What another tab has too is not lost with this one.
    hasUnsaved = () => !isGone && (isBusy || hasOwnEdits() || (together ? together.isUnsaved : isBodyEdited()))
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
          placed: (field) => holds?.edit(field),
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
          if (written() !== stored || isBodyEdited()) await save()
        }
      } finally {
        isBusy = false
        isSaveAsked = false
        preview?.sync()
      }
    }
    const write = async (run: () => Promise<Answer<Written>>, done: string, act: string): Promise<boolean> => {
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
    /** A write that sends the dates or the note, which cannot change until it is answered, as the answer sets them. */
    const held = async (answer: Promise<boolean>) => {
      const controls = [at.element, until.element, note]
      for (const control of controls) control.setAttribute("inert", "")
      try {
        return await answer
      } finally {
        for (const control of controls) control.removeAttribute("inert")
      }
    }
    let saved = path?.value
    const readPage = async () => {
      const again = await api.get<AdminEntry>(target())
      if (!again.ok) return
      saved = again.data.entry.path ?? ""
      if (known && again.data.version === version) known = { ...known, path: again.data.entry.path }
      review = again.data.review
      may = again.data.may
      translations = again.data.translations
      inLocales.show(translations, { id, status })
      showReview()
      if (page.value === own) page.value = again.data.page ?? ""
      own = again.data.page ?? ""
    }
    /** What was sent is stored, so a field is edited once it differs from it. */
    const keep = (sent: { data: Record<string, unknown>; path: string | undefined; body: string; all: string }) => {
      stored = clean = sent.all
      savedData = sent.data
      savedBody = sent.body
      savedPath = sent.path
      known = {
        ...known!,
        data: sent.data,
        path: sent.path || null,
        body: together ? known!.body : (JSON.parse(sent.body) as unknown),
      }
    }
    const sending = () => {
      // A refusal names the blocks as they are sent.
      if (together) body!.value()
      return {
        data: form.value() as Record<string, unknown>,
        path: path?.value,
        body: bodyText(),
        all: written(),
      }
    }
    /** Goes on with the document of the body as it is on the server; with `isKept` what is typed here goes into it. */
    const shareWith = (typing: TypingDocument, stored: unknown, isKept: boolean) => {
      const next = sharedBody(typing)
      together = next
      body!.texts!.attach(next, (stored ?? undefined) as MdRoot | undefined, isKept)
      savedBody = bodyText()
    }
    /** After the entry is created others may open it, and type in its body too. */
    const joinBody = async () => {
      if (!ctx.fetcher || !body?.texts || isLeft) return
      const typing = await readDocument()
      if (typing && !isLeft) shareWith(typing, known?.body, isBodyEdited())
    }
    /** The entry has another body now, as after an edit was dropped: shows it, and beside it what was typed here and is in neither. */
    const startAgain = async (ended: Together, wait = READ_RETRY): Promise<void> => {
      const [again, answer] = await Promise.all([api.get<AdminEntry>(target()), askDocument()])
      if (together !== ended || isLeft) return
      const missed = [again, answer].find((one) => !one.ok && isPassing(one))
      if (missed || !again.ok) {
        hint(missed ? NOT_READ : (again as { message: string }).message)
        if (missed)
          setTimeout(() => {
            if (!isLeft) void startAgain(ended, Math.min(wait * 2, 30_000))
          }, wait)
        return
      }
      hint("")
      const typing = documentIn(answer)
      body!.value()
      const { typed } = ended
      if (typing) shareWith(typing, again.data.entry.body, false)
      else {
        const stored = (again.data.entry.body ?? undefined) as MdRoot | undefined
        together = undefined
        body!.texts!.attach(ownBody(stored), stored, false)
        savedBody = bodyText()
      }
      if (known) known = { ...known, body: again.data.entry.body }
      await takeOthers()
      preview?.sync()
      if (!typed.length) return
      const lost = el(doc, "textarea", {
        "aria-label": "What you typed",
        rows: "6",
        readonly: "",
      }) as HTMLTextAreaElement
      const root: MdRoot = ["root", {}, ...typed]
      try {
        lost.value = sourceOf(root)
      } catch {
        lost.value = JSON.stringify(root, null, 2)
      }
      body!.element.before(
        el(doc, "div", { class: "cms-field" }, [
          el(doc, "p", { class: "cms-error", role: "alert" }, [
            "What you typed is not in this body. Copy what you still need.",
          ]),
          lost,
        ]),
      )
    }
    const closing = (event: PageTransitionEvent) => together?.leave(event.persisted)
    doc.defaultView!.addEventListener("pagehide", closing)
    leaveBody = () => {
      doc.defaultView!.removeEventListener("pagehide", closing)
      together?.leave()
    }
    const create = async () => {
      const sent = sending()
      const fields = preview?.fields()
      const answer = await api.send<{ id: string; version: number }>("POST", list, {
        data: sent.data,
        ...(sent.body === "null" ? {} : { body: JSON.parse(sent.body) }),
        ...(sent.path ? { path: sent.path } : {}),
      })
      if (!answer.ok) return failed(answer, "save")
      id = answer.data.id
      version = answer.data.version
      keep(sent)
      if (fields) preview?.saved(fields)
      heading.textContent = id
      for (const native of later) native.disabled = false
      showState()
      refuse([])
      notice.replaceChildren("Saved")
      ctx.created?.(`/${target()}`)
      await joinBody()
      startHolds()
      await readPage()
    }
    /** Whether a save got no answer, so the version that refuses the next one may be its own. */
    let isUnanswered = false
    /**
     * After a save was refused for its version: the fields others stored meanwhile go into the form, and the next save is of the version they
     * made. Nothing changes and the answer is false when one of them is edited here too, and
     * while a note is typed, which the answer to a review somebody else gave would hide.
     */
    const takeOthers = async (): Promise<boolean> => {
      const again = await api.get<AdminEntry>(target())
      if (!again.ok || again.data.trashed || again.data.version === version || !known) return false
      if (isUnanswered || hasNote()) return false
      const { entry: now } = again.data
      const before = known
      const isOpen = (field: string) => isEdited(field) || preview?.placed() === field
      const changed = [...new Set([...Object.keys(before.data), ...Object.keys(now.data)])].filter(
        (field) => !sameField(before.data[field], now.data[field]),
      )
      const isMoved = path !== undefined && (before.path ?? "") !== (now.path ?? "")
      const hasBody = !together && body !== undefined && !sameField(before.body, now.body)
      if (changed.some(isOpen) || (isMoved && isEdited("path")) || (hasBody && (!body!.texts || isOpen("body"))))
        return false
      const wasClean = written() === clean
      for (const field of changed) {
        const control = form.put(field, now.data[field])
        if (control) holds?.redrawn(field, control)
      }
      const shown = form.value() as Record<string, unknown>
      savedData = { ...savedData, ...Object.fromEntries(changed.map((field) => [field, shown[field]])) }
      if (hasBody) {
        body!.texts!.replace((now.body ?? undefined) as MdRoot | undefined)
        savedBody = bodyText()
      }
      if (isMoved) saved = savedPath = path!.value = now.path ?? ""
      clean = wasClean ? written() : JSON.stringify([savedData, savedPath])
      known = now
      ;({ version, status, review, may, translations } = again.data)
      origin = stateText(again.data.state)
      if (!at.isChanged()) at.set(storedDate(again.data.publishedAt))
      if (!until.isChanged()) until.set(storedDate(again.data.unpublishAt))
      showState()
      return true
    }
    const save = async (isAgain = false): Promise<void> => {
      // The save takes the form as it is now, unless a source has text that is not read.
      if (!isRead()) await readSources()
      const refused = element.querySelector<HTMLElement>("[data-cms-refused]")
      if (refused) {
        notice.replaceChildren(`Not saved. ${refused.dataset.cmsRefused}`)
        return refused.focus()
      }
      if (id === undefined) return create()
      if (together?.refusal) return notice.replaceChildren(`Not saved. ${together.refusal}`)
      let sent = sending()
      let fields = preview?.fields()
      const send = async (at: number, typed: { typing?: TypingChanges; body?: unknown }) => {
        sent = sending()
        fields = preview?.fields()
        return api.send<Written>("PATCH", target(), {
          version: at,
          data: sent.data,
          ...(sent.path === undefined ? {} : { path: sent.path === "" ? null : sent.path }),
          ...typed,
        })
      }
      let last: Answer<Written> | undefined
      const answer: Answer<Written> = together
        ? await together.save(
            version,
            async (at, typing) => (last = await send(at, typing.changes.length ? { typing } : {})),
            async () => (last && !last.ok && !isOfHold(last) && (await takeOthers()) ? version : undefined),
          )
        : await send(version, sent.body === savedBody ? {} : { body: JSON.parse(sent.body) })
      if (!together && !answer.ok && answer.status === 409 && !isAgain && !isOfHold(answer) && (await takeOthers()))
        return save(true)
      if (answer.ok) isUnanswered = false
      else if (answer.status < 400 || answer.status >= 500) isUnanswered = true
      const isSaved = await write(async () => answer, "Saved", "save")
      if (isSaved) {
        keep(sent)
        holds?.saved()
      }
      const isMoved = sent.path !== saved
      if (isMoved || (isSaved && translations)) await readPage()
      if (isSaved && fields) preview?.saved(fields, isMoved)
    }
    /** The dates picked; `undefined` when one is no time, which its field says. */
    const datesPicked = () => {
      const picked = { at: at.read(), until: until.read() }
      const wrong = picked.at === undefined ? at : picked.until === undefined ? until : undefined
      if (!wrong) return picked as { at: Date | null; until: Date | null }
      notice.replaceChildren("Not sent. A date cannot be read")
      wrong.native.focus()
      return undefined
    }
    const publish = async () => {
      if (hasUnsent()) return refuseEdits("what is saved is published")
      const picked = datesPicked()
      if (!picked) return
      const isLater = picked.at !== null && picked.at.getTime() > Date.now()
      const send = () =>
        api.send<{ version: number }>("POST", `${target()}/publish`, {
          version,
          ...(picked.at ? { at: picked.at.toISOString() } : {}),
          ...(picked.until ? { until: picked.until.toISOString() } : {}),
        })
      const isPublished = await held(write(send, isLater ? "Scheduled" : "Published", isLater ? "schedule" : "publish"))
      if (!isPublished) return
      review = null
      at.set(picked.at ?? new Date())
      until.set(picked.until)
      showReview()
    }
    const unpublish = async () => {
      const send = () => api.send<{ version: number }>("POST", `${target()}/unpublish`, { version })
      if (!(await held(write(send, "Unpublished", "unpublish")))) return
      at.set(null)
      until.set(null)
    }
    const saveDates = async () => {
      if (status === "scheduled" && hasUnsent()) return refuseEdits("what is saved is published")
      const picked = datesPicked()
      if (!picked) return
      const moved = {
        ...(status === "scheduled" && at.isChanged() && picked.at ? { at: picked.at.toISOString() } : {}),
        ...(until.isChanged() ? { until: picked.until?.toISOString() ?? null } : {}),
      }
      if (status === "scheduled" && !picked.at)
        return notice.replaceChildren("A scheduled entry needs a publish time; Unpublish makes it a draft")
      if (!Object.keys(moved).length) return notice.replaceChildren("No date has changed")
      const send = () => api.send<{ version: number }>("POST", `${target()}/schedule`, { version, ...moved })
      const isMoved = await held(write(send, "Dates saved", "schedule"))
      if (!isMoved) return
      at.set(picked.at)
      until.set(picked.until)
    }
    const askReview = async () => {
      if (hasUnsent()) return refuseEdits("what is saved is reviewed")
      const ask = () => api.send<{ version: number }>("POST", `${target()}/review`, { version, review: "requested" })
      if (!(await write(ask, "Asked for review", "ask for a review of"))) return
      review = { state: "requested", by: null, at: null }
      showReview()
      await readPage()
    }
    const sendBack = async () => {
      const text = note.value.trim()
      if (text === "") {
        notice.replaceChildren("Write what to change first")
        return note.focus()
      }
      const send = () =>
        api.send<{ version: number }>("POST", `${target()}/review`, { version, review: "changes", note: text })
      if (!(await held(write(send, "Sent back", "review")))) return
      review = { state: "changes", by: null, at: null, note: text }
      showReview()
      note.value = ""
      await readPage()
    }
    const refuseEdits = (why: string) =>
      notice.replaceChildren(hasNote() ? "Send back or clear what to change first" : `Save the entry first; ${why}`)
    /** Opens an entry a request made or restored; what was typed here meanwhile is kept until the leave is confirmed. */
    const openOther = (other: string) => {
      if (!hasEdits()) {
        isSaveAsked = false
        isGone = true
      }
      ctx.open(`/${list}/${segment(other)}`)
    }
    const restoreTranslation = async (other: string, from: number) => {
      if (hasEdits()) return refuseEdits("the restore opens the translation")
      const answer = await api.send("POST", `${list}/${segment(other)}/restore`, { version: from })
      if (!answer.ok) return failed(answer, "restore")
      openOther(other)
    }
    const translate = async (locale: string) => {
      if (hasEdits()) return refuseEdits("a translation starts from what is saved")
      const source = await api.get<AdminEntry>(target())
      if (!source.ok) return failed(source, "translate")
      const { data, body: text, path: storedPath } = source.data.entry
      const { additionalProperties } = schema
      const properties = (schema.properties ?? {}) as object
      const patterns = Object.keys((schema.patternProperties ?? {}) as object).map(
        (pattern) => new RegExp(pattern, "u"),
      )
      const isNamed = (field: string) =>
        Object.hasOwn(properties, field) || patterns.some((pattern) => pattern.test(field))
      const answer = await api.send<{ id: string }>("POST", list, {
        locale,
        translationOf: id,
        data:
          additionalProperties === false
            ? Object.fromEntries(Object.entries(data).filter(([field]) => isNamed(field)))
            : data,
        ...(text === null ? {} : { body: text }),
        ...(storedPath === null ? {} : { path: storedPath }),
      })
      if (!answer.ok) return failed(answer, "translate")
      openOther(answer.data.id)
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
      isGone = true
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
      publishes,
      moves,
      asks,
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
      reviewed,
      history,
      difference,
      inLocales.element,
      ...fields,
      form.element,
      ...(body ? [body.element, bodyHint] : []),
      at.element,
      until.element,
      answers,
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
    startHolds()
  }

  if (id === undefined) {
    mount(undefined)
    return { element, loaded: Promise.resolve(), leave, isDirty }
  }
  const document = ctx.fetcher && collection.type === "page" ? readDocument() : undefined
  const loaded = Promise.all([api.get<AdminEntry>(target()), document]).then(([answer, typing]) => {
    if (isLeft) return
    if (answer.ok) mount(answer.data, answer.data.trashed ? undefined : typing)
    else element.append(el(doc, "p", { class: "cms-notice", role: "status" }, [answer.message]))
  })
  return { element, loaded, leave, isDirty }
}
