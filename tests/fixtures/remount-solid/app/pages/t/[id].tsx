import { createSignal } from "solid-js"
import { Link, useRoute } from "@hamur/adapter-solid"

export default function Page() {
  const [count, setCount] = createSignal(0)
  const route = useRoute()
  return (
    <main>
      <h1>{`Template page ${route().params.id}`}</h1>
      <button type="button" onClick={() => setCount(count() + 1)}>{`Page count ${count()}`}</button>
      <nav>
        <Link to="/u/1">Plain 1</Link>
        <Link to="/u/2">Plain 2</Link>
        <Link to="/k/1">Keyed 1</Link>
        <Link to="/k/2">Keyed 2</Link>
        <Link to="/t/a">Template a</Link>
        <Link to="/t/b">Template b</Link>
      </nav>
    </main>
  )
}
