import { component$ } from "@qwik.dev/core"
import { Link, useFetch, useRoute } from "@hamur/adapter-qwik"

export default component$(() => {
  const route = useRoute()
  const item = useFetch<{ id: string; runs: number }>(`/api/items/${route.params.id}`)
  return (
    <main>
      <h1>Item {route.params.id}</h1>
      <p id="item">Item: {item.data ? `${item.data.id} run ${item.data.runs}` : item.status}</p>
      <button type="button" id="refresh-item" onClick$={() => item.refresh()}>
        Refresh item
      </button>
      <button type="button" id="clear-item" onClick$={() => item.clear()}>
        Clear item
      </button>
      <Link to="/items/2" id="item-two">
        Item two
      </Link>
    </main>
  )
})
