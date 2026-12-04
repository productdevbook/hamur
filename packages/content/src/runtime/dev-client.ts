import { $fetch } from "hamur/app"

/** `hamur dev`: a chunk or search index fetched from the dev index, so a refetch after `content:update` gets the new entries. */
export function devLoad<T>(path: string): () => Promise<{ default: T }> {
  return async () => ({ default: await $fetch<T>(path, { retry: 0 }) })
}
