import { afterAll, beforeAll, expect } from "bun:test"
import { browserDescribe, browserTest, editFile, openPage, previewChanged, SERVER_TIMEOUT } from "./runner.ts"

const RUNS = 5

/** Time from navigation start until the navigator stamps `history.state`, which it does right before hydrating. */
const START = `new Promise((resolve) => { const check = () => (history.state?.hamurKey ? resolve(performance.now()) : requestAnimationFrame(check)); check(); })`

async function firstRender(origin: string): Promise<number> {
  const page = await openPage(origin)
  try {
    await page.goto("/")
    expect(await page.heading()).toBe("Home")
    expect(page.problems()).toEqual([])
    return await page.evaluate<number>(START)
  } finally {
    await page.close()
  }
}

const median = (values: number[]) => values.toSorted((a, b) => a - b)[Math.floor(values.length / 2)]!

browserDescribe("build.compileHints", () => {
  let plain: Awaited<ReturnType<typeof previewChanged>> | undefined
  let hinted: Awaited<ReturnType<typeof previewChanged>> | undefined
  const target = { label: "compile-hints", origin: () => plain!.origin, output: () => plain?.output() ?? "" }

  beforeAll(async () => {
    ;[plain, hinted] = await Promise.all([
      previewChanged("react", "compile-hints-default", async () => {}),
      previewChanged("react", "compile-hints-on", (root) =>
        editFile(root, "hamur.config.ts", (config) =>
          config.replace('framework: "react",', 'framework: "react", build: { compileHints: true },'),
        ),
      ),
    ])
  }, SERVER_TIMEOUT)
  afterAll(async () => {
    await Promise.all([plain?.stop(), hinted?.stop()])
  })

  browserTest(
    "conformance-react renders / with and without the comment; first render times are printed",
    target,
    async () => {
      const withComment = await Promise.all(
        (await Array.fromAsync(new Bun.Glob("public/_hamur/*.js").scan({ cwd: `${hinted!.root}/.output` }))).map(
          (file) => Bun.file(`${hinted!.root}/.output/${file}`).text(),
        ),
      )
      expect(withComment.some((text) => text.startsWith("//# allFunctionsCalledOnLoad\n"))).toBe(true)

      const off: number[] = []
      const on: number[] = []
      for (let run = 0; run < RUNS; run++) {
        off.push(await firstRender(plain!.origin))
        on.push(await firstRender(hinted!.origin))
      }
      console.log(
        `conformance-react first render: ${median(off).toFixed(0)} ms default, ${median(on).toFixed(0)} ms with compileHints (median of ${RUNS}; time from navigation start to the client's history.state stamp, right before hydration)`,
      )
    },
    SERVER_TIMEOUT,
  )
})
