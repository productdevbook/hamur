export {}
Object.assign(globalThis, { window: {} })
const { mount, update } = await import("../../../../adapter-preact/src/runtime/client.ts")
const { i18n, noPrefixI18n, routes } = await import("./runtime.ts")
const { ReportingPage, mounts, texts } = await import("./preact-page.ts")
type Context = Parameters<typeof update>[0]

const container = {
  nodeType: 1,
  localName: "div",
  nodeName: "DIV",
  namespaceURI: "http://www.w3.org/1999/xhtml",
  firstChild: null,
  childNodes: [],
}
const settle = () => new Promise((resolve) => setTimeout(resolve, 30))
const rendered = async (count: number) => {
  for (const end = Date.now() + 5000; texts.length < count && Date.now() < end;) await settle()
  await settle()
}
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
  await rendered(1)
  await runtime.setLocale("fr")
  await rendered(2)
} else {
  await mount(context(routes.fr))
  await rendered(1)
  await update(context(routes.home))
  await rendered(2)
}
console.log(JSON.stringify({ mounts: mounts.length, texts }))
