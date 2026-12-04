import { useHead, type HtmlProps } from "@hamur/adapter-html"

export default function DefaultLayout({ children }: HtmlProps): string {
  useHead({ title: "Layout", meta: [{ name: "description", content: "Conformance layout" }] })
  return `<div><header>Conformance</header>${children}</div>`
}
