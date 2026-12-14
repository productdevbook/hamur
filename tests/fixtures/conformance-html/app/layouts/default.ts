import { useError, useHead, type HtmlProps } from "@hamur/adapter-html"

export default function DefaultLayout({ children }: HtmlProps): string {
  useHead({ title: "Layout", meta: [{ name: "description", content: "Conformance layout" }] })
  const error = useError()
  return `<div><header>Conformance</header>${error ? `<p>K61 layout error ${error.status}</p>` : ""}${children}</div>`
}
