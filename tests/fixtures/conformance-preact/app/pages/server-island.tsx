import { ServerIsland } from "@hamur/adapter-preact"

export default function K70ServerIsland() {
  return (
    <article>
      <h1>K70 server island</h1>
      <ServerIsland name="User" props={{ id: 1 }} fallback={<p id="k70-user-fallback">K70 user loading</p>} />
    </article>
  )
}
