export const shortHash = (text: string, length: number): string =>
  new Bun.CryptoHasher("sha256").update(text).digest("hex").slice(0, length)

/** The SHA-256 of `chunks`, in hexadecimal. */
export async function hashOf(chunks: AsyncIterable<Uint8Array>): Promise<string> {
  const hasher = new Bun.CryptoHasher("sha256")
  for await (const chunk of chunks) hasher.update(chunk)
  return hasher.digest("hex")
}
