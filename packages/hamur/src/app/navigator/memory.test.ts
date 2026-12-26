import { expect, test } from "bun:test"
import { createHooks } from "../../hooks/index.ts"
import type { AppContext } from "../app.ts"
import { createAsyncData } from "../async-data.ts"
import type { Head } from "../head.ts"
import { memoryHistory } from "../history.ts"
import type { AppHooks } from "../hooks.ts"
import { createNavigator } from "./index.ts"
import type { LazyRoute } from "../routes.ts"
import { createState } from "../state.ts"

const page = (name: string, path: string): LazyRoute => ({
  name,
  path,
  children: [],
  component: async () => ({ default: name }),
})

const app = (): AppContext => ({
  state: createState(),
  asyncData: createAsyncData(),
  hooks: createHooks<AppHooks>(),
  config: { public: {} },
  head: {
    push: () => ({ patch() {}, dispose() {} }),
    render: () => ({ title: "", head: "", htmlAttrs: "", bodyAttrs: "" }) as unknown as ReturnType<Head["render"]>,
    apply() {},
  },
  modulePayload: {},
})

async function until(done: () => boolean): Promise<void> {
  for (let tries = 0; tries < 200 && !done(); tries++) await Bun.sleep(5)
  expect(done()).toBe(true)
}

test("the navigator runs under memoryHistory with no window, document or location", async () => {
  expect([typeof window, typeof document]).toEqual(["undefined", "undefined"])
  const history = memoryHistory("/start")
  const painted: string[] = []
  const navigator = createNavigator({
    routes: [page("start", "/start"), page("about", "/about"), page("users-id", "/users/:id")],
    baseURL: "/",
    adapter: { update: (context) => void painted.push(`${context.route.name} ${context.url.pathname}`) },
    root: {} as Element,
    payload: { route: "start", data: {}, state: {}, config: {}, serverRendered: true },
    app: app(),
    history,
  })
  try {
    expect(history.location).toBe("http://localhost/start")
    await navigator.navigate("/about")
    await navigator.navigate({ name: "users-id", params: { id: "7" } })
    expect(history.location).toBe("http://localhost/users/7")
    expect(navigator.currentRoute.params).toEqual({ id: "7" })
    expect(navigator.canGoBack()).toBe(true)

    navigator.back()
    await until(() => painted.length === 3 && navigator.get().state === "idle")
    expect(history.location).toBe("http://localhost/about")
    expect(navigator.currentRoute.name).toBe("about")

    await navigator.navigate("/start?tab=2")
    navigator.forward()
    await Bun.sleep(20)
    expect(history.location).toBe("http://localhost/start?tab=2")
    expect(painted).toEqual(["about /about", "users-id /users/7", "about /about", "start /start"])
  } finally {
    navigator.destroy()
  }
})

test("two go(-1) in one turn of a memory history report each entry they reach", async () => {
  const history = memoryHistory("/")
  history.push("/a", { n: 1 })
  history.push("/b", { n: 2 })
  const states: unknown[] = []
  history.listen((state) => states.push(state))
  history.go(-1)
  history.go(-1)
  await Promise.resolve()
  expect(states).toEqual([{ n: 1 }, null])
})
