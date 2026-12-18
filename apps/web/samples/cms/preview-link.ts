import { signURL } from "hamur/server"

export const previewOfPost = (tenant: string, id: string, path: string): Promise<string> =>
  signURL(path, { ttl: 86_400, purpose: `cms-preview:${tenant}:posts/${id}` })
