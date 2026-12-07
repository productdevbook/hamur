import type { JSX } from "@solidjs/web"
import { useMarkdownPage } from "../index.ts"

export function Layout(props: { children?: JSX.Element }) {
  const page = useMarkdownPage()
  return (
    <div>
      {page()
        ?.toc.map((link) => link.text)
        .join("|") ?? "none"}
      {props.children}
    </div>
  )
}

export function Page() {
  const page = useMarkdownPage()
  return <p>{String(page()?.frontmatter.title ?? "none")}</p>
}
