import { collectionLabel } from "../src/label.ts"
import type { AdminCollection } from "../src/server/admin/types.ts"
import type { AdminSettings } from "../src/server/admin/settings.ts"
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

/** The site's settings: its feeds, one row each, saved together, where a refusal that names a feed shows on its row, then its domains. */
export function settingsPage(ctx: SettingsContext): { element: HTMLElement; loaded: Promise<void> } {
  const { doc, api } = ctx
  const pages = ctx.collections.filter(({ type }) => type === "page").map(({ name }) => name)
  const element = el(doc, "section", { class: "cms-page" }, [el(doc, "h1", {}, ["Settings"])])
  const notice = el(doc, "p", { class: "cms-notice", role: "status" })
  const list = el(doc, "ol", { class: "cms-repeater" })
  let rows: Row[] = []
  const labels = new Map(ctx.collections.map((collection) => [collection.name, collectionLabel(collection)]))
  const rowOf = (feed: unknown): Row => {
    const control = fieldControl({ doc, references: async () => [] }, feedSchema(pages, feed), feed, "Feed")
    for (const option of control.element.querySelectorAll("select[multiple] option"))
      option.textContent = labels.get(option.textContent!) ?? option.textContent
    return { control, error: el(doc, "p", { class: "cms-error", role: "alert" }) }
  }
  const render = () =>
    list.replaceChildren(
      ...rows.map((row) =>
        el(doc, "li", {}, [
          row.control.element,
          row.error,
          button(doc, "Remove", () => {
            rows = rows.filter((other) => other !== row)
            render()
          }).element,
        ]),
      ),
    )
  const save = async () => {
    const sent = rows
    const answer = await api.send<AdminSettings>("PATCH", "settings", {
      feeds: sent.map(({ control }) => control.value()),
    })
    for (const { error } of rows) error.textContent = ""
    notice.textContent = answer.ok ? "Saved" : ""
    if (answer.ok) return
    const row = sent[Number(/^settings\.feeds\[(\d+)\]/.exec(answer.message)?.[1] ?? -1)]
    ;(row?.error ?? notice).textContent = answer.message
  }
  const feedsLoaded = api.get<AdminSettings>("settings").then((answer) => {
    if (!answer.ok) {
      element.append(el(doc, "p", { class: "cms-notice", role: "status" }, [answer.message]))
      return
    }
    rows = answer.data.feeds.map(rowOf)
    render()
    const feeds = el(doc, "section", {}, [el(doc, "h2", {}, ["Feeds"]), list])
    element.append(feeds)
    if (!ctx.editable) {
      feeds.setAttribute("inert", "")
      element.append(el(doc, "p", { class: "cms-notice" }, ["You cannot change the settings of this site"]))
      return
    }
    element.append(
      el(doc, "div", { class: "cms-actions" }, [
        button(doc, "Add feed", () => {
          rows.push(rowOf(undefined))
          render()
        }).element,
        button(doc, "Save", () => void save()).element,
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
