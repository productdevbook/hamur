import { island } from "@hamur/adapter-html"
import Counter from "../islands/Counter.ts"
import "../assets/page.css"

export default function Home(): string {
  return `<h1>ALONE_HOME</h1>${island(Counter, { label: "Likes" })}`
}
