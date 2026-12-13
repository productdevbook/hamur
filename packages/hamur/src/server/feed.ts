import type { HandlerContext } from "../runtime/function.ts"
import { DiagnosticError } from "../shared/diagnostic-link.ts"
import { HAMUR_E2617 } from "../shared/diagnostics/server/HAMUR_E2617.ts"
import { HAMUR_E2618 } from "../shared/diagnostics/server/HAMUR_E2618.ts"
import { HAMUR_E2619 } from "../shared/diagnostics/server/HAMUR_E2619.ts"
import { HAMUR_E2620 } from "../shared/diagnostics/server/HAMUR_E2620.ts"
import { HAMUR_E2621 } from "../shared/diagnostics/server/HAMUR_E2621.ts"
import { HAMUR_E2622 } from "../shared/diagnostics/server/HAMUR_E2622.ts"
import { cdata, escapeXml, resolveUrl } from "../shared/xml.ts"
import { useSiteConfig } from "./config.ts"
import { eventInternals, type HamurEvent } from "./event.ts"

export interface FeedPerson {
  name: string
  email?: string
  url?: string
}

export interface FeedItem {
  title: string
  link: string
  id?: string
  published?: string | Date
  updated?: string | Date
  description?: string
  /** HTML. */
  content?: string
  categories?: string[]
  author?: FeedPerson
  enclosure?: { url: string; type: string; length: number }
}

export interface FeedInput {
  format?: "rss" | "atom" | "json"
  title: string
  description?: string
  link?: string
  language?: string
  updated?: string | Date
  image?: string
  copyright?: string
  author?: FeedPerson
  items: FeedItem[]
}

const CONTENT_TYPES = {
  rss: "application/rss+xml; charset=utf-8",
  atom: "application/atom+xml; charset=utf-8",
  json: "application/feed+json; charset=utf-8",
} as const

const DECLARATION = '<?xml version="1.0" encoding="UTF-8"?>'
const SCHEME = /^[A-Za-z][A-Za-z\d+.-]*:/

interface Resolved {
  title: string
  link: string | undefined
  self: string | undefined
  description: string
  language: string | undefined
  updated: Date | undefined
  image: string | undefined
  copyright: string | undefined
  author: FeedPerson | undefined
  items: ResolvedItem[]
}

interface ResolvedItem {
  title: string
  link: string
  id: string | undefined
  published: Date | undefined
  updated: Date | undefined
  description: string | undefined
  content: string | undefined
  categories: string[]
  author: FeedPerson | undefined
  enclosure: { url: string; type: string; length: number } | undefined
}

function dateOf(value: string | Date | undefined, label: string): Date | undefined {
  if (value === undefined) return undefined
  const date = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(date.getTime()))
    throw new DiagnosticError(HAMUR_E2617, {
      label,
      value: JSON.stringify(value instanceof Date ? "Invalid Date" : value),
    })
  return date
}

function resolver(origin: string | undefined, baseURL: string) {
  return (value: string, what: string): string => {
    if (SCHEME.test(value)) return value
    if (origin === undefined) throw new DiagnosticError(HAMUR_E2618, { what, value })
    const url = resolveUrl(origin, baseURL, value)
    if (url === undefined) throw new DiagnosticError(HAMUR_E2619, { what, value })
    return url
  }
}

