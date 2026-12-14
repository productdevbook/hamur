import { afterEach, describe, expect, spyOn, test } from "bun:test"
import { readdirSync, readFileSync, statSync } from "node:fs"
import { join } from "node:path"
import pkg from "../../package.json" with { type: "json" }
import { PlacedError } from "../build/error-place.ts"
import { buildLogger } from "../log/index.ts"
import { diagnostic } from "../shared/diagnostics/index.ts"
import { AGENT_BUDGET, createOutput, type Io } from "./output.ts"
import { detectReader, type OutputFormat } from "./reader.ts"
import { CliError } from "./types.ts"

const FIXTURES = join(import.meta.dir, "fixtures/output")
const consoleWriters = { log: console.log, info: console.info, debug: console.debug }

afterEach(() => Object.assign(console, consoleWriters))
const COMMAND = join(FIXTURES, "command.ts")

async function fake(format: OutputFormat, scenario = "fail") {
  const proc = Bun.spawn([process.execPath, COMMAND, format, scenario], {
    stdout: "pipe",
    stderr: "pipe",
    env: { PATH: process.env.PATH ?? "", HOME: process.env.HOME ?? "", GITHUB_WORKSPACE: "/work" },
  })
  const [stdout, stderr, code] = await Promise.all([
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
    proc.exited,
  ])
  const versionless = (text: string) =>
    text.replaceAll(pkg.version, "<version>").replace(/"time":"[^"]+"/g, '"time":"<time>"')
  return { stdout: versionless(stdout), stderr: versionless(stderr), code }
}

function capture(format: OutputFormat, env: Record<string, string> = {}, argv = ["build", "site"]) {
  const stdout: string[] = []
  const stderr: string[] = []
  const io: Io = { out: (line) => void stdout.push(line), err: (line) => void stderr.push(line), env }
  const out = createOutput({
    argv,
    command: "build",
    io,
    detection: detectReader({ env, stdin: {}, stdout: {}, stderr: {} }),
    format,
  })
  return { out, stdout, stderr }
}

describe("one fake command in every format", () => {
  test.each(["text", "github", "agent", "json", "jsonl"] as const)(
    "%s: stdout and stderr equal the golden files; a usage error exits 2",
    async (format) => {
      const result = await fake(format)
      expect(result.code).toBe(2)
      expect(result.stdout).toBe(readFileSync(join(FIXTURES, `${format}.stdout`), "utf8"))
      expect(result.stderr).toBe(readFileSync(join(FIXTURES, `${format}.stderr`), "utf8"))
    },
  )

  test("a console.log inside the command lands on stderr in json, and stdout stays one document", async () => {
    const result = await fake("json", "console")
    expect(result.stderr).toContain("printed by a module")
    expect(JSON.parse(result.stdout).status).toBe("action_required")
  })

  test.skipIf(process.platform === "win32")(
    "SIGTERM in json writes the whole document, larger than a pipe holds, to a reader that is slow, and exits 143 (skipped on Windows: SIGTERM ends a process with no handler run)",
    async () => {
      const proc = Bun.spawn([process.execPath, COMMAND, "json", "big-sigterm"], {
        stdout: "pipe",
        stderr: "ignore",
        env: { PATH: process.env.PATH ?? "" },
      })
      const reader = proc.stdout.getReader()
      const chunks: Uint8Array[] = []
      for (;;) {
        const { done, value } = await reader.read()
        if (done) break
        chunks.push(value)
        await Bun.sleep(5)
      }
      const document = JSON.parse(Buffer.concat(chunks).toString("utf8"))
      expect(await proc.exited).toBe(143)
      expect([document.exitCode, document.result.rows.length]).toEqual([143, 20_000])
    },
  )

  test.skipIf(process.platform === "win32")(
    "SIGTERM in agent writes the report at once, interrupted, and exits 143 (skipped on Windows: SIGTERM ends a process with no handler run)",
    async () => {
      const result = await fake("agent", "sigterm")
      expect(result.code).toBe(143)
      const lines = result.stdout.trimEnd().split("\n")
      expect(lines[0]).toMatch(/^hamur seo audit: failed\. 2 warnings\. interrupted by SIGTERM after \d+\.\d s\.$/)
      expect(lines).toContain("hamur seo audit: 2 pages, 1 finding")
    },
  )
})

