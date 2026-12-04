import { useRoute } from "@hamur/adapter-solid"

export default function K63Slug() {
  const route = useRoute()
  return (
    <main>
      <h1>K63 slug item</h1>
      <p>{`K63 slug: ${String(route().params.slug)}`}</p>
    </main>
  )
}
