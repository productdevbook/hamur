import { loadShopId } from "#server"
import { read } from "@hamur/adapter-preact"

export const reads = { shopId: read(loadShopId) }

export default function K61Product() {
  return <h1>K61 product</h1>
}
