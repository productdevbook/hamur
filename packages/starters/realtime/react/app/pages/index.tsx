import { useEffect, useRef, useState, type FormEvent } from "react"
import { useHead } from "@hamur/adapter-react"
import { connectWebSocket, type WebSocketClient } from "hamur/app"
import { MAX_TEXT, type ChatLine } from "../../shared/chat.ts"

function parse(data: unknown): ChatLine | undefined {
  if (typeof data !== "string") return undefined
  try {
    const line = JSON.parse(data) as Partial<ChatLine>
    return typeof line.text === "string" && typeof line.at === "number" ? { text: line.text, at: line.at } : undefined
  } catch {
    return undefined
  }
}

export default function Chat() {
  const [lines, setLines] = useState<ChatLine[]>([])
  const [text, setText] = useState("")
  const [online, setOnline] = useState(false)
  const socket = useRef<WebSocketClient<"/api/chat"> | null>(null)
  useHead({ title: "Chat" })

  useEffect(() => {
    const client = connectWebSocket("/api/chat", { reconnect: true })
    client.on("open", () => setOnline(true))
    client.on("close", () => setOnline(false))
    client.on("message", (data) => {
      const line = parse(data)
      if (line) setLines((current) => [...current.slice(-99), line])
    })
    socket.current = client
    return () => client.close(1000, "page left")
  }, [])

  function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!text.trim()) return
    socket.current?.send(text)
    setText("")
  }

  return (
    <main>
      <h1>{"{{name}}"}</h1>
      <p>{online ? "Connected" : "Connecting"}. Open this page in two tabs and write in one.</p>
      <ul>
        {lines.map((line, index) => (
          <li key={line.at + ":" + index}>
            <time dateTime={new Date(line.at).toISOString()}>{new Date(line.at).toLocaleTimeString()}</time> {line.text}
          </li>
        ))}
      </ul>
      <form onSubmit={send}>
        <input
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder="Say something"
          maxLength={MAX_TEXT}
        />
        <button type="submit">Send</button>
      </form>
    </main>
  )
}
