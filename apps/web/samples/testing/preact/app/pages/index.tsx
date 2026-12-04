import { useHead } from "@hamur/adapter-preact"
import Counter from "../components/Counter.tsx"

export default function Home() {
  useHead({ title: "Home" })
  return (
    <main>
      <h1>Counter</h1>
      <Counter />
    </main>
  )
}
