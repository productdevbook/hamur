import { useState } from "@hamur/adapter-solid"
import { First, Second } from "../components/Counter.tsx"

export default function Index() {
  return (
    <main>
      <First />
      <Second />
      <p id="third">{useState("third", () => 30)[0]()}</p>
    </main>
  )
}
