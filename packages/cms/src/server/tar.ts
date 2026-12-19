type Bytes = Uint8Array<ArrayBuffer>

/** A file of an archive; `body` gives exactly `size` bytes. */
export interface TarFile {
  name: string
  size: number
  body: AsyncIterable<Bytes> | Iterable<Bytes>
}

const BLOCK = 512
/** The largest size the 11 octal digits of a header hold. */
const SIZE_MAX = 8 ** 11 - 1
const encoder = new TextEncoder()

const padding = (size: number): Bytes => new Uint8Array((BLOCK - (size % BLOCK)) % BLOCK)

const octal = (value: number, width: number) => `${value.toString(8).padStart(width - 1, "0")}\0`

/** A ustar header (POSIX.1-2017 pax, "ustar Interchange Format"); a name that is no short ASCII one stands in the pax header before it. */
function header(name: string, size: number, type: "0" | "x", at: Date): Bytes {
  const block = new Uint8Array(BLOCK)
  const put = (offset: number, text: string) => block.set(encoder.encode(text), offset)
  put(0, name.replace(/[^\x20-\x7e]/g, "_").slice(0, 100))
  put(100, octal(0o644, 8))
  put(108, octal(0, 8))
  put(116, octal(0, 8))
  put(124, octal(Math.min(size, SIZE_MAX), 12))
  put(136, octal(Math.floor(at.getTime() / 1000), 12))
  put(148, " ".repeat(8))
  put(156, type)
  put(257, "ustar\x0000")
  put(
    148,
    `${octal(
      block.reduce((sum, byte) => sum + byte, 0),
      7,
    )} `,
  )
  return block
}

/** A pax record, whose length counts its own digits. */
function record(key: string, value: string): Bytes {
  const rest = encoder.encode(` ${key}=${value}\n`)
  let length = rest.length
  while (length !== rest.length + String(length).length) length = rest.length + String(length).length
  const line = new Uint8Array(length)
  line.set(encoder.encode(String(length)))
  line.set(rest, length - rest.length)
  return line
}

/** The pax header of a file ustar alone cannot describe. */
function* extended({ name, size }: TarFile, at: Date): Generator<Bytes> {
  const records = [
    ...(/^[\x20-\x7e]{1,100}$/.test(name) ? [] : [record("path", name)]),
    ...(size > SIZE_MAX ? [record("size", String(size))] : []),
  ]
  if (!records.length) return
  const length = records.reduce((sum, { length }) => sum + length, 0)
  yield header("pax", length, "x", at)
  yield* records
  yield padding(length)
}

/** The bytes of a tar archive of `files`, each read once its turn comes. */
export async function* tar(files: AsyncIterable<TarFile>, at: Date): AsyncGenerator<Bytes, void> {
  for await (const file of files) {
    yield* extended(file, at)
    yield header(file.name, file.size, "0", at)
    let sent = 0
    for await (const chunk of file.body) {
      sent += chunk.length
      yield chunk
    }
    if (sent !== file.size) throw new Error(`${file.name} has ${sent} bytes where ${file.size} were announced`)
    yield padding(file.size)
  }
  yield new Uint8Array(2 * BLOCK)
}

export function streamOf(chunks: AsyncGenerator<Bytes, void>): ReadableStream<Bytes> {
  return new ReadableStream({
    async pull(controller) {
      const { done, value } = await chunks.next()
      if (done) controller.close()
      else controller.enqueue(value)
    },
    async cancel() {
      await chunks.return()
    },
  })
}

export async function* chunksOf(stream: ReadableStream<Uint8Array>): AsyncGenerator<Bytes, void> {
  const reader = stream.getReader()
  try {
    for (;;) {
      const { done, value } = await reader.read()
      if (done) return
      yield value as Bytes
    }
  } finally {
    await reader.cancel()
  }
}
