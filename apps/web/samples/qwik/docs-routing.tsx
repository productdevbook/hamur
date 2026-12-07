import { $, component$ } from "@qwik.dev/core"
import {
  Form,
  Link,
  Outlet,
  useBlocker,
  useLinkStatus,
  useNavigation,
  useRoute,
  useRouter,
  useSearch,
} from "@hamur/adapter-qwik"

const Pending = component$(() => {
  const status = useLinkStatus()
  return <span>{status.pending ? "…" : ""}</span>
})

export default component$(() => {
  const route = useRoute()
  const router = useRouter()
  const navigation = useNavigation()
  const search = useSearch($((value: Record<string, unknown>) => Number(value.page ?? 1)))
  const blocker = useBlocker($(({ to }) => to?.path === "/checkout"))
  return (
    <div>
      <nav>
        <Link to="/" activeClass="on">
          Home <Pending />
        </Link>
        <Link to={{ name: "blog-slug", params: { slug: "hello" } }} prefetch={false}>
          Hello
        </Link>
      </nav>
      <p>
        {route.path} · {navigation.state} · page {search.value.value}
      </p>
      <button onClick$={() => router.navigate("/about")}>About</button>
      <button onClick$={() => search.set({ page: String(search.value.value + 1) })}>Next page</button>
      {blocker.state === "blocked" && <button onClick$={() => blocker.proceed()}>Leave</button>}
      <Form action="/search">
        <input name="q" />
      </Form>
      <Outlet />
      <aside>
        <Outlet name="team" context={{ owner: "docs" }} />
      </aside>
    </div>
  )
})
