import type { DomProps } from "../../adapter/render.ts"

export default function DefaultLayout({ children }: DomProps): string {
  return `<div><header>Conformance</header>${children}</div>`
}
