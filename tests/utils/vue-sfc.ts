import { plugin } from "bun"
import type { PluginBuilder } from "bun"
import { vuePlugin } from "../../packages/adapter-vue/src/plugin.ts"

const runtime = vuePlugin({ target: "client", dev: false, hmr: false, rootDir: import.meta.dir, buildDir: "" })

plugin({
  name: "hamur-vue-test",
  setup(build) {
    return runtime.setup({
      ...build,
      config: {},
      onLoad: build.onLoad.bind(build),
      onResolve: build.onResolve.bind(build),
    } as PluginBuilder)
  },
})
