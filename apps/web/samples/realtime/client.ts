import { connectWebSocket, syncedState } from "hamur/app"

export function openFeed(): () => void {
  const feed = connectWebSocket("/api/feed?token=abc", { protocols: "feed-v1", reconnect: true })
  feed.on("open", () => feed.send("hello"))
  feed.on("message", (data) => console.log(data))
  feed.on("close", (code, reason) => console.log("closed", code, reason, feed.status))
  return () => feed.close(1000, "done")
}

export function watchCount(): () => void {
  const count = syncedState("count", 0, { room: "lobby" })
  const stop = count.subscribe((value) => console.log("count is", value, count.connected, count.error))
  count.set(count.get() + 1)
  return stop
}