describe("the agent report", () => {
  test("300 warnings of two codes keep the verdict first, one line of each code, and the hidden line last, within the budget", () => {
    const { out, stdout } = capture("agent")
    out.found("build", "/work/site")
    for (let index = 0; index < 300; index++)
      out.diagnostic({
        severity: "warning",
        code: index % 2 ? "HAMUR_W1242" : "HAMUR_W1227",
        message: `warning number ${index} `.padEnd(60, "x"),
        file: `app/pages/p${index}.tsx`,
      })
    out.line("Built .output")
    expect(out.end(0)).toBe(0)
    const text = stdout.join("\n") + "\n"
    expect(text.length).toBeLessThanOrEqual(AGENT_BUDGET)
    expect(stdout[0]).toBe("hamur build: ok. 300 warnings.")
    expect(stdout[1]).toStartWith("warning HAMUR_W1227 app/pages/p0.tsx warning number 0 ")
    expect(stdout[2]).toStartWith("warning HAMUR_W1242 app/pages/p1.tsx warning number 1 ")
    expect(stdout.at(-1)).toMatch(/^hidden: \d+ warnings, 1 line\. rerun: hamur build site --format json$/)
    expect(stdout).not.toContain("Built .output")
  })

  test("a finding joins its lines, ends in a full stop and gives the fix; next lines follow the answer", () => {
    const { out, stdout } = capture("agent")
    out.next("hamur init my-app --framework <id>", "one of: react, vue")
    out.line("an answer line")
    out.detail("a detail line")
    const code = out.fail(
      new CliError("HAMUR_E0018", "Invalid config (hamur.config.ts):\n  app.baseURL must be a path"),
    )
    expect(code).toBe(1)
    out.end(code)
    expect(stdout).toEqual([
      "hamur build: failed. 1 error.",
      `error HAMUR_E0018 Invalid config (hamur.config.ts): app.baseURL must be a path. fix: Fix every line the message lists. Each line names the key and what it expects.`,
      "an answer line",
      "next: hamur init my-app --framework <id>   (one of: react, vue)",
    ])
  })

  test("a usage error is action required with the command's --help as its next line", () => {
    const { out, stdout } = capture("agent")
    const code = out.fail(
      new CliError("HAMUR_E0234", "Unknown option --nope for hamur build; run hamur build --help for its flags"),
    )
    expect(code).toBe(2)
    out.end(code)
    expect(stdout[0]).toBe("hamur build: action required. 1 error.")
    expect(stdout.at(-1)).toBe("next: hamur build --help   (lists its flags)")
  })
})

