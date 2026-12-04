import { isPrerenderServer } from "../shared/prerender.ts"
import { serveBun, type AppHandler, type EntryOptions } from "./bun.ts"
import { isMain } from "./drain.ts"

/** The `bun-compile` entry: inside the executable `argv[1]` is no file, so `Bun.isStandaloneExecutable` stands for `isMain()`. */
export default function serve(handler: AppHandler, options: EntryOptions) {
  return serveBun(handler, options, !isPrerenderServer() && (Bun.isStandaloneExecutable || isMain()))
}
export { entryExports } from "./bun.ts"
