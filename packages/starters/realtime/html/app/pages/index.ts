import { useHead } from "@hamur/adapter-html"
import { MAX_TEXT } from "../../shared/chat.ts"

export default function Chat(): string {
  useHead({ title: "Chat" })
  return `<main>
  <h1>{{name}}</h1>
  <p><span data-chat-status>Connecting</span>. Open this page in two tabs and write in one.</p>
  <ul data-chat-lines></ul>
  <form data-chat-form>
    <input name="text" placeholder="Say something" maxlength="${MAX_TEXT}">
    <button type="submit">Send</button>
  </form>
</main>`
}
