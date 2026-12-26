import { $fetch, FetchError, createFetch } from "hamur/app"
import type { FetchOptions } from "hamur/app"

const options: FetchOptions = { query: { page: 2 }, retry: 1, timeout: 4000 }

export async function loadPosts() {
  try {
    return await $fetch<Array<{ title: string }>>("/api/posts", options)
  } catch (error) {
    if (error instanceof FetchError) return { status: error.status, url: error.url }
    throw error
  }
}

const api = createFetch()
export const created = () =>
  api.raw<{ id: string }>("https://api.example.com/posts", { method: "POST", body: { title: "Hi" } })

const text = $fetch.create({ responseType: "text" })
export const loadFeed = () => text("/feed.xml")
