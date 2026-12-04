import {
  addAppPlugin,
  addLayout,
  addPage,
  addRouteMiddleware,
  addServer,
  addTemplate,
  addTypeTemplate,
  createResolver,
  defineModule,
  setGlobalHead,
  updateRuntimeConfig,
} from "hamur/kit"

export default defineModule<{ greeting: string; mark: string }>({
  meta: { name: "hello", configKey: "hello" },
  defaults: { greeting: "default", mark: "default" },
  setup(options) {
    const r = createResolver(import.meta.url)
    addPage({ name: "from-module", path: "/from-module", file: r.resolve("./runtime/page.tsx") })
    addLayout({ name: "module", file: r.resolve("./runtime/layout.tsx") })
    addRouteMiddleware({ path: r.resolve("./runtime/route-middleware.ts"), global: true })
    addAppPlugin(r.resolve("./runtime/plugin.ts"))
    addServer(r.resolve("./runtime/door.ts"))
    addTemplate({
      filename: "hello-greeting",
      getContents: () => `export default ${JSON.stringify(options.greeting)};\n`,
      write: true,
    })
    addTypeTemplate({
      filename: "hello.d.ts",
      getContents: () => `declare const helloMark: ${JSON.stringify(options.mark)};\n`,
    })
    updateRuntimeConfig({ public: { helloMark: options.mark, fromModule: "MODULE_PUBLIC_CONFIG" } })
    setGlobalHead({ title: "Module title", script: [{ innerHTML: "globalThis.__c913 = 1;" }] })
    addTemplate({
      filename: "server-secret",
      server: true,
      getContents: () => `export default "SERVER_TEMPLATE_VALUE";\n`,
    })
  },
})
