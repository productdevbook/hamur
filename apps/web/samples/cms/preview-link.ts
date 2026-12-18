import { signURL } from "hamur/server"

export function previewOfPost(tenant: string, id: string, path: string): Promise<string> {
  const entry = `posts/${id}`
  return signURL(`${path}?cms-preview=${encodeURIComponent(entry)}`, {
    ttl: 86_400,
    purpose: `cms-preview:${tenant}:${entry}`,
  })
}
