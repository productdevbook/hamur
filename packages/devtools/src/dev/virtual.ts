import { importPath, type HamurContext } from "hamur/kit"

/** `api/virtual`: a `#hamur/*` virtual module or a `.hamur/` template with the text a build reads; `file` when the template is also written to `.hamur/`. */
export interface VirtualRow {
  id: string
  source: string
  file?: string
}

const messageOf = (error: unknown): string => (error instanceof Error ? error.message : String(error))

/** The virtual modules a template does not make, then the templates, each sorted by name; a source that throws is the message in its place. */
export async function virtualAnswer(hamur: Pick<HamurContext, "vfs" | "templates">): Promise<VirtualRow[]> {
  const templates = hamur.templates as Array<HamurContext["templates"][number] & { write?: boolean }>
  const made = new Set(templates.map((template) => `#hamur/${template.filename}`))
  const read = async (get: () => string | Promise<string>): Promise<string> => {
    try {
      return await get()
    } catch (error) {
      return `Could not read this source: ${messageOf(error)}`
    }
  }
  const modules = await Promise.all(
    hamur.vfs
      .ids()
      .filter((id) => !made.has(id))
      .toSorted()
      .map(async (id): Promise<VirtualRow> => ({ id, source: await read(() => hamur.vfs.source(id, "client")) })),
  )
  const files = await Promise.all(
    templates
      .toSorted((a, b) => (a.filename < b.filename ? -1 : a.filename > b.filename ? 1 : 0))
      .map(async (template): Promise<VirtualRow> => ({
        id: `.hamur/${template.filename}`,
        source: await read(() => {
          const id = `#hamur/${template.filename}`
          const path = hamur.vfs.path(id, "client")
          return template.getContents(hamur as HamurContext, { id, path, importPath: (file) => importPath(path, file) })
        }),
        ...(template.write ? { file: `.hamur/${template.filename}` } : {}),
      })),
  )
  return [...modules, ...files]
}
