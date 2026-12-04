import type { HtmlProps } from "@hamur/adapter-html"

export default function GuestLayout({ children, collapsed }: HtmlProps): string {
  return `<div><header>Guest layout</header><p>Collapsed ${String(collapsed)}</p>${children}</div>`
}
