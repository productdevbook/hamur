import { addTemplate, defineModule, setGlobalHead, updateRuntimeConfig } from "hamur/kit"

export default defineModule({
  setup() {
    setGlobalHead({
      meta: [{ name: "generator", content: "my-module" }],
      script: [{ innerHTML: "globalThis.__ready = true;" }],
    })
    updateRuntimeConfig({ public: { theme: "dark" } })
    addTemplate({ filename: "secret.ts", server: true, getContents: () => `export default "token";\n` })
  },
})
