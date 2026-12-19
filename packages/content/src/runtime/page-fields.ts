import type { MarkdownDocument, MdRoot, ParseMarkdownOptions } from "hamur/markdown"
import { markdownNodes, storedDocument } from "hamur/markdown/internal"
import type { ContentEntry, PageFields } from "../types.ts"
import { generatedIn } from "./generated.ts"

type Fields = Record<string, unknown>

const isRecord = (value: unknown): value is Fields =>
  value !== null && typeof value === "object" && !Array.isArray(value)

/** The fields of a page its front matter may set, read from `data`; a title and a description it lacks come from `document`. */
export const titleOf = (data: Fields, document: Pick<MarkdownDocument, "title">): string | undefined =>
  typeof data.title === "string" ? data.title : document.title

export const descriptionOf = (data: Fields, document: Pick<MarkdownDocument, "description">): string | undefined =>
  typeof data.description === "string" ? data.description : document.description

export const seoOf = (
  seo: unknown,
  { title, description }: Pick<PageFields, "title" | "description">,
): PageFields["seo"] =>
  ({
    ...(title === undefined ? {} : { title }),
    ...(description === undefined ? {} : { description }),
    ...(isRecord(seo) ? seo : {}),
  }) as PageFields["seo"]

export const navigationFieldOf = ({ navigation }: Fields): PageFields["navigation"] =>
  navigation === false ? false : isRecord(navigation) ? (navigation as PageFields["navigation"]) : true

export const draftOf = ({ draft }: Fields): boolean => draft === true

/** The file entry a row of a mixed collection is merged over, as the store gave it, and the row: the fields it writes, and its `body` when it has one. */
export interface RowFile {
  file: ContentEntry
  row: { data: Readonly<Record<string, unknown>>; body?: unknown }
}

/** The fields of a page its document gives; a saved value of one is never read, as front matter cannot set it. */
const DOCUMENT_FIELDS = ["body", "excerpt", "headings", "toc", "readingTime"] as const

const rootOf = (body: unknown): MdRoot =>
  Array.isArray(body) && body[0] === "root" && isRecord(body[1])
    ? (body as unknown as MdRoot)
    : ["root", {}, ...markdownNodes(body)]

/** The `seo` of `file` without the title and the description the build added, where `isStale` says the row changed what they were made of. */
const ownSeo = (file: ContentEntry, isStale: (field: string) => boolean): Fields => {
  const generated: readonly string[] = generatedIn(file)
  const { seo } = file as Fields
  return Object.fromEntries(
    Object.entries(isRecord(seo) ? seo : {}).filter(
      ([field]) => !(generated.includes(`seo.${field}`) && isStale(field)),
    ),
  )
}

/**
 * `entry`, read from a row of a page collection, with the fields a file entry has, from the same functions: what is saved of the title, the
 * description, `seo`, `navigation` and `draft` first, and the rest from its `body`. Each field is made when it is first read, so a list that
 * selects none of them reads no body. `markdown` is the app's `markdown` options with `site.url` as `siteUrl`; `over` is the file entry
 * under the row, whose document stays when the row has none, and whose own title, description and `seo` stay when it has one.
 */
export function rowPage(entry: ContentEntry, markdown: ParseMarkdownOptions = {}, over?: RowFile): ContentEntry {
  const data = entry as Fields
  const file = over?.file as Fields | undefined
  const hasBody = over === undefined || over.row.body !== undefined
  const isWritten = (field: string) => over === undefined || Object.hasOwn(over.row.data, field)
  let read: ReturnType<typeof storedDocument> | undefined
  const document = () => (read ??= storedDocument(rootOf(data.body), markdown))
  /** Whether `field` is what the build read from the file's document, which the row has replaced by its own. */
  const isReplaced = (field: "title" | "description") =>
    hasBody && !isWritten(field) && generatedIn(over!.file).includes(field)
  const written: Pick<MarkdownDocument, "title" | "description"> = {
    get title() {
      return document().title
    },
    get description() {
      return document().description
    },
  }
  const title = () => titleOf(isReplaced("title") ? {} : data, written)
  const description = () => descriptionOf(isReplaced("description") ? {} : data, written)
  const fields: Record<string, () => unknown> = {
    title,
    description,
    seo: () =>
      seoOf(isWritten("seo") ? data.seo : ownSeo(over!.file, (field) => hasBody || isWritten(field)), {
        title: title(),
        description: description(),
      }),
    navigation: () => navigationFieldOf(data),
    draft: () => draftOf(data),
    navigationDirs: () => file?.navigationDirs,
  }
  for (const field of DOCUMENT_FIELDS)
    fields[field] = hasBody ? () => document()[field === "body" ? "ast" : field] : () => file![field]

  const page: Fields = { ...data, stem: file?.stem ?? entry.id, extension: file?.extension ?? "" }
  for (const [field, make] of Object.entries(fields)) {
    let value: { made: unknown } | undefined
    Object.defineProperty(page, field, {
      get: () => (value ??= { made: make() }).made,
      enumerable: true,
      configurable: true,
    })
  }
  return page as ContentEntry
}