describe("GitHub annotations", () => {
  test("escape the message and the properties, name the file from the workspace, and stop at 10 a level with a notice", () => {
    const { out, stderr } = capture("github", { GITHUB_WORKSPACE: "/work" })
    out.found("build", "/work/site")
    out.diagnostic({
      severity: "warning",
      code: "TS2322",
      message: "100% wrong:\r\nsecond, line",
      file: "app/a,b:c.ts",
      line: 4,
      column: 7,
    })
    out.diagnostic({ severity: "error", message: "no code, no file" })
    expect(stderr).toEqual([
      "::warning title=TS2322,file=site/app/a%2Cb%3Ac.ts,line=4,col=7::100%25 wrong:%0D%0Asecond, line",
      "::error::no code, no file",
    ])
    for (let index = 0; index < 11; index++) out.diagnostic({ severity: "error", message: `error ${index}` })
    for (let index = 0; index < 10; index++) out.diagnostic({ severity: "warning", message: `warning ${index}` })
    out.end(1)
    expect(stderr.filter((line) => line.startsWith("::error"))).toHaveLength(10)
    expect(stderr.filter((line) => line.startsWith("::warning"))).toHaveLength(10)
    expect(stderr.at(-1)).toBe("::notice title=Hamur::2 more errors and 1 more warning are in this step's log")
  })

  test("a Hamur code is titled with its row; a file outside the workspace is named from the working directory", () => {
    const { out, stderr } = capture("github", { GITHUB_WORKSPACE: "/elsewhere" })
    out.found("build", process.cwd())
    out.diagnostic(new CliError("HAMUR_E0083", '--routes "/x" matches no page'))
    expect(stderr).toEqual([
      `::error title=HAMUR_E0083 --routes matches no page::--routes "/x" matches no page%0Afix: Pass a route of the app, such as \`--routes /about\`.%0Ahttps://server.hamur.dev/errors/HAMUR_E0083`,
    ])
    const coded = capture("github", { GITHUB_WORKSPACE: "/elsewhere" })
    coded.out.found("build", process.cwd())
    coded.out.diagnostic({ severity: "warning", message: "m", file: "app/x.ts" })
    expect(coded.stderr).toEqual(["::warning file=app/x.ts::m"])
    out.end(1)
    coded.out.end(0)
  })
})

describe("rerun", () => {
  test("quotes every word outside a strict safe set, so a pasted line cannot redirect, glob or expand", () => {
    const { out } = capture("text", {}, [
      "build",
      "site",
      "--set",
      "title=a>b",
      "--x=[1]",
      "=x",
      "a*",
      "~/x",
      "!x",
      "#x",
      "{a,b}",
      "it's",
      "",
    ])
    expect(out.rerun(["--debug"])).toBe(
      `hamur build site --set 'title=a>b' '--x=[1]' '=x' 'a*' '~/x' '!x' '#x' '{a,b}' 'it'\\''s' '' --debug`,
    )
    out.end(0)
  })
})

describe("a command that runs until stopped", () => {
  test("in agent, lines and a failure are written as they happen, and there is no report", () => {
    const { out, stdout } = capture("agent")
    out.stream()
    out.line("Watching for changes")
    expect(stdout).toEqual(["Watching for changes"])
    const code = out.fail(new CliError("HAMUR_E0083", '--routes "/x" matches no page'))
    expect(stdout.slice(1)).toEqual([
      'error HAMUR_E0083 --routes "/x" matches no page. fix: Pass a route of the app, such as `--routes /about`.',
    ])
    out.end(code)
    expect(stdout).toHaveLength(2)
  })
})

describe("jsonl of a command that runs until stopped", () => {
  test("each occurrence of the same error is a record, and the end counts them all", () => {
    const { out, stdout } = capture("jsonl")
    out.stream()
    for (let count = 0; count < 3; count++) buildLogger("hamur").error("GET /boom failed")
    out.end(0)
    const records = stdout.map(
      (line) => JSON.parse(line) as { type: string; counts?: { errors: number; warnings: number } },
    )
    expect(records.filter((record) => record.type === "diagnostic")).toHaveLength(3)
    expect(records.at(-1)!.counts).toEqual({ errors: 3, warnings: 0 })
  })

  test("a one-shot run still writes a repeated error once", () => {
    const { out, stdout } = capture("jsonl")
    for (let count = 0; count < 3; count++) buildLogger("hamur").error("same failure")
    out.end(1)
    expect(stdout.filter((line) => line.includes('"type":"diagnostic"'))).toHaveLength(1)
  })
})

describe("handOff", () => {
  test("a command whose child writes the output writes no document of its own", () => {
    for (const format of ["json", "jsonl", "agent", "text"] as const) {
      const { out, stdout } = capture(format)
      out.handOff()
      out.end(1)
      expect(stdout, format).toEqual([])
    }
  })
})

