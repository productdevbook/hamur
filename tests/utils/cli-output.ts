import { createOutput, type Output } from "../../packages/hamur/src/cli/output.ts"
import { detectReader } from "../../packages/hamur/src/cli/reader.ts"

/** A command's `text` output that hands each stdout line to `write`; stderr is dropped. */
export function textOutput(write: (line: string) => void = () => {}): Output {
  return createOutput({
    argv: [],
    io: { out: write, err: () => {} },
    detection: detectReader({ env: {}, stdin: {}, stdout: {}, stderr: {} }),
    format: "text",
  })
}
