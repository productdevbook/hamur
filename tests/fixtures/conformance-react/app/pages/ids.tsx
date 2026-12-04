import { useId } from "@hamur/adapter-react"

export default function IdsPage() {
  const id = useId()
  const other = useId()
  return (
    <main>
      <h1>Ids</h1>
      <label htmlFor={id}>Name</label>
      <input id={id} />
      <label htmlFor={other}>Email</label>
      <input id={other} />
    </main>
  )
}
