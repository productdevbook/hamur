import { readdir } from "node:fs/promises"
import { join, relative } from "node:path"
import type { DocumentFile, RouteRecord } from "./types.ts"
import { ScanError } from "./pages.ts"
import { parseDocumentTemplate } from "../shared/document-template.ts"
import { pageSourceOf } from "./markdown-pages.ts"
import { slashPath } from "../shared/slash-path.ts"
import { diagnostic } from "../shared/diagnostics/index.ts"

const DOCUMENT_NAME = /^[a-z][a-z0-9-]*$/
const DOCUMENT_KEY = /\bdocument\s*:\s*(["'`])([^"'`]+)\1/g

export interface ScanDocumentsOptions {
  documentsDir: string
  /** The paths in document errors are relative to it. */
  rootDir?: string
}

/** Every `app/documents/<name>.html`; one without the head and body markers in place, or with another name, fails the scan. */
export async function scanDocuments({ documentsDir, rootDir }: ScanDocumentsOptions): Promise<DocumentFile[]> {
  let entries
  try {
    entries = await readdir(documentsDir, { withFileTypes: true })
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return []
    throw error
  }
  const documents: DocumentFile[] = []
  for (const entry of entries.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))) {
    if (!entry.isFile() || !entry.name.endsWith(".html") || entry.name.startsWith(".")) continue
    const name = entry.name.slice(0, -".html".length)
    const file = join(documentsDir, entry.name)
    const shown = slashPath(rootDir ? relative(rootDir, file) : file)
    if (!DOCUMENT_NAME.test(name))
      throw new ScanError("HAMUR_E1112", diagnostic("HAMUR_E1112", { pattern: String(DOCUMENT_NAME) }), { at: shown })
    const source = await Bun.file(file).text()
    if (!parseDocumentTemplate(source)) throw new ScanError("HAMUR_E1113", diagnostic("HAMUR_E1113", { file: shown }))
    documents.push({ name, file, source })
  }
  return documents
}

/** Document names written as `document: "<name>"` in page sources that no file of `app/documents` provides. */
export async function unknownDocuments(
  routes: RouteRecord[],
  documents: DocumentFile[],
  rootDir: string,
): Promise<string[]> {
  const known = new Set(documents.map((document) => document.name))
  const warnings: string[] = []
  const visit = async (records: RouteRecord[]) => {
    for (const route of records) {
      const source = pageSourceOf(
        route.file,
        await Bun.file(route.file).text(),
        slashPath(relative(rootDir, route.file)),
      )
      for (const match of source.matchAll(DOCUMENT_KEY)) {
        if (!known.has(match[2]!))
          warnings.push(
            `Page ${slashPath(relative(rootDir, route.file))} uses document "${match[2]}", which is not in app/documents`,
          )
      }
      await visit(route.children)
    }
  }
  await visit(routes)
  return warnings
}