describe("an uncoded warn record", () => {
  test("is one warning in agent, json and jsonl, and a diagnostic record in jsonl", () => {
    const warnings: Record<string, number> = {}
    for (const format of ["agent", "json", "jsonl"] as const) {
      const { out, stdout } = capture(format)
      buildLogger("seo").warn("sitemap.xml lists 3 pages that were not prerendered")
      buildLogger("seo").info("below warn")
      out.end(0)
      if (format === "agent") {
        expect(stdout[0]).toBe("hamur build: ok. 1 warning.")
        warnings[format] = 1
      } else if (format === "json") {
        const document = JSON.parse(stdout.join("\n"))
        expect(document.diagnostics).toEqual([
          { severity: "warning", message: "sitemap.xml lists 3 pages that were not prerendered", source: "seo" },
        ])
        warnings[format] = document.counts.warnings
      } else {
        const records = stdout.map((line) => JSON.parse(line))
        expect(records.filter((record) => record.type === "diagnostic")).toEqual([
          {
            type: "diagnostic",
            severity: "warning",
            message: "sitemap.xml lists 3 pages that were not prerendered",
            source: "seo",
          },
        ])
        expect(records.filter((record) => record.type === "log").map((record) => record.level)).toEqual(["info"])
        warnings[format] = records.at(-1).counts.warnings
      }
    }
    expect(warnings).toEqual({ agent: 1, json: 1, jsonl: 1 })
  })
})

describe("json", () => {
  test("a failure is one more diagnostic; lines stand in for a missing result", () => {
    const { out, stdout } = capture("json")
    out.line("a line")
    out.end(out.fail(new Error("plain")))
    expect(JSON.parse(stdout.join("\n"))).toEqual({
      schema: "hamur.build/1",
      hamur: pkg.version,
      command: "build",
      status: "failed",
      exitCode: 1,
      counts: { errors: 1, warnings: 0 },
      diagnostics: [{ severity: "error", message: "plain" }],
      result: null,
      lines: ["a line"],
      next: [],
    })
  })

  test("a command that runs until stopped refuses json", () => {
    const { out } = capture("json")
    expect(() => out.stream()).toThrow(
      diagnostic("HAMUR_E0239", "hamur build runs until it is stopped and has no JSON document; use --format jsonl"),
    )
    out.end(0)
  })

  test("an equal diagnostic is collected once", () => {
    const { out, stdout } = capture("json")
    const same = { severity: "warning" as const, code: "TS1", message: "m", file: "a.ts", line: 1 }
    out.diagnostic(same)
    out.diagnostic({ ...same })
    out.diagnostic({ ...same, line: 2 })
    out.end(0)
    expect(JSON.parse(stdout.join("\n")).counts).toEqual({ errors: 0, warnings: 2 })
  })
})

test("src/cli writes to stdout only through output.ts", () => {
  const dir = import.meta.dir
  const files: string[] = []
  const walk = (at: string) => {
    for (const name of readdirSync(at)) {
      const path = join(at, name)
      if (statSync(path).isDirectory()) {
        if (name !== "fixtures") walk(path)
      } else if (name.endsWith(".ts") && !name.endsWith(".test.ts") && path !== join(dir, "output.ts")) files.push(path)
    }
  }
  walk(dir)
  const writers = files.filter((file) => /process\.stdout\.write|console\.log/.test(readFileSync(file, "utf8")))
  expect(writers).toEqual([])
})

