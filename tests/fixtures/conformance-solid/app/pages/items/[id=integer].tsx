import { useRoute } from "@hamur/adapter-solid"

export default function K63Integer() {
  const route = useRoute()
  return (
    <main>
      <h1>K63 integer item</h1>
      <p>{`K63 id: ${String(route().params.id)}`}</p>
    </main>
  )
}
