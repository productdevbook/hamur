let kept: Promise<boolean> | undefined

const PROBE = "@font-face{font-family:probe;src:url(/hamur-probe.woff2)}"

async function probe(): Promise<boolean> {
  try {
    const result = await Bun.build({ entrypoints: ["./probe.css"], files: { "./probe.css": PROBE }, throw: false })
    if (!result.success) return false
    const css = (
      await Promise.all(result.outputs.filter((output) => output.path.endsWith(".css")).map((output) => output.text()))
    ).join("")
    return /url\(\s*["']?\/hamur-probe\.woff2["']?\s*\)/.test(css)
  } catch {
    return false
  }
}

/** Whether Bun's CSS bundler writes a root-absolute `url(/x.woff2)` as it is, asked once per process; Bun may resolve it as a file or fail on it. */
export function publicUrlsKept(): Promise<boolean> {
  return (kept ??= probe())
}
