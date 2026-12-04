import { ContentRenderer, useContentPage } from "@hamur/content/html"

export default function Page(): string {
  const page = useContentPage("docs")
  return `<main>${page ? ContentRenderer({ value: page }) : ""}</main>`
}
