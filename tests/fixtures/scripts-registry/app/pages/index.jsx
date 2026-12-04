import { useScript } from "@hamur/scripts/react"

export default function Home() {
  const local = useScript("/local.js", { trigger: "manual" })
  return (
    <main>
      <h1>Registry</h1>
      <p>{local.status}</p>
    </main>
  )
}
