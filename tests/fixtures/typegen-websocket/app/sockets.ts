import { connectWebSocket } from "hamur/app"

export function sockets(): void {
  const chat = connectWebSocket("/api/chat")
  chat.send({ text: "x" })
  // @ts-expect-error the chat message has `text`, not `txt`
  chat.send({ txt: 1 })
  chat.on("message", (data) => {
    const text: string = data.text
    const at: number = data.at
    void [text, at]
  })
  // @ts-expect-error no socket route answers /api/nope
  connectWebSocket("/api/nope")
  const room = connectWebSocket("/ws/lobby")
  room.on("message", (data) => {
    const size: number = data.count
    void size
  })
  const plain = connectWebSocket("/ws/plain/1")
  plain.send("text")
  plain.on("message", (data) => {
    const frame: string | ArrayBuffer = data
    void frame
  })
  // @ts-expect-error a socket without schema sends frames, not objects
  plain.send({ text: "x" })
  const loose = connectWebSocket("/ws/a/b")
  loose.send("frame")
  // @ts-expect-error the build cannot read this websocket, so its client sends raw frames
  loose.send({ text: "x" })
  const path: string = "/anywhere"
  connectWebSocket(path).send("loose")
}
