import { isPrerenderServer } from "../shared/prerender.ts"
import { serveBun, type AnsweringHandler, type EntryOptions } from "./bun.ts"
import { isMain } from "./drain.ts"

/** The `bun-compile` entry: inside the executable `argv[1]` is no file, so `Bun.isStandaloneExecutable` stands for `isMain()`. */
export default function serve(handler: AnsweringHandler, options: EntryOptions) {
  return serveBun(handler, options, !isPrerenderServer() && (Bun.isStandaloneExecutable || isMain()))
}
export { entryExports, platformSteps } from "./bun.ts"
