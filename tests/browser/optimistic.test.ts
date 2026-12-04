import { expect } from "bun:test"
import { browserDescribe, browserTest, eachPreview, type Page } from "./runner.ts"

const rowCount = async (page: Page) => Number((await page.text()).match(/^Rows: (\d+)$/m)![1])

const sampleFrames = (page: Page) =>
  page.evaluate(`(() => {
    const read = () => Number(/Rows: (\\d+)/.exec(document.body.innerText)?.[1] ?? -1);
    const frames = (window.__frames = { samples: [], clickedAt: -1, on: true });
    document.addEventListener("click", () => { frames.clickedAt = frames.samples.length; }, { capture: true, once: true });
    const tick = () => { frames.samples.push(read()); if (frames.on) requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
  })()`)

const stopFrames = (page: Page) =>
  page.evaluate<{ samples: number[]; clickedAt: number }>(
    "(() => { window.__frames.on = false; return window.__frames; })()",
  )

browserDescribe("Optimistic UI", () => {
  eachPreview((library, target) => {
    if (library === "html") return

    const path = "/optimistic-run"
    // Zoneless Angular runs change detection in a requestAnimationFrame callback of the click's frame, after the sampler's, so the frame painted holds the row and the next sample reads it.
    const painted = library === "angular" ? 1 : 0
    browserTest(
      library === "angular"
        ? `K56 · angular: ${path} · a new row is in the frame painted after the click and the row count never drops before the revalidated list commits`
        : `K56 · ${path} · a new row shows within one frame of the click and the row count never drops before the revalidated list commits`,
      target,
      async (page) => {
        await page.goto(path)
        const before = await rowCount(page)
        await sampleFrames(page)
        await page.click("Add row")
        await page.waitForLines([`Row ${before + 1}`, `Rows: ${before + 1}`], ["New row (saving)"])
        const { samples, clickedAt } = await stopFrames(page)
        expect(clickedAt).toBeGreaterThanOrEqual(0)
        expect(samples[clickedAt + painted]).toBe(before + 1)
        expect(Math.min(...samples.slice(clickedAt + painted))).toBe(before + 1)
        expect(page.documents).toHaveLength(1)
        expect(page.problems()).toEqual([])
      },
    )

    browserTest(
      library === "angular"
        ? `K56 · angular: ${path} · a failing post's row is in the frame painted after the click, then goes`
        : `K56 · ${path} · a failing post shows its row within one frame, then removes it`,
      target,
      async (page) => {
        await page.goto(path)
        const before = await rowCount(page)
        await sampleFrames(page)
        await page.click("Add failing row")
        await page.waitForText("fail (saving)")
        await page.waitForLines([`Rows: ${before}`], ["fail (saving)"])
        const { samples, clickedAt } = await stopFrames(page)
        expect(samples[clickedAt + painted]).toBe(before + 1)
        expect(page.documents).toHaveLength(1)
        expect(page.problems((entry) => entry.text.includes("status of 422"))).toEqual([])
      },
    )

    browserTest(
      "useForm(fn) follows the runs of Form action={fn}: for(key) pending while it posts, result the fail()",
      target,
      async (page) => {
        await page.goto("/optimistic-run")
        await page.click("Add failing row")
        await page.waitForLines(["Form pending: false", "Failing pending: true"])
        await page.waitForLines(["Failing pending: false", "Failed: 422"])
        expect(page.documents).toHaveLength(1)
        expect(page.problems((entry) => entry.text.includes("status of 422"))).toEqual([])
      },
    )
  })
})
