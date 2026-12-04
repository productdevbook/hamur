import { useHead } from "@hamur/adapter-react"
import { Img } from "@hamur/image/react"
import Counter from "./counter.tsx"

export default function Home() {
  useHead({ title: "Home" })
  return (
    <main>
      <Img src="/photos/a.jpg" width={320} alt="A lake at dawn" />
      <Counter />
    </main>
  )
}
