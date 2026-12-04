// Run by solid.test.ts as `bun --conditions=browser`, so `solid-js` resolves to its client build; prints JSON.
import { createComponent, createRoot, createSignal } from "solid-js"
import { Root, appState } from "../../../../adapter-solid/src/context.ts"
import { mounted } from "../../../../adapter-solid/src/test/mount.ts"
import { i18n, noPrefixI18n, routes } from "./runtime.ts"
import { ReportingPage, mounts, texts } from "./solid-page.ts"

const settle = () => new Promise((resolve) => setTimeout(resolve, 0))
const stateOf = (route: typeof routes.fr, runtime: unknown = i18n) =>
  appState({
    route,
    tree: { components: [{ id: "page", component: ReportingPage }] },
    payload: {},
    app: { i18n: runtime },
    head: {},
    href: (to: string) => to,
  } as never)

const setLocale = process.argv[2] === "set-locale"
const runtime: ReturnType<typeof noPrefixI18n> = noPrefixI18n(async () => {
  setState(stateOf(routes.about, runtime))
})
const [state, setState] = createSignal(setLocale ? stateOf(routes.about, runtime) : stateOf(routes.fr))
const dispose = createRoot((dispose) => {
  mounted(createComponent(Root, { state }))
  return dispose
})
await settle()
if (setLocale) await runtime.setLocale("fr")
else setState(stateOf(routes.home))
await settle()
dispose()
console.log(JSON.stringify({ mounts: mounts.length, texts }))
