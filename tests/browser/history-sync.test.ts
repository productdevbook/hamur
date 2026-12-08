import { expect } from "bun:test"
import { browserDescribe, browserTest, eachPreview } from "./runner.ts"

browserDescribe("history.pushState and replaceState keep useRoute() in step", () => {
  eachPreview((_library, target) => {
    browserTest(
      "replaceState and pushState change the route's fullPath with no request but the shallow navigation's chunk, and back restores it",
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
        const loaded = page.requests.slice(requests).filter((url) => new URL(url).pathname.startsWith("/_hamur/"))
        expect(loaded).toHaveLength(1)
        for (const url of loaded)
          expect({ url, shallow: /export\s*\{[^}]*\bcreateShallow\b/.test(await (await fetch(url)).text()) }).toEqual({
            url,
            shallow: true,
          })
        expect(page.documents).toHaveLength(1)
        expect(page.problems()).toEqual([])
      },
    )
  })
})
