import { component$ } from "@qwik.dev/core"
import { MarkdownRenderer } from "@hamur/adapter-qwik/markdown"
import "./document.css"

export default component$(() => (
  <main class="document">{MarkdownRenderer({ value: ["root", {}, ["direct", {}, "Direct text"]] })}</main>
))
