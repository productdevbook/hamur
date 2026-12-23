import { loadShopId } from "#server"
import { read } from "@hamur/adapter-html"

export const reads = { shopId: read(loadShopId) }

export default function K61Product(): string {
  return `<h1>K61 product</h1>`
}
