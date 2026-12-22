import { buildModule } from "../../build/library.ts"
import { defineCommand } from "../types.ts"

/** Builds a module package into `dist/`. */
export const buildModuleCommand = defineCommand({
  usage: "hamur build-module [root] [--debug]",
  positional: "root",
  options: { debug: { type: "boolean" } },
  async run({ root, out }) {
    await buildModule(root, out.line)
  },
})
