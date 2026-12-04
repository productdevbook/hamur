import { addBunPlugin, addTemplate, addTypeTemplate, defineModule, updateRuntimeConfig } from "hamur/kit"
import type { TemplateInput } from "hamur/kit"

export default defineModule({
  setup() {
    const template: TemplateInput = {
      filename: "theme.js",
      write: true,
      getContents: () => `export const useTheme = () => "dark";\n`,
    }
    addTemplate(template)
    addTypeTemplate({
      filename: "theme.d.ts",
      getContents: () => `declare module "#hamur/theme.js" {\n  export function useTheme(): string;\n}\n`,
    })
    addBunPlugin({ name: "noop", setup() {} }, { server: false })
    updateRuntimeConfig({ public: { theme: "dark" } })
  },
})
