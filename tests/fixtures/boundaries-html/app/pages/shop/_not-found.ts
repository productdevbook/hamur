import { useError } from "@hamur/adapter-html"

export default function ShopNotFound(): string {
  return `<h2>Shop not found ${useError()?.status}</h2>`
}
