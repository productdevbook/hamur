import { ContentRenderer, useContentPage } from "@hamur/content/html"

export default function Post(): string {
  const post = useContentPage("posts")
  return `<main>${post ? ContentRenderer({ value: post }) : ""}</main>`
}
