import type { DomProps } from "../adapter/render.ts"

export default function ErrorPage({ error }: DomProps): string {
  return `<main><h1>Conformance error page</h1><p>${error?.status} ${error?.message}</p></main>`
}
