import { ServerIsland } from "@hamur/adapter-solid"
import { createSignal } from "solid-js"

export default function Home() {
  const [count, setCount] = createSignal(0)
  return (
    <article>
      <h1>Server islands</h1>
      <button type="button" id="bump" onClick={() => setCount(count() + 1)}>{`bumped ${count()}`}</button>
      <ServerIsland name="User" fallback={<p id="user-fallback">Loading the user</p>} />
      <a id="to-greeting" href="/greeting">
        Greeting
      </a>
    </article>
  )
}
