import { Link, LoadingIndicator, Outlet, useData, useHead, useNavigation, useRoute } from "@hamur/adapter-solid"
import { createSignal } from "solid-js"

export default function App() {
  useHead({ title: "Root", meta: [{ name: "x", content: "root" }] })
  const data = useData()
  const route = useRoute()
  const navigation = useNavigation()
  const [count, setCount] = createSignal(0)
  return (
    <div class="root">
      <p>App root</p>
      <p>{`Root data: ${JSON.stringify(data())}`}</p>
      <p>{`Root route: ${route().name}`}</p>
      <button type="button" onClick={() => setCount(count() + 1)}>{`Root count: ${count()}`}</button>
      <nav>
        <Link to="/">Root home</Link>
        <Link to="/bare">Root bare</Link>
      </nav>
      <LoadingIndicator />
      <p id="k66-pending">{String(navigation().pending)}</p>
      <Outlet />
    </div>
  )
}
