import type { VirtualModuleSpec } from "../vfs.ts"

const q = JSON.stringify

export default {
  id: "#hamur/app-root",
  source: (hamur) => () =>
    hamur.appRoot ? `export default () => import(${q(hamur.appRoot)});\n` : "export default undefined;\n",
} satisfies VirtualModuleSpec
