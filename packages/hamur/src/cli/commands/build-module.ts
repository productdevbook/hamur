import { buildModule } from "../../build/library.ts"
import type { Command } from "../types.ts"

/** Builds a module package into `dist/`. */
export const buildModuleCommand: Command = {
  name: "build-module",
  summary: "Build a module package: src/module.ts and src/runtime into dist/",
  usage: "hamur build-module [root] [--debug]",
  positional: "root",
  options: { debug: { type: "boolean" } },
  async run({ root, out }) {
    await buildModule(root, out.line)
  },
}
