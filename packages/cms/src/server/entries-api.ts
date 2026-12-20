import type { ContentEntry } from "@hamur/content"
import { answerExposed, isOpen, restQuery, type QueriedCollection, type ReadGrant } from "@hamur/content/db"
import { getQuery, useSiteConfig, type HamurEvent } from "hamur/server"
import { answerMessage } from "./admin/write.ts"
import type { CollectionReader } from "./collections.ts"
import { readAsVisitor } from "./entries.ts"
import { MEDIA_NAME } from "./media-url.ts"
import { below } from "./request.ts"

/** The app path of the route, as the door registers it. */
const ENTRIES_API = "/api/_cms"

/** A collection of `content.config.ts` as its store holds it. */
export interface StoredCollection extends QueriedCollection {
  type: "page" | "data"
  expose: boolean
  store?: "db"
  mixed?: true
}

export interface EntriesApiOptions {
  /** The store of `content.config.ts`. */
  store: {
    readonly collections: Readonly<Record<string, StoredCollection>>
    entries(grant: ReadGrant): Promise<ContentEntry[]>
  }
  /** The collections a site made in the admin. */
  collections: CollectionReader
  /** `app.baseURL`. */
  baseURL: string
  /** What answers `/api/_cms/media`, which is therefore no collection. */
  media?(event: HamurEvent): Promise<Response>
}

/** Runs the answer of a collection that not everyone reads as the one who asks: the user of the access token, or of the session without one. */
export type AsCaller = (event: HamurEvent, run: () => Promise<Response>) => Promise<Response>

/** Whether the request asks for drafts, which no cache may hold or answer. */
export const asksDrafts = ({ url }: HamurEvent, baseURL: string): boolean =>
  (below(url.pathname, baseURL)?.startsWith(`${ENTRIES_API}/`) ?? false) && url.searchParams.has("drafts")

/** The one to `most` segments below the route, decoded, so an id may hold a `/`; `undefined` for a path of another shape. */
export function segmentsOf(event: HamurEvent, baseURL: string, most = 2): string[] | undefined {
  const path = below(new URL(event.request.url).pathname, baseURL)
  try {
    const segments = path
      ?.slice(ENTRIES_API.length + 1)
      .split("/")
      .map(decodeURIComponent)
    return segments && segments.length <= most && segments.every((segment) => segment !== "") ? segments : undefined
  } catch {
    return undefined
  }
}

/**
 * `GET /api/_cms/<collection>` and `/<id>`: the entries a visitor may read of a collection the site made in the admin, or of an exposed
 * one of `content.config.ts` with `store: "db"`, asked with the query string of `GET /api/_content/<collection>`. One that not everyone
 * reads is answered `asCaller`, with no entries for who may not read it. Draft mode and a preview link change no answer.
 */
export function createEntriesApi({
  store,
  collections,
  baseURL,
  media,
}: EntriesApiOptions): (event: HamurEvent, asCaller?: AsCaller) => Promise<Response> {
  async function storedAs(event: HamurEvent, name: string): Promise<StoredCollection | undefined> {
    if (Object.hasOwn(store.collections, name)) {
      const own = store.collections[name]!
      return (own.store === "db" || own.mixed) && own.expose ? own : undefined
    }
    const made = (await collections(useSiteConfig(event).tenant)).find((collection) => collection.name === name)
    // An entry of a data collection may keep a path, whose access rule holds as it does for a page.
    return made && { type: "page", expose: true, store: "db", read: made.read }
  }
  return async (event: HamurEvent, asCaller: AsCaller = (_event, run) => run()): Promise<Response> => {
    const [name, id] = segmentsOf(event, baseURL) ?? []
    if (name === undefined) return answerMessage(404, "Not Found")
    if (name === MEDIA_NAME && id === undefined && media) return media(event)
    const collection = await storedAs(event, name)
    if (!collection) return answerMessage(404, `no collection ${JSON.stringify(name)} on this site`)
    readAsVisitor(event)
    const answered = async () => {
      const found = await answerExposed(
        { collections: { [name]: collection }, entries: store.entries },
        name,
        id === undefined
          ? () => restQuery(getQuery(event))
          : () => ({ where: [{ join: "AND", field: "id", operator: "=", value: id }], limit: 1 }),
        event,
      )
      if (id === undefined) return Response.json(found)
      const [entry] = found as ContentEntry[]
      return entry
        ? Response.json(entry)
        : answerMessage(404, `no entry ${JSON.stringify(id)} in collection ${JSON.stringify(name)} on this site`)
    }
    return isOpen(collection) ? answered() : asCaller(event, answered)
  }
}
