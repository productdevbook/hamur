import { useRoute } from "@hamur/adapter-react"

export default function Child() {
  const route = useRoute()
  return (
    <>
      <p>Child</p>
      <p>{`Matched: ${route.matched.map((match) => `${match.name}:${match.path}`).join(",")}`}</p>
      <pre>{JSON.stringify(route.matched)}</pre>
    </>
  )
}
