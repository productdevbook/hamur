import { component$ } from "@qwik.dev/core"
import { useId } from "@hamur/adapter-qwik"

export default component$(() => {
  const id = useId()
  const other = useId()
  return (
    <main>
      <h1>Ids</h1>
      <label for={id}>Name</label>
      <input id={id} />
      <label for={other}>Email</label>
      <input id={other} />
    </main>
  )
})
