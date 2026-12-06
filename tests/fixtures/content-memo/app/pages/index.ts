import { card, sentence } from "../utils/shared.ts"

export default function Home(): string {
  return `<main><h1>Home</h1>${card("Shared", sentence(1, 12))}</main>`
}