function resolve(event: HamurEvent, input: FeedInput): Resolved {
  const site = useSiteConfig(event)
  const baseURL = eventInternals(event).baseURL ?? "/"
  const absolute = resolver(site.url, baseURL)
  const person = (value: FeedPerson | undefined): FeedPerson | undefined =>
    value?.url === undefined ? value : { ...value, url: absolute(value.url, "author url") }

  const items = input.items.map((item): ResolvedItem => {
    const quoted = `item "${item.title}"`
    return {
      title: item.title,
      link: absolute(item.link, "item link"),
      id: item.id,
      published: dateOf(item.published, `${quoted} published`),
      updated: dateOf(item.updated, `${quoted} updated`),
      description: item.description,
      content: item.content,
      categories: item.categories ?? [],
      author: person(item.author),
      enclosure: item.enclosure && { ...item.enclosure, url: absolute(item.enclosure.url, "enclosure url") },
    }
  })
  const times = items.flatMap((item) =>
    [item.updated ?? item.published].flatMap((date) => (date ? [date.getTime()] : [])),
  )
  const given = dateOf(input.updated, "updated")
  const link =
    input.link !== undefined
      ? absolute(input.link, "link")
      : site.url === undefined
        ? undefined
        : resolveUrl(site.url, baseURL, "")
  return {
    title: input.title,
    link,
    self: site.url === undefined ? undefined : new URL(`${event.url.pathname}${event.url.search}`, site.url).href,
    description: input.description ?? site.description ?? input.title,
    language: input.language,
    updated: given ?? (times.length ? new Date(Math.max(...times)) : undefined),
    image: input.image === undefined ? undefined : absolute(input.image, "image"),
    copyright: input.copyright,
    author: person(input.author),
    items,
  }
}

type Lines = string[] | undefined

const attributes = (values: Record<string, string | number | undefined>): string =>
  Object.entries(values)
    .flatMap(([name, value]) => (value === undefined ? [] : [` ${name}="${escapeXml(String(value))}"`]))
    .join("")

const text = (
  name: string,
  value: string | undefined,
  attrs: Record<string, string | number | undefined> = {},
): Lines => (value === undefined ? undefined : [`<${name}${attributes(attrs)}>${escapeXml(value)}</${name}>`])
const empty = (name: string, attrs: Record<string, string | number | undefined>): Lines => [
  `<${name}${attributes(attrs)}/>`,
]
const group = (name: string, attrs: Record<string, string | undefined>, children: Lines[]): Lines => [
  `<${name}${attributes(attrs)}>`,
  ...children.flatMap((child) => (child ?? []).map((line) => `  ${line}`)),
  `</${name}>`,
]

const document = (root: Lines): string => [DECLARATION, ...(root ?? []), ""].join("\n")

const rssPerson = (person: FeedPerson | undefined): string | undefined =>
  person?.email === undefined ? undefined : `${person.email} (${person.name})`

function rss(feed: Resolved): string {
  const items = feed.items.map((item) =>
    group("item", {}, [
      text("title", item.title),
      text("link", item.link),
      text("guid", item.id ?? item.link, item.id === undefined ? {} : { isPermaLink: "false" }),
      text("pubDate", (item.published ?? item.updated)?.toUTCString()),
      text("description", item.description),
      item.content === undefined ? undefined : [`<content:encoded>${cdata(item.content)}</content:encoded>`],
      ...item.categories.map((category) => text("category", category)),
      text("author", rssPerson(item.author)),
      item.enclosure &&
        empty("enclosure", { url: item.enclosure.url, length: item.enclosure.length, type: item.enclosure.type }),
    ]),
  )
  const image =
    feed.image === undefined
      ? undefined
      : group("image", {}, [text("url", feed.image), text("title", feed.title), text("link", feed.link)])
  const channel = group("channel", {}, [
    text("title", feed.title),
    text("link", feed.link),
    text("description", feed.description),
    feed.self === undefined
      ? undefined
      : empty("atom:link", { href: feed.self, rel: "self", type: "application/rss+xml" }),
    text("language", feed.language),
    text("copyright", feed.copyright),
    text("lastBuildDate", feed.updated?.toUTCString()),
    image,
    ...items,
  ])
  return document(
    group(
      "rss",
      {
        version: "2.0",
        "xmlns:atom": "http://www.w3.org/2005/Atom",
        "xmlns:content": "http://purl.org/rss/1.0/modules/content/",
      },
      [channel],
    ),
  )
}

const atomPerson = (person: FeedPerson | undefined): Lines =>
  person && group("author", {}, [text("name", person.name), text("email", person.email), text("uri", person.url)])

