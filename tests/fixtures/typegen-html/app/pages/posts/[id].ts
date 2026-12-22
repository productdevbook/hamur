import { getPost } from "#server"
import { param, read } from "hamur/app"

export const reads = { post: read(getPost, { id: param("id") }) }

export default function Post(): string {
  return "<h1>post</h1>"
}
