import { component$, useSignal } from "@qwik.dev/core"
import { Link, LoadingIndicator, Outlet, useData, useHead, useNavigation, useRoute } from "@hamur/adapter-qwik"

export default component$(() => {
  useHead({ title: "Root", meta: [{ name: "x", content: "root" }] })
  const data = useData()
  const route = useRoute()
  const navigation = useNavigation()
  const count = useSignal(0)
  return (
    <div class="root">
      <p>App root</p>
      <p>{`Root data: ${JSON.stringify(data.value)}`}</p>
      <p>{`Root route: ${route.name}`}</p>
      <button type="button" onClick$={() => count.value++}>{`Root count: ${count.value}`}</button>
      <nav>
        <Link to="/">Root home</Link>
        <Link to="/bare">Root bare</Link>
      </nav>
      <LoadingIndicator />
      <p id="k66-pending">{String(navigation.pending)}</p>
      <Outlet />
    </div>
  )
})
