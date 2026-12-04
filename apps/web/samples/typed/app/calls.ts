import { $fetch, isHamurError, type JsonSerialized, type RouteInput, type Serialized } from "hamur/app"
import { createPost, getPost } from "#server"

export type PostInput = RouteInput<"/api/posts", "POST">

export async function publish(title: string) {
  const created = await $fetch("/api/posts", { method: "POST", body: { title } })
  return created.id
}

export async function over(id: string) {
  const post = await $fetch("/api/posts/1")
  const same: JsonSerialized<{ publishedAt: Date }> = { publishedAt: post.publishedAt }
  const fromStub: Serialized<{ publishedAt: Date }> = await getPost({ id })
  return [same, fromStub]
}

export async function tryCreate(title: string) {
  try {
    return await createPost({ title, draft: false })
  } catch (error) {
    if (isHamurError(error, 409, createPost)) return error.data?.existing
    throw error
  }
}
