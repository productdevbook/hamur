import { useAction } from "@hamur/adapter-react"
import { useState } from "react"
import { addTodo, countdown } from "#server"

export default function Handlers() {
  const add = useAction(addTodo, { onError: (error) => console.warn(error.message) })
  const [left, setLeft] = useState<number | null>(null)

  async function start() {
    for await (const n of await countdown(5)) setLeft(n)
  }

  return (
    <main>
      <button disabled={add.pending} onClick={() => void add.run({ title: "Milk" }).catch(() => {})}>
        Add a todo
      </button>
      {add.error ? <p role="alert">{add.error.message}</p> : null}
      <button onClick={() => void start()}>Count down</button>
      {left === null ? null : <p>{left}</p>}
    </main>
  )
}
