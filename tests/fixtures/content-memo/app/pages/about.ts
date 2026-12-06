import { card, sentence } from "../utils/shared.ts"

export default function About(): string {
  return `<main><h1>About</h1>${card("MEMO-EDIT:0", sentence(2, 24))}</main>`
}
