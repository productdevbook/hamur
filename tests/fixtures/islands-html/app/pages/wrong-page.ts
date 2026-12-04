import { island } from "@hamur/adapter-html"
import Counter from "../islands/Counter.ts"

export default function WrongPage(): string {
  return island(Counter, { start: 0, label: "x" })
}
