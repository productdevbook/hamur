import { defineCachedFunction, revalidateTag } from "hamur/server"

export function createInstance(load: (slug: string) => Promise<string>) {
  const getTitle = defineCachedFunction(async (slug: string) => load(slug), {
    maxAge: 300,
    getKey: (slug) => slug,
    tags: ["posts"],
  })
  return { getTitle, publish: () => revalidateTag("posts") }
}
