import { useError } from "@hamur/adapter-html"

export default function K61ShopNotFound(): string {
  return `<h2>K61 shop not found ${useError()?.status}</h2>`
}
