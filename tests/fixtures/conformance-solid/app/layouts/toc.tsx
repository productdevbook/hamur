import { useMarkdownPage } from "@hamur/adapter-solid"
import type { JSX } from "@solidjs/web"

export default function TocLayout(props: { children?: JSX.Element }) {
  const page = useMarkdownPage()
  return (
    <div>
      <header>Toc layout</header>
      <p>{`Frontmatter title: ${page()?.frontmatter.title}`}</p>
      <p>{`Toc: ${page()
        ?.toc.map((link) => link.text)
        .join("|")}`}</p>
      {props.children}
    </div>
  )
}