function atom(feed: Resolved): string {
  const entries = feed.items.map((item) => {
    const date = item.updated ?? item.published
    if (date === undefined) throw new DiagnosticError(HAMUR_E2620, { title: item.title })
    return group("entry", {}, [
      text("id", item.id ?? item.link),
      text("title", item.title),
      empty("link", { href: item.link }),
      text("published", item.published?.toISOString()),
      text("updated", date.toISOString()),
      text("summary", item.description),
      item.content === undefined ? undefined : text("content", item.content, { type: "html" }),
      ...item.categories.map((category) => empty("category", { term: category })),
      atomPerson(item.author),
      item.enclosure &&
        empty("link", {
          rel: "enclosure",
          href: item.enclosure.url,
          type: item.enclosure.type,
          length: item.enclosure.length,
        }),
    ])
  })
  const { updated } = feed
  if (updated === undefined) throw new DiagnosticError(HAMUR_E2621, { what: "updated when it has no items" })
  const id = feed.link ?? feed.self
  if (id === undefined) throw new DiagnosticError(HAMUR_E2621, { what: "link or site.url" })
  return document(
    group(
      "feed",
      { xmlns: "http://www.w3.org/2005/Atom", ...(feed.language === undefined ? {} : { "xml:lang": feed.language }) },
      [
        text("id", id),
        text("title", feed.title),
        text("subtitle", feed.description),
        text("updated", updated.toISOString()),
        feed.link === undefined ? undefined : empty("link", { rel: "alternate", href: feed.link }),
        feed.self === undefined
          ? undefined
          : empty("link", { rel: "self", type: "application/atom+xml", href: feed.self }),
        text("rights", feed.copyright),
        text("logo", feed.image),
        atomPerson(feed.author),
        ...entries,
      ],
    ),
  )
}

const jsonAuthors = (person: FeedPerson | undefined) =>
  person ? { authors: [{ name: person.name, ...(person.url === undefined ? {} : { url: person.url }) }] } : {}

function json(feed: Resolved): string {
  return JSON.stringify(
    {
      version: "https://jsonfeed.org/version/1.1",
      title: feed.title,
      ...(feed.link === undefined ? {} : { home_page_url: feed.link }),
      ...(feed.self === undefined ? {} : { feed_url: feed.self }),
      description: feed.description,
      ...(feed.language === undefined ? {} : { language: feed.language }),
      ...(feed.image === undefined ? {} : { icon: feed.image }),
      ...jsonAuthors(feed.author),
      items: feed.items.map((item) => ({
        id: item.id ?? item.link,
        url: item.link,
        title: item.title,
        ...(item.content === undefined
          ? { content_text: item.description ?? item.title }
          : { content_html: item.content }),
        ...(item.content !== undefined && item.description !== undefined ? { summary: item.description } : {}),
        ...(item.published === undefined ? {} : { date_published: item.published.toISOString() }),
        ...(item.updated === undefined ? {} : { date_modified: item.updated.toISOString() }),
        ...(item.categories.length ? { tags: item.categories } : {}),
        ...jsonAuthors(item.author),
        ...(item.enclosure
          ? {
              attachments: [
                { url: item.enclosure.url, mime_type: item.enclosure.type, size_in_bytes: item.enclosure.length },
              ],
            }
          : {}),
      })),
    },
    null,
    2,
  )
}

const WRITERS = { rss, atom, json } as const

/** The body of a raw handler that answers an RSS 2.0, Atom 1.0 or JSON Feed 1.1 feed from what `make` returns. */
export function feed(
  make: (event: HamurEvent) => FeedInput | Promise<FeedInput>,
): (input: unknown, context: HandlerContext) => Promise<Response> {
  return async (_input, { event }) => {
    const input = await make(event)
    const format = input.format ?? "rss"
    const write = WRITERS[format]
    if (write === undefined) throw new DiagnosticError(HAMUR_E2622, { format: String(format) })
    return new Response(write(resolve(event, input)), { headers: { "content-type": CONTENT_TYPES[format] } })
  }
}
