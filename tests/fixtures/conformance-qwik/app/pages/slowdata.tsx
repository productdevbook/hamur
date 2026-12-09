import { component$ } from "@qwik.dev/core"
import { Link, useFetch, useNavigation } from "@hamur/adapter-qwik"

export default component$(() => {
  const fetched = useFetch<{ v: string }>("/api/slowdata")
  const navigation = useNavigation()
  return (
    <main>
      <h1>Slow</h1>
      <p>{`Slow: ${fetched.data?.v ?? "loading"}`}</p>
      <p>{`Navigation: ${navigation.state}`}</p>
      <Link to="/about">About</Link>
      <div style={{ height: "1500px" }} />
      <div id="s2">S2</div>
      <div style={{ height: "3000px" }} />
    </main>
  )
})
