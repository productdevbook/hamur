import { useData, useHead } from "@hamur/adapter-html"
import { escapeHtml } from "../utils/escape.ts"

interface Room {
  room: string
  messages: { name: string; text: string }[]
}

export default function Chat(): string {
  const { room, messages } = useData<Room>()
  useHead({ title: `Room ${room}`, script: [{ src: "/chat.js", defer: "", tagPosition: "bodyClose" }] })
  return `<main data-room="${escapeHtml(room)}">
  <h1>Room ${escapeHtml(room)}</h1>
  <p>Open <code>?room=name</code> to join another room.</p>
  <ul id="log">
    ${messages.map((message) => `<li><b>${escapeHtml(message.name)}</b>: ${escapeHtml(message.text)}</li>`).join("\n    ")}
  </ul>
  <form id="form">
    <input id="name" value="guest" maxlength="24" aria-label="Name">
    <input id="text" maxlength="500" aria-label="Message" autocomplete="off">
    <button>Send</button>
  </form>
</main>`
}
