import { packageLibrary } from "../../build/library.ts"
import { defineCommand } from "../types.ts"

/** Builds a component library from `src/lib` into `dist/` and writes its `exports`. */
export const packageCommand = defineCommand({
  name: "package",
  summary: "Build a component library: src/lib into dist/, with exports in package.json",
  usage: "hamur package [dir] [--debug]",
  positional: "dir",
  options: { debug: { type: "boolean" } },
  async run({ root, out }) {
    await packageLibrary(root, out.line)
  },
})
