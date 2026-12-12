import { ENV_PRIVATE, ENV_PUBLIC, RUNTIME_ENV, exportLines, publicNames } from "../env.ts"
import type { VirtualModuleSpec } from "../vfs.ts"

const q = JSON.stringify

export default {
  id: ENV_PUBLIC,
  source: (hamur) => (target) => {
    const names = publicNames(hamur.env)
    if (!names.length) return "export {};\n"
    if (target === "server") return `export { ${names.join(", ")} } from ${q(ENV_PRIVATE)};\n`
    return [
      `import "#hamur/transport";`,
      `import { documentEnv } from ${q(RUNTIME_ENV)};`,
      "const values = documentEnv();",
      ...exportLines(names, (name) => `values[${q(name)}]`),
      "",
    ].join("\n")
  },
} satisfies VirtualModuleSpec
