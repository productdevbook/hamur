import { useRoute } from "@hamur/adapter-solid"

export default function Child() {
  const route = useRoute()
  return (
    <>
      <h2>Child</h2>
      <p>{`Matched: ${route()
        .matched.map((match) => `${match.name}:${match.path}`)
        .join(",")}`}</p>
      <pre>{JSON.stringify(route().matched)}</pre>
    </>
  )
}
