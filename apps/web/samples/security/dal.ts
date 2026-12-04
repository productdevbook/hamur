import "hamur/server-only"
import { requireUserSession } from "@hamur/auth/server"
import { createError, taint, type HamurEvent } from "hamur/server"
import { db, type PostRow } from "./db.ts"

export interface PostDTO {
  id: string
  title: string
  body: string
  mine: boolean
}

export interface AccountDTO {
  id: string
  name: string
  email: string
}

const toPostDTO = (row: PostRow, userId: string): PostDTO => ({
  id: row.id,
  title: row.title,
  body: row.body,
  mine: row.authorId === userId,
})

export async function getPost(event: HamurEvent, id: string): Promise<PostDTO> {
  const { user } = await requireUserSession(event)
  const row = await db.posts.get(id)
  if (!row || (row.draft && row.authorId !== user.id && user.role !== "admin"))
    throw createError({ status: 404, message: "Post not found" })
  taint(row, "post row")
  return toPostDTO(row, user.id)
}

export async function listMyPosts(event: HamurEvent): Promise<PostDTO[]> {
  const { user } = await requireUserSession(event)
  return (await db.posts.byAuthor(user.id)).map((row) => toPostDTO(row, user.id))
}

export async function getAccount(event: HamurEvent): Promise<AccountDTO> {
  const { user } = await requireUserSession(event)
  const row = await db.accounts.get(user.id)
  if (!row) throw createError({ status: 404, message: "Account not found" })
  taint(row.passwordHash, "password hash")
  taint(row.apiToken, "API token")
  return { id: row.id, name: row.name, email: row.email }
}
