import { ContentRenderer, useContentPage } from "@hamur/content/html"
import { escapeHtml } from "../../shared/html.ts"

export default function Page(): string {
  const page = useContentPage("pages")
  return `<main>${page ? `<h1>${escapeHtml(page.title ?? "")}</h1>${ContentRenderer({ value: page })}` : ""}</main>`
}
