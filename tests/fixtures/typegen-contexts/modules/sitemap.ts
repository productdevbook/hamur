import { addTypeTemplate, defineModule } from "hamur/kit"

export default defineModule<{ host: string }>({
  meta: { name: "sitemap" },
  setup() {
    addTypeTemplate({
      filename: "sitemap.d.ts",
      getContents: () =>
        `export {};\ndeclare module "hamur" {\n  interface HamurModuleOptions {\n    sitemap?: { host: string };\n  }\n}\n`,
    })
  },
})
