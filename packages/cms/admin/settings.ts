import { isForm } from "../src/form.ts"
import { collectionLabel } from "../src/label.ts"
import type { AdminCollection } from "../src/server/admin/types.ts"
import type { AdminSettings } from "../src/server/admin/settings.ts"
import type { ShownWebhook } from "../src/server/webhooks.ts"
import type { AdminApi } from "./api.ts"
import { DEFAULT_TIME_ZONE } from "../src/time-zone.ts"
import { button, el } from "./dom.ts"
import { domainsSection } from "./domains.ts"
import { exportsSection } from "./exports.ts"
import { fieldControl, refusalLine, type Control } from "./form.ts"
import type { JsonSchema } from "./schema.ts"
import { usageLines } from "./usage.ts"

export interface SettingsContext {
  doc: Document
  api: AdminApi
  /** Whether the user may save: `Cms::settings`. */
  editable: boolean
  collections: AdminCollection[]
  /** The names of the app's collections that are files alone, whose entries take comments too. */
  files?: readonly string[]
  /** Whether the site has domains of its own, which a user who may save sees. */
  domains?: boolean
  /** Whether the site can be exported, which a user who may save does. */
  exports?: boolean
  /** Makes the panels of the extensions the user may see, once the page is ready to show them. */
  panels?(): HTMLElement[]
  /** Told the time zone of the site once a save has stored it. */
  zoned?(timeZone: string | undefined): void
}

/** A list of rows, each with a button that removes it, and the button `label` that adds one `made`. */
function repeater(doc: Document, label: string, made: () => Control) {
  const list = el(doc, "ol", { class: "cms-repeater" })
  let rows: Control[] = []
  const set = (next: Control[]) => {
    rows = next
    list.replaceChildren(
      ...rows.map((row) =>
        el(doc, "li", {}, [
          row.element,
          button(doc, "Remove", () => {
            const at = rows.indexOf(row)
            set(rows.filter((other) => other !== row))
            const next = list.children[Math.min(at, rows.length - 1)]?.lastElementChild
            ;(next?.querySelector("button") ?? more.native).focus()
          }).element,
        ]),
      ),
    )
  }
  const more = button(doc, label, () => set([...rows, made()]))
  return { list, rows: () => rows, set, more: more.element }
}

/** The fields of one feed; a collection it lists that the site no longer has stays an option, so a save names it. */
function feedSchema(pages: readonly string[], feed: unknown): JsonSchema {
  const listed = (feed as { collections?: unknown } | undefined)?.collections
  const names = new Set([...pages, ...(Array.isArray(listed) ? listed : [])])
  return {
    type: "object",
    properties: {
      path: { type: "string", title: "Path", description: "Such as /feed.xml" },
      collections: { type: "array", title: "Collections", items: { enum: [...names] } },
      format: { title: "Format", enum: ["rss", "atom", "json"], description: "RSS when none is chosen" },
      title: { type: "string", title: "Title", description: "The site's name when empty" },
      description: { type: "string", title: "Description", description: "The site's description when empty" },
      limit: { type: "integer", title: "Entries", minimum: 1, maximum: 500, description: "50 when empty" },
    },
    required: ["path", "collections"],
  }
}

const WRITERS = ["Signed-in users", "Everyone"]

/** Which collections take comments and from whom; a collection already chosen that the admin does not edit stays an option. */
const commentsSchema = (names: readonly string[]): JsonSchema => ({
  type: "object",
  properties: {
    collections: { type: "array", title: "Collections that take comments", items: { enum: [...names] } },
    from: {
      title: "Who may comment",
      enum: WRITERS,
      description: "A comment is shown once you approve it; what a trusted account sends is shown at once",
    },
  },
  required: ["from"],
})

const WEBHOOK_EVENTS = ["published", "unpublished", "deleted"]

