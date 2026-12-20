import { createError, getQuery, noStore, type HamurEvent } from "hamur/server"
import { isCacheFork, leaveCache } from "hamur/server/internal"
import { restQuery } from "@hamur/content/db"
import { adminAccess, NOT_A_MEMBER } from "./admin/access.ts"
import {
  answer,
  answerRefusal,
  bad,
  bodyOf,
  ENTRY_ACTIONS,
  entryChanges,
  openCollection,
  shown,
  type EntryAction,
} from "./admin/api.ts"
import { media } from "./admin/media.ts"
import type { AdminDeps } from "./admin/types.ts"
import { answerMessage, refuseType, refuseWrite } from "./admin/write.ts"
import type { CollectionReader } from "./collections.ts"
import { listDrafts, readDraft, type DraftSource } from "./draft-entries.ts"
import { segmentsOf, type AsCaller } from "./entries-api.ts"
import { MEDIA_NAME } from "./media-url.ts"
import { usesToken } from "./request.ts"
import { refuseSuspended, writeDeps } from "./site-writes.ts"

export interface ContentApiOptions {
  /** The admin's, with the user of a session or of an access token. */
  deps: AdminDeps
  /** The answer of a `GET` that does not ask for drafts; that of a collection which not everyone reads is run by `asCaller`. */
  visitor(event: HamurEvent, asCaller: AsCaller): Promise<Response>
  /** `run` as the user of the request's access token; throws its 401. `undefined` in an app without tokens, where each one is the 401. */
  asToken: ((event: HamurEvent, run: () => Promise<Response>) => Promise<Response>) | undefined
  /** `app.baseURL`. */
  baseURL: string
  /** The collections a site made in the admin. */
  collections: CollectionReader
  /** The `order` of a collection of `content.config.ts`. */
  orderOf(collection: string): DraftSource["order"]
  /** The most values one statement binds. */
  maxValues?(): number | undefined
}

/** The id of the request's user, a member of its site; throws the 401 or the 403 of anyone else. */
export async function memberOf(event: HamurEvent, deps: AdminDeps): Promise<string> {
  const access = await adminAccess(deps.db(), deps.tenant(event), await deps.user(event))
  if (access.state === "signed-out") throw createError({ status: 401, message: "Unauthorized" })
  if (access.state === "outsider") throw createError({ status: 403, message: NOT_A_MEMBER })
  return access.user
}

/** Whether the query parameter `name` is `1`; the 400 of any other value. */
function asked(event: HamurEvent, name: "drafts" | "purge"): boolean {
  const value = getQuery(event)[name]
  if (value === undefined) return false
  if (value !== "1") throw bad(`${name} must be 1 (got ${shown(value)})`)
  return true
}

/** The `POST` actions on an upload to the media library, which take no body. */
const UPLOAD_ACTIONS = ["complete", "cancel"]

/** The 409 of a site that made its collection before the library took the name. */
const UNDER_THE_LIBRARY =
  'collection "media" of this site is at the address of the media library; make it again under another name'

/** Whether a request below `media` is none the library answers, so it was meant for a collection of that name. */
const asksCollection = ({ url }: HamurEvent, reads: boolean, [, id, action]: readonly (string | undefined)[]) =>
  reads ? id !== undefined || !url.searchParams.has("id") : id !== undefined && !UPLOAD_ACTIONS.includes(action ?? "")

/**
 * `/api/_cms/**`. A `GET` answers what the caller may read of the published entries, whom it asks for only where not everyone reads the
 * collection; its access token is read there alone. `?drafts=1` and the writes act as the access token's user, or without one as
 * the session's, a member of the request's site whom the policies `allow`; a token is never answered as the session beside it. `media` is the
 * media library: its files for a visitor, and the uploads.
 */
