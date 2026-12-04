export {}
const noop = () => {}
Object.assign(globalThis, {
  window: { event: undefined, HTMLIFrameElement: class {}, document: { activeElement: null, body: null } },
})
const { mount, update } = await import("../../../../adapter-react/src/runtime/client.ts")
const { i18n, noPrefixI18n, routes } = await import("./runtime.ts")
const { ReportingPage, mounts, texts } = await import("./react-page.ts")
type Context = Parameters<typeof update>[0]

const container = {
  nodeType: 1,
  tagName: "DIV",
  nodeName: "DIV",
  namespaceURI: "http://www.w3.org/1999/xhtml",
  ownerDocument: { nodeType: 9, addEventListener: noop, removeEventListener: noop },
  addEventListener: noop,
  removeEventListener: noop,
  firstChild: null,
  childNodes: [],
}
const settle = () => new Promise((resolve) => setTimeout(resolve, 30))
const context = (route: typeof routes.fr, runtime: unknown = i18n) =>
  ({
    url: new URL(`http://localhost${route.path}`),
    route,
    tree: { components: [{ id: "page", component: ReportingPage }] },
    payload: { data: {} },
    head: {},
    app: { i18n: runtime },
    baseURL: "/",
    root: container,
  }) as unknown as Context

if (process.argv[2] === "set-locale") {
  const runtime: ReturnType<typeof noPrefixI18n> = noPrefixI18n(
    async () => void (await update(context(routes.about, runtime))),
  )
  await mount(context(routes.about, runtime))
  await settle()
  await runtime.setLocale("fr")
  await settle()
} else {
  await mount(context(routes.fr))
  await settle()
  await update(context(routes.home))
  await settle()
}
console.log(JSON.stringify({ mounts: mounts.length, texts }))
