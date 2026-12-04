import { connectWebSocket, definePlugin } from "hamur/app"
import type { ChatLine } from "../../shared/chat.ts"

function parse(data: unknown): ChatLine | undefined {
  if (typeof data !== "string") return undefined
  try {
    const line = JSON.parse(data) as Partial<ChatLine>
    return typeof line.text === "string" && typeof line.at === "number" ? { text: line.text, at: line.at } : undefined
  } catch {
    return undefined
  }
}

export default definePlugin((app) => {
  app.hooks.hookOnce("app:mounted", () => {
    const client = connectWebSocket("/api/chat", { reconnect: true })
    const status = (text: string) => {
      const element = document.querySelector("[data-chat-status]")
      if (element) element.textContent = text
    }
    client.on("open", () => status("Connected"))
    client.on("close", () => status("Connecting"))
    client.on("message", (data) => {
      const line = parse(data)
      const list = document.querySelector("[data-chat-lines]")
      if (!line || !list) return
      const item = document.createElement("li")
      const time = document.createElement("time")
      time.dateTime = new Date(line.at).toISOString()
      time.textContent = new Date(line.at).toLocaleTimeString()
      item.append(time, " " + line.text)
      list.append(item)
      while (list.children.length > 100) list.firstElementChild?.remove()
    })
    document.addEventListener("submit", (event) => {
      const form = (event.target as Element).closest<HTMLFormElement>("[data-chat-form]")
      if (!form) return
      event.preventDefault()
      const input = form.elements.namedItem("text") as HTMLInputElement
      if (input.value.trim()) client.send(input.value)
      input.value = ""
    })
  })
})
