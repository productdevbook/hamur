import { Island } from "@hamur/adapter-react"
import Counter from "../islands/Counter.tsx"

export default function Home() {
  return (
    <main>
      <h1>Home APP_HYDRATE_HOME</h1>
      <Island component={Counter} props={{}} />
      <a href="/text">Text</a>
      <a href="/editor">Editor</a>
    </main>
  )
}
