export interface Bar {
  name: string
  pass: boolean
  evidence: string
}

export const bars: Bar[] = []

export function bar(name: string, pass: boolean, evidence: string): boolean {
  bars.push({ name, pass, evidence })
  console.log(`${pass ? "PASS" : "FAIL"}  ${name}\n      ${evidence.replaceAll("\n", "\n      ")}`)
  return pass
}

/** Prints the outcome and returns the exit code. */
export function summary(): number {
  const failed = bars.filter((b) => !b.pass)
  console.log(
    failed.length
      ? `\n${failed.length} bar(s) of ${bars.length} failed: ${failed.map((b) => b.name).join("; ")}`
      : `\nevery bar passed (${bars.length})`,
  )
  return failed.length || bars.length === 0 ? 1 : 0
}

export const sleep = (ms: number) => new Promise((done) => setTimeout(done, ms))

export const gzipSize = (bytes: Uint8Array | string) =>
  Bun.gzipSync(typeof bytes === "string" ? new TextEncoder().encode(bytes) : bytes).length
