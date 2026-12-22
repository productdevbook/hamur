import { component$ } from "@qwik.dev/core"
import { useData } from "@hamur/adapter-qwik"
import { reads } from "./reads-throws.tsx"

export default component$(() => {
  const data = useData(reads)
  let text: string
  try {
    text = data.value.home.greeting
  } catch (error) {
    text = String((error as { code?: string }).code)
  }
  return <p id="covering">{text}</p>
})
