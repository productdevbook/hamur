import { expect } from "bun:test"
import { browserDescribe, browserTest, eachPreview } from "./runner.ts"

browserDescribe("history.pushState and replaceState keep useRoute() in step", () => {
  eachPreview((library, target) => {
    browserTest(
      "replaceState and pushState change the route's fullPath with no request, and back restores it",
      target,
      async (page) => {
        await page.goto("/app-info")
        await page.waitForText("Full path: /app-info")
        const requests = page.requests.length
        const key = await page.evaluate<string>(`history.state.hamurKey`)
        await page.evaluate(`history.replaceState({ mine: 1 }, "", "?page=2")`)
        await page.waitForText("Full path: /app-info?page=2")
        expect(await page.evaluate(`JSON.stringify(history.state)`)).toContain(`"mine":1`)
        expect(await page.evaluate<string>(`history.state.hamurKey`)).toBe(key)
        await page.evaluate(`history.pushState(null, "", "?page=3")`)
        await page.waitForText("Full path: /app-info?page=3")
        expect(await page.evaluate<string>(`history.state.hamurKey`)).not.toBe(key)
        await page.evaluate(`history.back()`)
        await page.waitForText("Full path: /app-info?page=2")
        // qwik: a route change loads the render code of each resumed component that reads the route.
        const code = (path: string) => library === "qwik" && path.endsWith(".js")
        expect(
          page.requests
            .slice(requests)
            .map((url) => new URL(url).pathname)
            .filter((path) => path.startsWith("/_hamur/") && !code(path)),
        ).toEqual([])
        expect(page.documents).toHaveLength(1)
        expect(page.problems()).toEqual([])
      },
    )
  })
})
