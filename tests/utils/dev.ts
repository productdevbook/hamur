const DEV_BUNDLER_SCRIPT = /\/_bun\/client\/[^"]+\.js/
const MODULE_SCRIPT = /<script\b(?=[^>]*\btype="module")[^>]*\bsrc="([^"]+\.js)"/
const CHUNK_IMPORT = /(?:from\s*|import\s*\(\s*|import\s*)"(\.{0,2}\/[^"]+\.js)"/g

/** Without `development.hmr` Bun bundles the HTML route itself, split into chunks: the entry and every chunk it reaches. */
async function chunkedSource(entry: string): Promise<string> {
  const seen = new Set([entry])
  const queue = [entry]
  const sources: string[] = []
  while (queue.length) {
    const url = queue.shift()!
    const text = await (await fetch(url)).text()
    sources.push(text)
    for (const [, path] of text.matchAll(CHUNK_IMPORT)) {
      const next = new URL(path!, url).href
      if (seen.has(next)) continue
      seen.add(next)
      queue.push(next)
    }
  }
  return sources.join("\n")
}

// A client rebuild between the shell and the script makes Bun answer the stale script URL with a reload stub.
export async function clientBundle(
  base: string,
  contains: string,
  ms = 20_000,
): Promise<{ script: string; source: string }> {
  const end = Date.now() + ms
  let shell = ""
  let source = ""
  while (Date.now() < end) {
    try {
      shell = await (await fetch(`${base}/_hamur/shell`)).text()
      const bundled = shell.match(DEV_BUNDLER_SCRIPT)?.[0]
      const found = bundled ?? shell.match(MODULE_SCRIPT)?.[1]
      if (found !== undefined) {
        const script = new URL(found, `${base}/_hamur/shell`).href
        source = bundled ? await (await fetch(script)).text() : await chunkedSource(script)
        if (source.includes(contains)) return { script, source }
      }
    } catch {}
    await new Promise((resolve) => setTimeout(resolve, 100))
  }
  throw new Error(
    `Timed out waiting for the current client bundle containing ${JSON.stringify(contains)}; last source ${JSON.stringify(source.slice(0, 200))}, last shell ${JSON.stringify(shell.slice(0, 400))}`,
  )
}
