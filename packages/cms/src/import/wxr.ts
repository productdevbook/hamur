import { xmlEvents } from "./xml.ts"

/** A post, page, attachment or any other `<item>` of a WordPress export. */
export interface WxrItem {
  /** `wp:post_id`, digits. */
  id: string
  type: string
  status: string
  title: string
  link: string
  /** `wp:post_name` as it is written, percent-encoded. */
  slug: string
  content: string
  excerpt: string
  /** The login of the author. */
  creator: string
  /** `2024-05-01 12:00:00` in the site's own time and in UTC; WordPress writes zeros for none. */
  date: string
  dateGMT: string
  parent: string
  password: string
  attachmentURL: string
  categories: string[]
  tags: string[]
  /** The id of the featured image. */
  thumbnail: string
  /** The alternative text of an attachment. */
  alt: string
  comments: number
  /** Whether it has fields of its own beside WordPress's. */
  hasFields: boolean
  /** Set when a text of it is longer than what is read, so it is cut off. */
  isTooLarge: boolean
}

export type WxrPart =
  { type: "site"; urls: string[] } | { type: "author"; login: string; name: string } | { type: "item"; item: WxrItem }

/** The characters read of the content of an item and of any other text, and how many terms of a kind it has. */
const CONTENT_MAX = 8_388_608
const TEXT_MAX = 65_536
const TERMS_MAX = 1000

const TEXTS = {
  "wp:post_id": "id",
  "wp:post_type": "type",
  "wp:status": "status",
  title: "title",
  link: "link",
  "wp:post_name": "slug",
  "content:encoded": "content",
  "excerpt:encoded": "excerpt",
  "dc:creator": "creator",
  "wp:post_date": "date",
  "wp:post_date_gmt": "dateGMT",
  "wp:post_parent": "parent",
  "wp:post_password": "password",
  "wp:attachment_url": "attachmentURL",
} as const satisfies Record<string, keyof WxrItem>
const META = { _thumbnail_id: "thumbnail", _wp_attachment_image_alt: "alt" } as const
const TERMS = new Map<string, "categories" | "tags">([
  ["category", "categories"],
  ["post_tag", "tags"],
  ["tag", "tags"],
])
/** Not `wp:base_site_url`: in a network it is the main site's, whose pages and files are not in the file. */
const SITE_URLS = new Set(["link", "wp:base_blog_url"])

const newItem = (): WxrItem => ({
  id: "",
  type: "",
  status: "",
  title: "",
  link: "",
  slug: "",
  content: "",
  excerpt: "",
  creator: "",
  date: "",
  dateGMT: "",
  parent: "",
  password: "",
  attachmentURL: "",
  categories: [],
  tags: [],
  thumbnail: "",
  alt: "",
  comments: 0,
  hasFields: false,
  isTooLarge: false,
})

const isText = (name: string): name is keyof typeof TEXTS => Object.hasOwn(TEXTS, name)
const isMeta = (name: string): name is keyof typeof META => Object.hasOwn(META, name)

/**
 * The parts of a WordPress export (WXR), in the order of the file: the addresses of the site, its authors and its items, one at a time. What an
 * item holds beyond those fields, such as its comments, is passed over as it is read.
 */
export async function* wxrParts(
  chunks: AsyncIterable<Uint8Array>,
  fail: (problem: string) => Error,
): AsyncGenerator<WxrPart> {
  const path: string[] = []
  const urls: string[] = []
  let isExport = false
  let hasSite = false
  let item: WxrItem | undefined
  let left = 0
  let author = { login: "", name: "" }
  let metaKey = ""
  let term: "categories" | "tags" | undefined
  /** The text of the element that is read now; `undefined` in one nothing is kept of. */
  let text: string[] | undefined

  /** Whether the text of the element just opened is kept. */
  const keeps = (name: string): boolean => {
    const [, , under, meta] = path
    if (path.length === 3) return SITE_URLS.has(name) || name === "wp:wxr_version"
    if (path.length === 4)
      return under === "item" ? isText(name) || (name === "category" && term !== undefined) : under === "wp:author"
    return path.length === 5 && under === "item" && meta === "wp:postmeta"
      ? name === "wp:meta_key" || (name === "wp:meta_value" && isMeta(metaKey))
      : false
  }

  for await (const events of xmlEvents(chunks, fail))
    for (const event of events) {
      if (event.type === "text") {
        if (!text) continue
        left -= event.text.length
        if (left >= 0) text.push(event.text)
        else if (item) item.isTooLarge = true
        continue
      }
      if (event.type === "open") {
        path.push(event.name)
        if (path.length === 1 && event.name !== "rss") throw fail("is not a WordPress export (WXR)")
        if (path.length === 3 && event.name === "item") {
          if (!isExport) throw fail("is not a WordPress export (WXR): it names no wp:wxr_version")
          if (!hasSite) {
            hasSite = true
            yield { type: "site", urls }
          }
          item = newItem()
        }
        if (path.length === 3 && event.name === "wp:author") author = { login: "", name: "" }
        if (item && path.length === 4) {
          if (event.name === "wp:comment") item.comments++
          if (event.name === "wp:postmeta") metaKey = ""
          term = event.name === "category" ? TERMS.get(event.attributes.get("domain") ?? "") : undefined
        }
        text = keeps(event.name) ? [] : undefined
        left = event.name === "content:encoded" ? CONTENT_MAX : TEXT_MAX
        continue
      }
      const value = text?.join("").replace(/\r\n?/g, "\n")
      text = undefined
      const depth = path.length
      const { name } = event
      const [, , under] = path
      path.pop()
      if (depth === 3 && name === "item" && item) {
        yield { type: "item", item }
        item = undefined
      } else if (depth === 3 && name === "wp:author") yield { type: "author", ...author }
      else if (value === undefined) continue
      else if (depth === 3) {
        if (name === "wp:wxr_version") isExport = true
        else urls.push(value.trim())
      } else if (under === "wp:author") {
        if (name === "wp:author_login") author.login = value
        if (name === "wp:author_display_name") author.name = value
      } else if (!item) continue
      else if (name === "wp:meta_key") {
        metaKey = value
        if (!value.startsWith("_")) item.hasFields = true
      } else if (name === "wp:meta_value") {
        if (isMeta(metaKey)) item[META[metaKey]] = value.trim()
      } else if (name === "category") {
        if (term && value.trim() !== "" && item[term].length < TERMS_MAX) item[term].push(value.trim())
      } else if (isText(name)) item[TEXTS[name]] = name === "content:encoded" ? value : value.trim()
    }
  if (!isExport) throw fail("is not a WordPress export (WXR)")
  if (!hasSite) yield { type: "site", urls }
}
