import { Link, useRoute } from "@hamur/adapter-react"

export const meta = { layout: false, section: "home", ssr: true }

export default function Home() {
  const route = useRoute()
  return (
    <main>
      <h1>Meta home</h1>
      <p id="meta">{JSON.stringify(route.meta)}</p>
      <Link to="/guide/intro">Guide</Link>
    </main>
  )
}
