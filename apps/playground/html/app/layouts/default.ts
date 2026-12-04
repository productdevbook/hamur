import { useHead, type HtmlProps } from "@hamur/adapter-html"

export default function DefaultLayout({ children }: HtmlProps): string {
  useHead({ title: "Layout" })
  return `<div><header>Layout</header>${children}</div>`
}
