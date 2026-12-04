import { dirname } from "node:path"
import { useInstalledModules, type HamurContext } from "hamur/kit"

/** The file of `specifier`, an entry of the installed module `name`. A layer may install it where the app's root does not reach, so it is resolved from the module's own file. */
export function moduleEntry(hamur: HamurContext, name: string, specifier: string): string {
  const file = useInstalledModules().find((module) => module.name === name)?.file
  return Bun.resolveSync(specifier, file === undefined ? hamur.options.rootDir : dirname(file))
}