/** The fields of one webhook; a saved one shows no secret, which the server never sends back. */
const webhookSchema = (saved: boolean): JsonSchema => ({
  type: "object",
  properties: {
    url: { type: "string", title: "URL", description: "An https URL that takes a POST" },
    secret: {
      type: "string",
      title: "Secret",
      description: saved
        ? "Leave empty to keep the one saved"
        : "Generate one, and copy it to the receiver before you save: it is not shown again",
    },
    events: { type: "array", title: "Events", items: { enum: WEBHOOK_EVENTS } },
  },
  required: ["url", "events"],
})

/** The choice of the theme; one the app no longer has stays an option, so a save of the rest keeps it. */
function themeControl(doc: Document, themes: readonly string[], theme: string | undefined): Control {
  const isGone = theme !== undefined && !themes.includes(theme)
  const schema = { enum: isGone ? [...themes, theme] : themes, description: "How the site looks" }
  const control = fieldControl({ doc, references: async () => [] }, schema, theme, "Theme")
  if (isGone) [...control.element.querySelectorAll("option")].at(-1)!.textContent = `${theme} (not in the app)`
  return control
}

/** A Standard Webhooks secret of 32 random bytes. */
const newSecret = () => `whsec_${btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32))))}`

/** The site's settings: its time zone, its theme, its extensions, its feeds and its webhooks, saved together; a refusal shows beside the field it names. What it uses of its plan stands first, its domains follow. */
export function settingsPage(ctx: SettingsContext): { element: HTMLElement; loaded: Promise<void> } {
  const { doc, api } = ctx
  const pages = ctx.collections.filter(({ type }) => type === "page").map(({ name }) => name)
  const element = el(doc, "section", { class: "cms-page" }, [el(doc, "h1", {}, ["Settings"])])
  const notice = el(doc, "p", { class: "cms-notice", role: "status" })
  const labels = new Map(ctx.collections.map((collection) => [collection.name, collectionLabel(collection)]))
  const feedRow = (feed: unknown): Control => {
    const control = fieldControl({ doc, references: async () => [] }, feedSchema(pages, feed), feed, "Feed")
    for (const option of control.element.querySelectorAll("select[multiple] option"))
      option.textContent = labels.get(option.textContent!) ?? option.textContent
    return control
  }
  const webhookRow = (webhook?: ShownWebhook): Control => {
    const schema = webhookSchema(webhook !== undefined)
    const control = fieldControl({ doc, references: async () => [] }, schema, webhook, "Webhook")
    const secret = control.element.querySelectorAll("input")[Object.keys(schema.properties!).indexOf("secret")]!
    const generate = button(doc, "Generate", () => void (secret.value = newSecret())).element
    return { ...control, element: el(doc, "div", {}, [control.element, generate]) }
  }
  const feeds = repeater(doc, "Add feed", () => feedRow(undefined))
  const webhooks = repeater(doc, "Add webhook", () => webhookRow())
  const zones = el(
    doc,
    "datalist",
    { id: "cms-time-zones" },
    ["UTC", ...Intl.supportedValuesOf("timeZone")].map((value) => el(doc, "option", { value })),
  )
  const zone = el(doc, "input", {
    id: "cms-time-zone",
    type: "text",
    list: "cms-time-zones",
    placeholder: DEFAULT_TIME_ZONE,
  }) as HTMLInputElement
  const zoneField = el(doc, "div", { class: "cms-field" }, [
    el(doc, "label", { for: "cms-time-zone" }, ["Time zone"]),
    el(doc, "hamur-input", {}, [zone]),
    el(doc, "p", { class: "cms-hint" }, ["Dates are picked and shown in it. A change moves no date already picked."]),
    zones,
  ])
  const refuseZone = refusalLine(doc, zoneField, zone)
  const formsTo = el(doc, "input", { id: "cms-forms-to", type: "email" }) as HTMLInputElement
  const formsToField = el(doc, "div", { class: "cms-field" }, [
    el(doc, "label", { for: "cms-forms-to" }, ["Send form messages to"]),
    el(doc, "hamur-input", {}, [formsTo]),
    el(doc, "p", { class: "cms-hint" }, [
      "One address, which gets a mail for each message and each comment that waits. Empty for no mail.",
    ]),
  ])
  const refuseFormsTo = refusalLine(doc, formsToField, formsTo)
  let savedFormsTo = ""
  let savedZone = ""
  let fallback: Control | undefined
  let savedFallback = false
  let theme: Control | undefined
  let savedTheme: unknown
  let extensions: Control | undefined
  let savedExtensions = ""
  let comments: Control | undefined
  let savedComments = ""
  const commentsNow = () => {
    const { collections = [], from } = (comments?.value() ?? {}) as { collections?: string[]; from?: string }
    return { collections, guests: from === WRITERS[1] }
  }
  let version = 0
  const save = async (hasWebhooks: boolean) => {
    if (element.hasAttribute("inert")) return
    const sent = { feeds: feeds.rows(), webhooks: webhooks.rows() }
    const zoneSent = zone.value.trim()
    const formsToSent = formsTo.value.trim()
    const fallbackSent = fallback?.value() === true
    const themeSent = theme?.value()
    const extensionsSent = extensions?.value()
    const commentsSent = commentsNow()
    const valuesOf = (rows: readonly Control[]) => rows.map((row) => row.value())
    // what is typed while the save runs would be replaced by its answer
    element.setAttribute("inert", "")
    const answer = await api
      .send<AdminSettings>("PATCH", "settings", {
        version,
        feeds: valuesOf(sent.feeds),
        ...(zoneSent === savedZone ? {} : { timeZone: zoneSent || DEFAULT_TIME_ZONE }),
        ...(formsToSent === savedFormsTo ? {} : { formsTo: formsToSent || null }),
        ...(fallbackSent === savedFallback ? {} : { localeFallback: fallbackSent }),
        ...(themeSent === savedTheme ? {} : { theme: themeSent ?? null }),
        ...(!extensions || JSON.stringify(extensionsSent) === savedExtensions ? {} : { extensions: extensionsSent }),
        ...(JSON.stringify(commentsSent) === savedComments ? {} : { comments: commentsSent }),
        ...(hasWebhooks ? { webhooks: valuesOf(sent.webhooks) } : {}),
      })
      .finally(() => element.removeAttribute("inert"))
    for (const row of [...feeds.rows(), ...webhooks.rows()]) row.refuse([])
    refuseZone([])
    refuseFormsTo([])
    comments?.refuse([])
    notice.textContent = answer.ok ? "Saved" : answer.message
    if (answer.ok) {
      version = answer.data.version
      if (zoneSent !== savedZone) ctx.zoned?.(zoneSent || DEFAULT_TIME_ZONE)
      savedZone = zoneSent
      savedFormsTo = formsToSent
      savedFallback = fallbackSent
      savedTheme = themeSent
      savedExtensions = JSON.stringify(extensionsSent)
      savedComments = JSON.stringify(commentsSent)
      if (answer.data.webhooks) webhooks.set(answer.data.webhooks.map(webhookRow))
      return
    }
    if (answer.message.startsWith("settings.timeZone")) return refuseZone([{ message: answer.message, path: [] }])
    if (answer.message.startsWith("settings.formsTo")) return refuseFormsTo([{ message: answer.message, path: [] }])
    if (answer.message.startsWith("settings.comments")) return comments?.refuse([{ message: answer.message, path: [] }])
    const [, key, index, field] = /^settings\.(feeds|webhooks)\[(\d+)\](?:\.(\w+))?/.exec(answer.message) ?? []
    const row = key === undefined ? undefined : sent[key as keyof typeof sent][Number(index)]
    row?.refuse([{ message: answer.message, path: field === undefined ? [] : [field] }])
  }
  const feedsLoaded = api.get<AdminSettings>("settings").then((answer) => {
    if (!answer.ok) {
      element.append(el(doc, "p", { class: "cms-notice", role: "status" }, [answer.message]))
      return
    }
    version = answer.data.version
    const used = usageLines(answer.data.usage ?? {})
    if (used.length)
      element.append(
        el(doc, "section", {}, [
          el(doc, "h2", {}, ["Usage"]),
          el(
            doc,
            "dl",
            { class: "cms-usage" },
            used.flatMap(([label, text]) => [el(doc, "dt", {}, [label]), el(doc, "dd", {}, [text])]),
          ),
        ]),
      )
    zone.value = savedZone = answer.data.timeZone ?? ""
    ctx.zoned?.(answer.data.timeZone)
    zone.disabled = !ctx.editable
    element.append(zoneField)
    if (answer.data.localeFallback !== undefined) {
      savedFallback = answer.data.localeFallback
      fallback = fieldControl(
        { doc, references: async () => [] },
        { type: "boolean" },
        savedFallback,
        "Show an entry in the default locale where its translation is missing",
      )
      if (!ctx.editable) fallback.element.setAttribute("inert", "")
      element.append(fallback.element)
    }
    const { themes, installed } = answer.data
    if (themes) {
      savedTheme = answer.data.theme
      theme = themeControl(doc, themes, answer.data.theme)
      element.append(theme.element)
    }
    if (installed) {
      const schema = {
        type: "array",
        items: { enum: installed },
        description: "Those chosen are on. A change shows once the admin is loaded again.",
      }
      extensions = fieldControl({ doc, references: async () => [] }, schema, answer.data.extensions, "Extensions")
      savedExtensions = JSON.stringify(extensions.value())
      element.append(extensions.element)
    }
    if (!ctx.editable) for (const control of [theme, extensions]) control?.element.setAttribute("inert", "")
    feeds.set(answer.data.feeds.map(feedRow))
    const feedSection = el(doc, "section", {}, [el(doc, "h2", {}, ["Feeds"]), feeds.list])
    element.append(feedSection)
    if (!ctx.editable) {
      feedSection.setAttribute("inert", "")
      element.append(el(doc, "p", { class: "cms-notice" }, ["You cannot change the settings of this site"]))
      return
    }
    formsTo.value = savedFormsTo = answer.data.formsTo ?? ""
    element.append(formsToField)
    const { collections: chosen = [], guests = false } = answer.data.comments ?? {}
    const entries = ctx.collections.filter(({ schema }) => !isForm(schema)).map(({ name }) => name)
    comments = fieldControl(
      { doc, references: async () => [] },
      commentsSchema([...new Set([...entries, ...(ctx.files ?? []), ...chosen])]),
      { collections: chosen, from: WRITERS[guests ? 1 : 0] },
      "Comments",
    )
    for (const option of comments.element.querySelectorAll("select[multiple] option"))
      option.textContent = labels.get(option.textContent!) ?? option.textContent
    savedComments = JSON.stringify(commentsNow())
    element.append(comments.element)
    const saved = answer.data.webhooks
    webhooks.set((saved ?? []).map(webhookRow))
    element.append(
      el(doc, "section", {}, [
        el(doc, "h2", {}, ["Webhooks"]),
        saved
          ? webhooks.list
          : el(doc, "p", { class: "cms-notice" }, ["Webhooks need @hamur/notifications in the app"]),
      ]),
      el(doc, "div", { class: "cms-actions" }, [
        feeds.more,
        ...(saved ? [webhooks.more] : []),
        button(doc, "Save", () => void save(saved !== undefined)).element,
      ]),
      notice,
    )
  })
  const loaded = feedsLoaded.then(async () => {
    element.append(...(ctx.panels?.() ?? []))
    if (!ctx.editable) return
    const sections = [...(ctx.domains ? [domainsSection(ctx)] : []), ...(ctx.exports ? [exportsSection(ctx)] : [])]
    element.append(...sections.map((section) => section.element))
    await Promise.all(sections.map((section) => section.loaded))
  })
  return { element, loaded }
}
