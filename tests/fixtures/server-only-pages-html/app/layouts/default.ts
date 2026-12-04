import type { HtmlProps } from "@hamur/adapter-html"

export default function Counter({ children }: HtmlProps): string {
  return `<section><button type="button" id="layout-count">Layout count 0</button>${children}</section>`
}
