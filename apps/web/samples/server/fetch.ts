import { $fetch, FetchError } from "hamur/server"

export async function loadPost(slug: string) {
  try {
    return await $fetch<{ title: string }>(`/api/posts/${slug}`, { query: { draft: false } })
  } catch (error) {
    if (error instanceof FetchError) console.error(error.status, error.data)
    throw error
  }
}

export function createPost(title: string) {
  return $fetch<{ id: string }>("/api/posts", { method: "POST", body: { title }, timeout: 5000 })
}
