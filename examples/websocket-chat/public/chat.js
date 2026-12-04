const room = document.querySelector("main").dataset.room
const log = document.getElementById("log")
const socket = new WebSocket(
  `${location.protocol === "https:" ? "wss:" : "ws:"}//${location.host}/api/chat/${encodeURIComponent(room)}`,
)

socket.addEventListener("message", (event) => {
  const { name, text, error } = JSON.parse(event.data)
  const item = document.createElement("li")
  if (error) item.textContent = error
  else {
    const who = document.createElement("b")
    who.textContent = name
    item.append(who, `: ${text}`)
  }
  log.append(item)
})

document.getElementById("form").addEventListener("submit", (event) => {
  event.preventDefault()
  const text = document.getElementById("text")
  socket.send(JSON.stringify({ name: document.getElementById("name").value, text: text.value }))
  text.value = ""
})
