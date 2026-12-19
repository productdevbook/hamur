import { ContentRenderer, useContentPage } from "@hamur/content/html"
import Callout from "./app/components/content/Callout.ts"

export default function Page(): string {
  const post = useContentPage("posts")
  return `<main>${post ? ContentRenderer({ value: post, components: { callout: Callout } }) : ""}</main>`
}
