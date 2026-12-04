import { useRoute } from "@hamur/adapter-react"

export default function Settings() {
  const route = useRoute()
  return (
    <main>
      <h1>Settings</h1>
      <p>{`Groups: ${route.groups.join(",")}`}</p>
      <p>{`Matched: ${route.matched.map((match) => `${match.name}:${match.path}`).join(",")}`}</p>
      <pre>{JSON.stringify(route.matched.map((match) => match.groups ?? null))}</pre>
    </main>
  )
}
