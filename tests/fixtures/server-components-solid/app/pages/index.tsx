import Highlight from "#app/components/Highlight.server.tsx"

export default function Home() {
  return (
    <main>
      <h1>Home</h1>
      <Highlight code="const a = 1" lang="ts" />
    </main>
  )
}
