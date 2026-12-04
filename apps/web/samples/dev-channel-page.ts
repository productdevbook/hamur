import { definePlugin, onDevEvent, sendDevEvent } from "hamur/app"

export default definePlugin(() => {
  onDevEvent("notes:update", ({ file }) => {
    document.body.dataset.content = file
  })
  onDevEvent("content:pong", ({ at }) => {
    document.body.dataset.rtt = String(Date.now() - at)
  })
  document.addEventListener("click", () => sendDevEvent("content:ping", { at: Date.now() }))
})
