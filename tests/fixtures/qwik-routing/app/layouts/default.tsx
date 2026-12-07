import { component$, useSignal } from "@qwik.dev/core"
import {
  Link,
  LoadingIndicator,
  Outlet,
  RouteAnnouncer,
  useLayoutSegment,
  useLayoutSegments,
  useNavigation,
  useRouter,
} from "@hamur/adapter-qwik"

export default component$(() => {
  const count = useSignal(0)
  const router = useRouter()
  const navigation = useNavigation()
  const segments = useLayoutSegments()
  const segment = useLayoutSegment()
  return (
    <div data-layout="default">
      <LoadingIndicator color="#123456" />
      <RouteAnnouncer />
      <nav>
        <Link to="/" id="home-link" exactActiveClass="here">
          Home
        </Link>
        <Link to="/about" id="about-link" activeClass="on" prefetch={false}>
          About
        </Link>
        <Link to={{ name: "items-id", params: { id: "7" } }} id="named-link" replace>
          Item 7
        </Link>
        <Link to="/dash/a">Open A</Link>
        <Link to="/dash/settings">Open Settings</Link>
      </nav>
      <button type="button" id="layout-count" onClick$={() => count.value++}>
        Layout count: {count.value}
      </button>
      <button type="button" id="router-about" onClick$={() => router.navigate("/about")}>
        Router to about
      </button>
      <p id="navigation">Navigation: {navigation.state}</p>
      <p id="layout-segments">Layout segments: {segments.value.join(",")}</p>
      <p id="layout-segment">Layout segment: {String(segment.value)}</p>
      <Outlet />
    </div>
  )
})
