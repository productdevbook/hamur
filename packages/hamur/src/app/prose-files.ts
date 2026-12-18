import { DiagnosticError } from "../shared/diagnostic-link.ts"
import { HAMUR_E3080 } from "../shared/diagnostics/client/HAMUR_E3080.ts"

type ProseFiles = Readonly<Record<string, unknown>>

let loaded: ProseFiles | undefined

/** Called by the app plugin that imports the app's `Prose<Tag>` files. */
export function setProseFiles(files: ProseFiles): void {
  loaded = files
}

/** The app's `Prose<Tag>` files by name, each read when it is used: a file may import the module that reads this map. */
export function proseFiles(names: readonly string[]): ProseFiles {
  const files = {}
  for (const name of names)
    Object.defineProperty(files, name, {
      enumerable: true,
      get() {
        if (!loaded) throw new DiagnosticError(HAMUR_E3080, { name })
        return loaded[name]
      },
    })
  return files
}
