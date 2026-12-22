import { island } from "@hamur/adapter-html"
import Counter from "../islands/Counter.ts"

export default function Home(): string {
  return `<h1>Home</h1>${island(Counter, {})}`
}
