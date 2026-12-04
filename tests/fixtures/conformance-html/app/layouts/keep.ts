import { ErrorBoundary, type HtmlProps } from "@hamur/adapter-html"

export default function KeepLayout({ children }: HtmlProps): string {
  const inner = ErrorBoundary({
    children: () => children ?? "",
    fallback: ({ error }) => `<p>Layout caught: ${error instanceof Error ? error.message : String(error)}</p>`,
  })
  return `<div><header>Keep layout</header>${inner}</div>`
}
