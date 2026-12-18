import { signURL } from "hamur/server"

export function previewOfPost(tenant: string, id: string, path: string): Promise<string> {
  const entry = `posts/${id}`
  const url = new URL(path, "http://localhost")
  url.searchParams.set("cms-preview", entry)
  return signURL(`${url.pathname}${url.search}`, {
    ttl: 86_400,
    purpose: `cms-preview:${tenant}:${entry}`,
  })
}
