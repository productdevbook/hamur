import { useAsyncData, useFetch } from "@hamur/adapter-react"
import type { UseAsyncDataOptions, UseAsyncDataResult } from "@hamur/adapter-react"

const options: UseAsyncDataOptions<string[]> & { default: () => string[] } = { default: () => [], lazy: true }

export default function Panels({ id }: { id: string }) {
  const tags: UseAsyncDataResult<string[], string[]> = useAsyncData("tags", async () => ["a", "b"], options)
  const user = useFetch<{ name: string }>(`/api/users/${id}`, { watch: [id], query: { full: 1 } })
  return (
    <div>
      <p>{tags.data?.join(", ")}</p>
      <p>{user.status === "success" ? user.data?.name : user.status}</p>
      <button type="button" onClick={() => void user.refresh()}>
        Reload
      </button>
    </div>
  )
}
