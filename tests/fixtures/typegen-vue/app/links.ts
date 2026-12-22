import {
  $fetch,
  resolveRoute,
  type DataOf,
  type FetchData,
  type HamurPublicRuntimeConfig,
  type HamurRuntimeConfig,
  type RouteLocation,
} from "hamur/app"
import type { reads } from "./pages/blog/[slug].vue"

export const toPost: RouteLocation = { name: "blog-slug", params: { slug: "hello" } }
export const toDocs: RouteLocation = { name: "docs-path", params: { path: ["guide", "intro"] }, hash: "top" }
export const toHome: RouteLocation = { name: "index" }

export async function postTitle(): Promise<string> {
  const post = await $fetch("/api/posts/1")
  return `${post.id}: ${post.title}`
}

export async function create(): Promise<boolean> {
  return (await $fetch("/api/posts", { method: "POST", body: { title: "new" } })).created
}

export const words = (data: DataOf<typeof reads>): number => data.post.words
export const apiBase = (config: HamurPublicRuntimeConfig): string => `${config.apiBase} ${config.features.join()}`
export const retries = (config: HamurRuntimeConfig): number => config.retries + config.public.features.length
export const label = (config: HamurPublicRuntimeConfig): string => `${config.theme.color} ${config.title}`

export const results = (data: FetchData<"/api/search">): string[] => data.results
export const dynamicPost = (data: FetchData<"/api/posts/1">): string => data.title
export const staticPost = (data: FetchData<"/api/posts/new">): boolean => data.draft
export const created = (data: FetchData<"/api/posts", "POST">): boolean => data.created
export const unknownRoute = (data: FetchData<"/not-a-route">): unknown => data

export const postHref: string = resolveRoute("blog-slug", { slug: "hello" }, { query: { page: 2 }, hash: "top" })
export const homeHref: string = resolveRoute("index")
export const docsHref: string = resolveRoute("docs-path", { path: ["guide", "intro"] })