export function createContentApi({
  deps,
  visitor,
  asToken,
  baseURL,
  collections,
  orderOf,
  maxValues,
}: ContentApiOptions) {
  const isUnderLibrary = async (event: HamurEvent) =>
    (await collections(deps.tenant(event))).some(({ name }) => name === MEDIA_NAME)

  async function drafts(event: HamurEvent, collection: string, id: string | undefined): Promise<Response> {
    const { edited, writer } = await openCollection(event, deps, await memberOf(event, deps), collection)
    const [order, most] = [orderOf(collection), maxValues?.()]
    const source: DraftSource = {
      db: writer.db,
      tenant: writer.tenant,
      collection,
      type: edited.type,
      ...(order ? { order } : {}),
      ...(edited.mixed ? { files: await deps.mixed!.files(collection) } : {}),
      ...(most === undefined ? {} : { maxValues: most }),
    }
    if (id === undefined)
      return answer(
        await listDrafts(event, source, () => {
          const { drafts: _, ...query } = getQuery(event)
          return restQuery(query)
        }),
      )
    const found = await readDraft(event, source, id)
    return found
      ? answer(found)
      : answerMessage(404, `no entry ${shown(id)} in collection ${shown(collection)} on this site`)
  }

  async function change(event: HamurEvent, [collection, id, action]: [string, string?, string?]): Promise<Response> {
    const { method } = event.request
    const user = await memberOf(event, deps)
    await refuseSuspended(event, deps)
    const own = writeDeps(event, deps)
    if (collection === MEDIA_NAME) {
      const site = { db: own.db(), tenant: own.tenant(event), user }
      const body: Record<string, unknown> = id === undefined ? await bodyOf(event) : {}
      if ("data" in body && (await isUnderLibrary(event))) return answerMessage(409, UNDER_THE_LIBRARY)
      return media(event, own, site, [id, action], body)
    }
    const body = await bodyOf(event)
    const open = await openCollection(event, own, user, collection)
    if (id === undefined) return answer(await entryChanges.create(open, body), 201)
    if (action !== undefined) return answer(await entryChanges[action as EntryAction](open, id, body))
    if (method === "PATCH") return answer({ version: (await entryChanges.update(open, id, body)).version })
    return answer(await entryChanges[asked(event, "purge") ? "purge" : "trash"](open, id, body))
  }

  /** A request that fills a cache leaves it first, as a token never fills one; the fork it leaves behind answers nobody. */
  const asCaller: AsCaller = async (event, run) => {
    leaveCache(event, "read a collection that not everyone reads")
    if (!usesToken(event) || isCacheFork(event)) return run()
    try {
      if (!asToken) throw createError({ status: 401, message: "Unauthorized" })
      return await asToken(event, run)
    } catch (error) {
      return answerRefusal(error)
    }
  }

  const isWrite = (method: string, [name, id, action]: readonly string[]) => {
    if (id === undefined) return method === "POST"
    if (action === undefined) return name !== MEDIA_NAME && (method === "PATCH" || method === "DELETE")
    const actions: readonly string[] = name === MEDIA_NAME ? UPLOAD_ACTIONS : ENTRY_ACTIONS
    return method === "POST" && actions.includes(action)
  }

  return async (event: HamurEvent): Promise<Response> => {
    const segments = segmentsOf(event, baseURL, 3) as [string, string?, string?] | undefined
    const { method } = event.request
    const reads = (method === "GET" || method === "HEAD") && segments !== undefined && segments.length < 3
    const isMedia = segments?.[0] === MEDIA_NAME
    if (isMedia && asksCollection(event, reads, segments) && (await isUnderLibrary(event)))
      return answerMessage(409, UNDER_THE_LIBRARY)
    if (!segments || !(reads || isWrite(method, segments as string[]))) return answerMessage(404, "Not Found")
    if (reads && (isMedia || !event.url.searchParams.has("drafts"))) return visitor(event, asCaller)
    const token = usesToken(event)
    try {
      if (reads) {
        noStore(event)
        asked(event, "drafts")
      } else {
        const isBodiless = isMedia && segments.length === 3
        const refusal = token ? (isBodiless ? undefined : refuseType(event)) : refuseWrite(event)
        if (refusal) return refusal
      }
      const run = () => (reads ? drafts(event, segments[0], segments[1]) : change(event, segments))
      if (!token) return await run()
      if (!asToken) throw createError({ status: 401, message: "Unauthorized" })
      return await asToken(event, run)
    } catch (error) {
      return answerRefusal(error)
    }
  }
}
