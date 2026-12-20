import { createError, type HamurEvent } from "hamur/server"
import {
  COMMENT_STATUSES,
  commentsRoom,
  deleteComments,
  listComments,
  markComment,
  type CommentSite,
  type CommentStatus,
} from "../comments.ts"
import { allow } from "./access.ts"
import { answerMessage } from "./write.ts"

const answer = (value: unknown) => Response.json(value, { headers: { "cache-control": "private, no-store" } })

function statusOf(value: unknown): CommentStatus {
  if (!COMMENT_STATUSES.includes(value as CommentStatus))
    throw createError({
      status: 400,
      message: `status must be "pending", "approved" or "spam" (got ${JSON.stringify(value)})`,
    })
  return value as CommentStatus
}

/** `comments` and `comments/<id>`: the comments of the site, for who may read what visitors send with its forms. */
export async function comments(
  event: HamurEvent,
  { user, ...site }: CommentSite & { user: string },
  id: string | undefined,
  body: Record<string, unknown>,
): Promise<Response> {
  const { method } = event.request
  await allow(event, site.tenant, "Cms::collections")
  if (id !== undefined) {
    if (method === "PATCH") return answer(await markComment(site, id, statusOf(body.status)))
    if (method === "DELETE") {
      const deleted = await deleteComments(site, user, { id })
      return answer({ ...deleted, room: await commentsRoom(site) })
    }
    return answerMessage(404, "Not Found")
  }
  if (method === "GET") {
    const { searchParams } = new URL(event.request.url)
    const [status, name, user, cursor] = ["status", "name", "user", "cursor"].map((key) => searchParams.get(key))
    const page = await listComments(site, {
      ...(status ? { status: statusOf(status) } : {}),
      ...(name ? { name } : {}),
      ...(user ? { user } : {}),
      ...(cursor ? { cursor } : {}),
    })
    return answer({ ...page, room: await commentsRoom(site) })
  }
  if (method !== "DELETE") return answerMessage(404, "Not Found")
  const { status, name, user: sender } = body
  if (name !== undefined && (typeof name !== "string" || name === ""))
    throw createError({ status: 400, message: `name must be the name a comment shows (got ${JSON.stringify(name)})` })
  if (sender !== undefined && (typeof sender !== "string" || sender === ""))
    throw createError({ status: 400, message: `user must be the id of an account (got ${JSON.stringify(sender)})` })
  // A body without a status could be a mistake, and it would delete every comment.
  const filter = {
    ...(status === "all" ? {} : { status: statusOf(status) }),
    ...(name === undefined ? {} : { name }),
    ...(sender === undefined ? {} : { user: sender }),
  }
  return answer(await deleteComments(site, user, filter))
}
