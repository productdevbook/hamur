import { queryCollection } from "@hamur/content/query"
import { renderEntry } from "@hamur/content/render"

export async function postHtml(path: string): Promise<string | undefined> {
  const entry = await queryCollection("blog").path(path).first()
  return entry && (await renderEntry(entry)).html
}
