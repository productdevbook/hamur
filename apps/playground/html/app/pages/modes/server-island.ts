import { serverIsland } from "@hamur/adapter-html"

export default function Page(): string {
  return `<main><h1>Server island</h1>${serverIsland("Cart", {}, { fallback: "<p>Loading your cart</p>" })}</main>`
}
