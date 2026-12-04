import { existsSync } from "node:fs"
import { addAppPlugin, addTemplate, createResolver, defineModule } from "hamur/kit"
import { resolveOptions, type AlpineOptions } from "./options.ts"

export default defineModule<AlpineOptions>({
  meta: { name: "@hamur/alpine", configKey: "alpine", compatibility: { frameworks: ["html"] } },
  setup(input, hamur) {
    const { entrypoint } = resolveOptions(input, { rootDir: hamur.options.rootDir, exists: existsSync })
    addTemplate({
      filename: "alpine/entrypoint",
      getContents: () =>
        entrypoint === undefined
          ? "export const entrypoint = undefined;\n"
          : "export const entrypoint = () => import(" + JSON.stringify(entrypoint) + ");\n",
    })
    addAppPlugin({ src: createResolver(import.meta.url).resolve("./client.ts"), mode: "client" })
  },
})
