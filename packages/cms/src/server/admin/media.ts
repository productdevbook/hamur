import type { Database } from "@hamur/db"
import { createError, type HamurEvent } from "hamur/server"
import {
  cancelUpload,
  completeUpload,
  deleteMedia,
  editMedia,
  listMedia,
  mediaFolders,
  mediaQuery,
  mediaUses,
  readMedia,
  replaceMedia,
  reserveUpload,
  restoreMedia,
  trashMedia,
  type AdminMedia,
  type MediaSite,
  type MediaUse,
} from "../media.ts"
import { allow, allowsEach } from "./access.ts"
import type { AdminDeps } from "./types.ts"
import { answerMessage } from "./write.ts"

/** `GET media/<id>`: the file and where it is used. */
export interface AdminMediaFile extends AdminMedia {
  /** The entries that name it and the user may read, of the first 50. */
  usedBy: MediaUse[]
}

const answer = (value: unknown, status = 200) =>
  Response.json(value, { status, headers: { "cache-control": "private, no-store" } })

const bad = (message: string) => createError({ status: 400, message })

/** `media`, `media/folders`, `media/<id>` and its actions: `Cms::media` on the site to list and upload, on the file to change it. */
export async function media(
  event: HamurEvent,
  deps: AdminDeps,
  { db, tenant, user }: { db: Database; tenant: string; user: string },
  [id, action, ...more]: (string | undefined)[],
  body: Record<string, unknown>,
): Promise<Response> {
  if (!deps.media || more.some((part) => part !== undefined)) return answerMessage(404, "Not Found")
  const { method } = event.request
  const site: MediaSite = {
    db,
    tenant,
    user,
    ...deps.media(),
    ...(deps.announce ? { announce: deps.announce } : {}),
  }
  if (id === undefined || action === "complete" || action === "cancel" || method === "GET") {
    await allow(event, tenant, "Cms::media")
    if (id === undefined && method === "GET") return answer(await listMedia(site, mediaQuery(event.url.searchParams)))
    if (id === undefined && method === "POST") {
      if (typeof body.replaces === "string") await allow(event, tenant, "Cms::media", { media: body.replaces })
      return answer(await reserveUpload(site, body), 201)
    }
    if (id === undefined || (action !== undefined && method === "GET")) return answerMessage(404, "Not Found")
    if (method === "POST" && action === "cancel") {
      await cancelUpload(site, id)
      return answer({ id })
    }
    if (method === "POST") return answer(await completeUpload(site, id))
    if (method !== "GET") return answerMessage(404, "Not Found")
    if (id === "folders") return answer({ folders: await mediaFolders(site) })
    const file = await readMedia(site, id)
    const uses = await mediaUses(site, id)
    const readable = uses.length ? await allowsEach(event, tenant, "Cms::readDrafts", uses) : []
    return answer({ ...file, usedBy: uses.filter((_, index) => readable[index]) } satisfies AdminMediaFile)
  }
  const known =
    action === undefined
      ? method === "PATCH" || method === "DELETE"
      : method === "POST" && ["replace", "restore", "delete"].includes(action)
  if (!known) return answerMessage(404, "Not Found")
  await allow(event, tenant, "Cms::media", { media: id })
  const confirm = body.confirm === true
  if (method === "PATCH") return answer(await editMedia(site, id, body))
  if (method === "DELETE") return answer(await trashMedia(site, id, confirm))
  if (action === "restore") return answer(await restoreMedia(site, id))
  if (action === "delete") {
    await deleteMedia(site, id, confirm)
    return answer({ id })
  }
  const { upload, version } = body
  if (typeof upload !== "string") throw bad("upload must be the id of the upload that takes the file's place")
  if (typeof version !== "number" || !Number.isSafeInteger(version) || version < 1)
    throw bad(`version must be the version of the file you opened, an integer (got ${JSON.stringify(version)})`)
  return answer(await replaceMedia(site, id, { upload, version }))
}
