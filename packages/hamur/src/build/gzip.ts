const HEADER_OS_BYTE = 9
const OS_UNIX = 3

/** `Bun.gzipSync` with the header's OS byte fixed to Unix, so the bytes are the same on every platform. */
export function gzipBytes(
  bytes: Uint8Array<ArrayBuffer>,
  options?: Bun.ZlibCompressionOptions,
): Uint8Array<ArrayBuffer> {
  const output = Bun.gzipSync(bytes, options)
  output[HEADER_OS_BYTE] = OS_UNIX
  return output
}
