import { useMarkdownPage, type HtmlProps } from "@hamur/adapter-html"

export default function TocLayout({ children }: HtmlProps): string {
  const page = useMarkdownPage()
  return `<div><header>Toc layout</header><p>Frontmatter title: ${page?.frontmatter.title}</p><p>Toc: ${page?.toc.map((link) => link.text).join("|")}</p>${children}</div>`
}
