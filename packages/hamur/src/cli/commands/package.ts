import { packageLibrary } from "../../build/library.ts"
import { defineCommand } from "../types.ts"

/** Builds a component library from `src/lib` into `dist/` and writes its `exports`. */
export const packageCommand = defineCommand({
  usage: "hamur package [dir] [--debug]",
  positional: "dir",
  options: { debug: { type: "boolean" } },
  async run({ root, out }) {
    await packageLibrary(root, out.line)
  },
})
