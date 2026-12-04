import { useData } from "@hamur/adapter-preact"

export default function BigData() {
  const { text } = useData<{ text: string }>()
  return (
    <main>
      <h1>Big data</h1>
      <p>{`Big: ${text.length} ${text.slice(-3)}`}</p>
    </main>
  )
}
