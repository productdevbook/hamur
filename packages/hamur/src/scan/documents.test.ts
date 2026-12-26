import { afterEach, expect, test } from "bun:test"
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { scanDocuments, unknownDocuments } from "./documents.ts"
import { ScanError } from "./pages.ts"

const dirs: string[] = []
afterEach(async () => {
  await Promise.all(dirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })))
})

async function dir(files: Record<string, string>): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), "hamur-documents-"))
  dirs.push(root)
  for (const [file, content] of Object.entries(files)) {
    await mkdir(join(root, file, ".."), { recursive: true })
    await writeFile(join(root, file), content)
  }
  return root
}

const GOOD = "<html><head><!--hamur-head--></head><body><!--hamur-body--></body></html>"

test("each .html file of app/documents is a document named by its base name", async () => {
  const root = await dir({
    "app/documents/bare.html": GOOD,
    "app/documents/notes.md": "x",
    "app/documents/.hidden.html": "x",
  })
  const file = join(root, "app/documents/bare.html")
  expect(await scanDocuments({ documentsDir: join(root, "app/documents"), rootDir: root })).toEqual([
    { name: "bare", file, source: GOOD },
  ])
  expect(await scanDocuments({ documentsDir: join(root, "none") })).toEqual([])
})

test("a document without both markers in place fails naming its file", async () => {
  const root = await dir({ "app/documents/bare.html": "<html><head></head><body><!--hamur-body--></body></html>" })
  const scan = scanDocuments({ documentsDir: join(root, "app/documents"), rootDir: root })
  await expect(scan).rejects.toThrow(ScanError)
  await expect(scan).rejects.toThrow("app/documents/bare.html needs <!--hamur-head--> and <!--hamur-body-->")
})

test("a document name outside /^[a-z][a-z0-9-]*$/ fails", async () => {
  const root = await dir({ "app/documents/Bare.html": GOOD })
  await expect(scanDocuments({ documentsDir: join(root, "app/documents"), rootDir: root })).rejects.toThrow(
    "app/documents/Bare.html: HAMUR_E1112 a document name must match /^[a-z][a-z0-9-]*$/",
  )
})

test("unknownDocuments names each page whose meta.document has no document file", async () => {
  const root = await dir({
    "app/pages/a.tsx": `export const meta = { document: "bare" };`,
    "app/pages/b.tsx": `export const meta = { document: 'gone' };`,
    "app/pages/c.tsx": `const file = { document: "receipt.pdf" };\nexport const meta = { layout: false };`,
  })
  const route = (name: string) => ({ name, path: `/${name}`, file: join(root, `app/pages/${name}.tsx`), children: [] })
  const routes = [{ ...route("a"), children: [route("b")] }, route("c")]
  expect(await unknownDocuments(routes, [{ name: "bare", file: "x", source: GOOD }], root)).toEqual([
    'Page app/pages/b.tsx uses document "gone", which is not in app/documents',
  ])
})
