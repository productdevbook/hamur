import { tar, type TarFile } from "../src/server/tar.ts"

export interface ArchiveParts {
  /** The rows of each table. */
  tables: Record<string, unknown[]>
  /** The bytes of each file of the library, by its name in `media/`. */
  media?: Record<string, Uint8Array<ArrayBuffer>>
  /** What `export.json` holds, by default that everyone reads the app's `posts`; `null` for an archive without it. */
  format?: unknown
}

/** An archive as `hamur cms export` writes one, of rows a test makes up. */
export async function archiveOf({
  tables,
  media = {},
  format = { format: 1, read: { posts: "everyone" } },
}: ArchiveParts): Promise<Blob> {
  const fileOf = (name: string, bytes: Uint8Array<ArrayBuffer>): TarFile => ({
    name,
    size: bytes.length,
    body: [bytes],
  })
  const textOf = (name: string, text: string) => fileOf(name, new TextEncoder().encode(text))
  async function* files() {
    if (format !== null) yield textOf("export.json", JSON.stringify(format))
    for (const [name, rows] of Object.entries(tables))
      yield textOf(`tables/${name}.jsonl`, rows.map((row) => `${JSON.stringify(row)}\n`).join(""))
    for (const [name, bytes] of Object.entries(media)) yield fileOf(`media/${name}`, bytes)
  }
  const bytes = await new Blob(await Array.fromAsync(tar(files(), new Date(0)))).bytes()
  return new Blob([Bun.gzipSync(bytes)])
}
