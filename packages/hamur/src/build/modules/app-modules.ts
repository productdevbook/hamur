import type { VirtualModuleSpec } from "../vfs.ts"
import { globalCssImports, resumes, errorPageFile } from "../module-parts.ts"

export default {
  id: "#hamur/app-modules",
  source: (hamur) => {
    const { adapter } = hamur
    return async () =>
      [
        ...globalCssImports(hamur),
        `export { default as plugins } from "#hamur/plugins";`,
        `export { default as middleware } from "#hamur/middleware";`,
        !resumes(hamur)
          ? `export { default as errorPage, meta as errorPageMeta } from "#hamur/error-page";`
          : ((await errorPageFile(hamur)) ?? adapter.errorPage)
            ? `export const errorPage = () => import("#hamur/error-page");`
            : `export const errorPage = undefined;`,
        "",
      ].join("\n")
  },
} satisfies VirtualModuleSpec
