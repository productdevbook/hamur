import { useId } from "@hamur/adapter-preact"

export default function IdsPage() {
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
}
