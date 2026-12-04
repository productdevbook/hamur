import { ClientOnly, DevOnly } from "@hamur/adapter-html"

export default function ClientPartsPage(): string {
  return `<main><h1>Client parts</h1>${ClientOnly(() => "<p>client-children</p>", { fallback: "<p>client-fallback</p>" })}${DevOnly(() => "<p>DEVONLY_MARKER_C610</p>", { fallback: "<p>dev-fallback</p>" })}</main>`
}
