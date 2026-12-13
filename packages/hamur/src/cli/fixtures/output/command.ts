import { buildLogger } from "../../../log/index.ts"
import { diagnostic } from "../../../shared/diagnostics/index.ts"
import { createOutput, processIo } from "../../output.ts"
import { detectReader, type OutputFormat } from "../../reader.ts"
import { CliError } from "../../types.ts"

/** A fake `hamur seo audit /work/site`: two lines, a detail line, a coded and an uncoded warning record, a result, a next line, then a usage error. */
const [given = "text", scenario = "fail"] = process.argv.slice(2)
const format = given as OutputFormat
const io = processIo()
const out = createOutput({
  argv: ["seo", "audit", "/work/site"],
  command: "seo",
  io,
  detection: detectReader({ env: io.env ?? {}, stdin: {}, stdout: {}, stderr: {} }),
  format,
})
out.found("seo audit", "/work/site")
let code: number
try {
  out.line("hamur seo audit: 2 pages, 1 finding")
  out.line("/about has no <title>")
  out.detail("checked 2 pages in 0.1 s")
  buildLogger("hamur").warn(
    "app/pages/x.load.ts:3:14: " +
      diagnostic(
        "HAMUR_W1242",
        diagnostic("HAMUR_W1242", { name: "laod", file: "app/pages/x.load.ts", hint: ' (did you mean "load"?)' }),
      ),
  )
  buildLogger("seo").warn("sitemap.xml lists 3 pages that were not prerendered")
  out.result({ pages: 2 })
  out.next("hamur seo audit /work/site --strict", "exits 1 on any finding")
  if (scenario === "console") console.log("printed by a module")
  if (scenario === "big-sigterm")
    out.result({ rows: Array.from({ length: 20_000 }, (_, index) => `${"x".repeat(100)} ${index}`) })
  if (scenario === "sigterm" || scenario === "big-sigterm") {
    process.kill(process.pid, "SIGTERM")
    await new Promise(() => {})
  }
  throw new CliError(
    "HAMUR_E0236",
    diagnostic("HAMUR_E0236", { formats: "text, agent, json, jsonl, github", value: '"yaml"' }),
  )
} catch (error) {
  code = out.fail(error)
}
process.exitCode = out.end(code)
