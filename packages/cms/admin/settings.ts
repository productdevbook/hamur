import { collectionLabel } from "../src/label.ts"
import type { AdminCollection } from "../src/server/admin/types.ts"
import type { AdminSettings } from "../src/server/admin/settings.ts"
import type { ShownWebhook } from "../src/server/webhooks.ts"
import type { AdminApi } from "./api.ts"
import { button, el } from "./dom.ts"
import { domainsSection } from "./domains.ts"
import { fieldControl, type Control } from "./form.ts"
import type { JsonSchema } from "./schema.ts"

export interface SettingsContext {
  doc: Document
  api: AdminApi
  /** Whether the user may save: `Cms::settings`. */
  editable: boolean
  collections: AdminCollection[]
  /** Whether the site has domains of its own, which a user who may save sees. */
  domains?: boolean
}

interface Row {
  control: Control
  error: HTMLElement
}

/** A list of rows, each with a button that removes it. */
function repeater(doc: Document) {
  const list = el(doc, "ol", { class: "cms-repeater" })
  let rows: Row[] = []
  const set = (next: Row[]) => {
    rows = next
    list.replaceChildren(
      ...rows.map((row) =>
        el(doc, "li", {}, [
          row.control.element,
          row.error,
          button(doc, "Remove", () => set(rows.filter((other) => other !== row))).element,
        ]),
      ),
    )
  }
  return { list, rows: () => rows, set, add: (row: Row) => set([...rows, row]) }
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

/** A Standard Webhooks secret of 32 random bytes. */
const newSecret = () => `whsec_${btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32))))}`

/** The site's settings: its feeds and webhooks, one row each, saved together; a refusal that names one shows on its row. Its domains follow. */
export function settingsPage(ctx: SettingsContext): { element: HTMLElement; loaded: Promise<void> } {
  const { doc, api } = ctx
  const pages = ctx.collections.filter(({ type }) => type === "page").map(({ name }) => name)
  const element = el(doc, "section", { class: "cms-page" }, [el(doc, "h1", {}, ["Settings"])])
  const notice = el(doc, "p", { class: "cms-notice", role: "status" })
  const labels = new Map(ctx.collections.map((collection) => [collection.name, collectionLabel(collection)]))
  const feedRow = (feed: unknown): Row => {
    const control = fieldControl({ doc, references: async () => [] }, feedSchema(pages, feed), feed, "Feed")
    for (const option of control.element.querySelectorAll("select[multiple] option"))
      option.textContent = labels.get(option.textContent!) ?? option.textContent
    return { control, error: el(doc, "p", { class: "cms-error", role: "alert" }) }
  }
  const webhookRow = (webhook?: ShownWebhook): Row => {
    const schema = webhookSchema(webhook !== undefined)
    const { element: fields, value } = fieldControl({ doc, references: async () => [] }, schema, webhook, "Webhook")
    const secret = fields.querySelectorAll("input")[Object.keys(schema.properties!).indexOf("secret")]!
    const generate = button(doc, "Generate", () => void (secret.value = newSecret())).element
    return {
      control: { element: el(doc, "div", {}, [fields, generate]), value },
      error: el(doc, "p", { class: "cms-error", role: "alert" }),
    }
  }
  const feeds = repeater(doc)
  const webhooks = repeater(doc)
  let version = 0
  const save = async (hasWebhooks: boolean) => {
    if (element.hasAttribute("inert")) return
    const sent = { feeds: feeds.rows(), webhooks: webhooks.rows() }
    const valuesOf = (rows: readonly Row[]) => rows.map(({ control }) => control.value())
    // what is typed while the save runs would be replaced by its answer
    element.setAttribute("inert", "")
    const answer = await api
      .send<AdminSettings>("PATCH", "settings", {
        version,
        feeds: valuesOf(sent.feeds),
        ...(hasWebhooks ? { webhooks: valuesOf(sent.webhooks) } : {}),
      })
      .finally(() => element.removeAttribute("inert"))
    for (const { error } of [...feeds.rows(), ...webhooks.rows()]) error.textContent = ""
    notice.textContent = answer.ok ? "Saved" : ""
    if (answer.ok) {
      version = answer.data.version
      if (answer.data.webhooks) webhooks.set(answer.data.webhooks.map(webhookRow))
      return
    }
    const [, key, index] = /^settings\.(feeds|webhooks)\[(\d+)\]/.exec(answer.message) ?? []
    const row = key === undefined ? undefined : sent[key as keyof typeof sent][Number(index)]
    ;(row?.error ?? notice).textContent = answer.message
  }
  const feedsLoaded = api.get<AdminSettings>("settings").then((answer) => {
    if (!answer.ok) {
      element.append(el(doc, "p", { class: "cms-notice", role: "status" }, [answer.message]))
      return
    }
    version = answer.data.version
    feeds.set(answer.data.feeds.map(feedRow))
    const feedSection = el(doc, "section", {}, [el(doc, "h2", {}, ["Feeds"]), feeds.list])
    element.append(feedSection)
    if (!ctx.editable) {
      feedSection.setAttribute("inert", "")
      element.append(el(doc, "p", { class: "cms-notice" }, ["You cannot change the settings of this site"]))
      return
    }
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
        button(doc, "Add feed", () => feeds.add(feedRow(undefined))).element,
        ...(saved ? [button(doc, "Add webhook", () => webhooks.add(webhookRow())).element] : []),
        button(doc, "Save", () => void save(saved !== undefined)).element,
      ]),
      notice,
    )
  })
  const loaded = feedsLoaded.then(() => {
    if (!ctx.domains || !ctx.editable) return undefined
    const domains = domainsSection(ctx)
    element.append(domains.element)
    return domains.loaded
  })
  return { element, loaded }
}
