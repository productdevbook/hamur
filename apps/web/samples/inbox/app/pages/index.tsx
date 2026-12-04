import { useAsyncData } from "@hamur/adapter-react"
import { useEffect } from "react"
import { inbox, markRead, notificationEvents } from "#server"

export default function Notifications() {
  const list = useAsyncData(inbox)
  const live = useAsyncData(notificationEvents)

  useEffect(() => {
    if (live.data) void list.refresh()
  }, [live.data])

  async function readAll() {
    await markRead({ ids: "all" })
    await list.refresh()
  }

  return (
    <main>
      <h1>Notifications</h1>
      <button type="button" onClick={() => void readAll()}>
        Mark all as read
      </button>
      <ul>
        {list.data?.items.map((item) => (
          <li key={item.id} style={{ fontWeight: item.readAt === null ? "bold" : "normal" }}>
            {(item.data as { title: string }).title}
          </li>
        ))}
      </ul>
    </main>
  )
}
