import { Link, LoadingIndicator, Outlet, useData, useHead, useNavigation, useRoute } from "@hamur/adapter-preact"
import { useState } from "preact/hooks"

export default function App() {
  useHead({ title: "Root", meta: [{ name: "x", content: "root" }] })
  const navigation = useNavigation()
  const [count, setCount] = useState(0)
  return (
    <div class="root">
      <p>App root</p>
      <p>{`Root data: ${JSON.stringify(useData())}`}</p>
      <p>{`Root route: ${useRoute().name}`}</p>
      <button type="button" onClick={() => setCount(count + 1)}>{`Root count: ${count}`}</button>
      <nav>
        <Link to="/">Root home</Link>
        <Link to="/bare">Root bare</Link>
      </nav>
      <LoadingIndicator />
      <p id="k66-pending">{String(navigation.pending)}</p>
      <Outlet />
    </div>
  )
}