describe("progress", () => {
  const terminal = { stdin: { isTTY: true }, stdout: { isTTY: true }, stderr: { isTTY: true } }

  function progressOf(format: OutputFormat, tty: { isTTY?: boolean }, env: Record<string, string> = {}) {
    const written: string[] = []
    const io: Io = {
      out() {},
      err() {},
      errRaw: (text) => void written.push(text),
      env,
      stdin: terminal.stdin,
      stdout: tty,
      stderr: tty,
    }
    const out = createOutput({
      argv: ["build"],
      command: "build",
      io,
      detection: detectReader({ env, stdin: terminal.stdin, stdout: tty, stderr: tty }),
      format,
    })
    return { out, written }
  }

  test("on a terminal nothing is written for 2 s, then a grouped line at most every 100 ms, cleared at stop", async () => {
    const { out, written } = progressOf("text", { isTTY: true })
    const bar = out.progress("Prerendering", 45_000, "pages")
    bar.update(1)
    expect(written).toEqual([])
    await Bun.sleep(2050)
    bar.update(1234)
    expect(written).toEqual(["\r\x1b[2KPrerendering 1,234 of 45,000 pages (2%)"])
    bar.update(2000)
    expect(written).toHaveLength(1)
    await Bun.sleep(120)
    bar.update(45_000)
    expect(written.at(-1)).toBe("\r\x1b[2KPrerendering 45,000 of 45,000 pages (100%)")
    bar.stop()
    expect(written.at(-1)).toBe("\r\x1b[2K")
  }, 10_000)

  test("a pipe, a reader that is not a terminal and every format but text get nothing", async () => {
    const quiet = [
      progressOf("text", { isTTY: false }),
      progressOf("agent", { isTTY: true }),
      progressOf("json", { isTTY: true }),
      progressOf("jsonl", { isTTY: true }),
      progressOf("github", { isTTY: true }),
      progressOf("text", { isTTY: true }, { AI_AGENT: "claude-code" }),
    ]
    const bars = quiet.map(({ out }) => out.progress("Prerendering", 10, "pages"))
    await Bun.sleep(2050)
    for (const bar of bars) {
      bar.update(5)
      bar.stop()
    }
    expect(quiet.flatMap(({ written }) => written)).toEqual([])
  }, 10_000)

  test("other output clears the line first and the line comes back after it; stop restores the writers; update after stop draws nothing", async () => {
    const seen: string[] = []
    const logged = spyOn(console, "log").mockImplementation((text) => void seen.push(`log:${text}`))
    const stdoutWrite = process.stdout.write
    try {
      const written: string[] = []
      const io: Io = { out() {}, err() {}, errRaw: (text) => void (written.push(text), seen.push(text)), env: {} }
      const out = createOutput({
        argv: ["build"],
        command: "build",
        io: { ...io, stdin: terminal.stdin, stdout: terminal.stdout, stderr: terminal.stderr },
        detection: detectReader({ env: {}, ...terminal }),
        format: "text",
      })
      const bar = out.progress("Prerendering", 500, "pages")
      expect(process.stdout.write).not.toBe(stdoutWrite)
      await Bun.sleep(2050)
      bar.update(120)
      console.log("my log line")
      expect(seen).toEqual([
        "\r\x1b[2KPrerendering 120 of 500 pages (24%)",
        "\r\x1b[2K",
        "log:my log line",
        "Prerendering 120 of 500 pages (24%)",
      ])
      bar.stop()
      expect(seen.at(-1)).toBe("\r\x1b[2K")
      expect(process.stdout.write).toBe(stdoutWrite)
      const count = seen.length
      await Bun.sleep(120)
      bar.update(300)
      console.log("after")
      expect(seen.slice(count)).toEqual(["log:after"])
    } finally {
      logged.mockRestore()
    }
  }, 10_000)
})

describe("an import guard refusal in json", () => {
  test("keeps its code, row and place, with the source line in the message", () => {
    const { out, stdout } = capture("json")
    const refusal = new PlacedError(
      "HAMUR_E1371",
      "server/utils/db.ts is server-only code and cannot be imported by app code",
      {
        at: "app/pages/index.ts:1:20",
        frame: '1 | import { db } from "../../server/utils/db.ts";\n  |                    ^',
      },
    )
    expect(out.fail(refusal)).toBe(1)
    out.end(1)
    const [found] = JSON.parse(stdout.join("\n")).diagnostics
    expect(found).toMatchObject({
      severity: "error",
      code: "HAMUR_E1371",
      file: "app/pages/index.ts",
      line: 1,
      column: 20,
    })
    expect(found.docs).toEndWith("/errors/HAMUR_E1371")
  })
})
