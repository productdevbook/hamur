import { loadShopId } from "#server"
import { read } from "hamur/app"

export const reads = { shopId: read(loadShopId) }

export default function Product(): string {
  return "<h1>Product</h1>"
}
