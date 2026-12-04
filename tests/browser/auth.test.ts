import { afterAll, beforeAll, describe, expect } from "bun:test"
import { browserDescribe, browserTest, previewFixture, SERVER_TIMEOUT, type Page } from "./runner.ts"

const LIBRARIES = ["html", "preact", "react", "solid", "svelte", "vue"]

process.env.HAMUR_KEY ??= Buffer.from(new Uint8Array(32).fill(9)).toString("base64url")

const hydrationMessages = (page: Page) => page.console.filter((entry) => /hydrat|mismatch/i.test(entry.text))

async function servedHtml(origin: string, path: string, cookie: string): Promise<string> {
  return (await fetch(new URL(path, origin), { headers: { accept: "text/html", cookie } })).text()
}

async function loginInPage(page: Page): Promise<void> {
  expect(
    await page.evaluate<number>(`fetch("/login", { method: "POST" }).then((response) => response.status)`),
    "POST /login",
  ).toBe(200)
}

browserDescribe("useUserSession and AuthState", () => {
  for (const library of LIBRARIES) {
    describe(`auth-${library}`, () => {
      let server: Awaited<ReturnType<typeof previewFixture>> | undefined
      const target = { label: `${library}-c431`, origin: () => server!.origin, output: () => server?.output() ?? "" }

      beforeAll(async () => {
        server = await previewFixture(`auth-${library}`, "c431")
      }, SERVER_TIMEOUT)
      afterAll(() => void server?.stop())

      browserTest(
        "after a login / renders Welcome ada in SSR and keeps it after hydration; clear() logs out",
        target,
        async (page) => {
          await page.goto("/")
          await page.waitForText("Logged out")
          await loginInPage(page)
          await page.goto("/")
          await Bun.sleep(300)
          expect(await page.text(), `auth-${library}: the hydrated page`).toContain("Welcome ada")
          expect(hydrationMessages(page), `auth-${library}: hydration messages`).toEqual([])

          const documents = page.documents.length
          await page.click("Log out")
          await page.waitForText("Logged out")
          if (library === "html") expect(page.documents.length, "html reloads after clear()").toBe(documents + 1)
          else expect(page.documents, `auth-${library}: document requests after clear()`).toHaveLength(documents)
          await page.goto("/")
          await page.waitForText("Logged out")
          expect(page.problems(), `auth-${library}: console problems`).toEqual([])
        },
      )

      if (library !== "html") {
        for (const path of ["/static", "/cached"]) {
          browserTest(
            `${path} serves the placeholder and no user data, then shows the user after the client fetch`,
            target,
            async (page) => {
              const login = await fetch(new URL("/login", target.origin()), { method: "POST" })
              const cookie = login.headers.get("set-cookie")!.split(";")[0]!
              expect(cookie, `auth-${library}: the session cookie`).toStartWith("__Host-hamur-auth=")
              const served = await servedHtml(target.origin(), path, cookie)
              expect(served, `auth-${library} ${path}: the served HTML`).toContain("Loading session")
              expect(served, `auth-${library} ${path}: no user data`).not.toMatch(/\bada\b/)

              await page.goto("/")
              await loginInPage(page)
              await page.goto(path)
              await page.waitForText("Welcome ada")
              expect(hydrationMessages(page), `auth-${library} ${path}: hydration messages`).toEqual([])
              expect(page.problems(), `auth-${library} ${path}: console problems`).toEqual([])
            },
          )
        }
      }
    })
  }
})

browserDescribe("the auth and guest route middleware", () => {
  for (const library of LIBRARIES) {
    describe(`auth-${library}`, () => {
      let server: Awaited<ReturnType<typeof previewFixture>> | undefined
      const target = { label: `${library}-c432`, origin: () => server!.origin, output: () => server?.output() ?? "" }
      const search = (page: Page) => page.evaluate<string>("location.search")

      beforeAll(async () => {
        server = await previewFixture(`auth-${library}`, "c432")
      }, SERVER_TIMEOUT)
      afterAll(() => void server?.stop())

      browserTest(
        "logged out, /admin goes to /login?redirect=%2Fadmin on a direct load and after a client navigation",
        target,
        async (page) => {
          await page.goto("/admin")
          await page.waitForPage("Login", "/login")
          expect(await search(page), `auth-${library}: the direct load`).toBe("?redirect=%2Fadmin")

          await page.goto("/")
          const documents = page.documents.length
          await page.click("Admin")
          await page.waitForPage("Login", "/login")
          expect(await search(page), `auth-${library}: the client navigation`).toBe("?redirect=%2Fadmin")
          expect(page.documents, `auth-${library}: no document request on the client navigation`).toHaveLength(
            documents,
          )
          expect(page.problems(), `auth-${library}: console problems`).toEqual([])
        },
      )

      browserTest("after a login, /login?redirect=%2Fadmin goes to /admin", target, async (page) => {
        await page.goto("/login?redirect=%2Fadmin")
        await page.click("Log in")
        await page.waitForPage("Admin", "/admin")
        expect(page.problems(), `auth-${library}: console problems`).toEqual([])
      })

      browserTest("after a login, /login?redirect=https://evil.example goes to /", target, async (page) => {
        await page.goto(`/login?redirect=${encodeURIComponent("https://evil.example")}`)
        await page.click("Log in")
        await page.waitForPage("Home", "/")
        expect(await page.text(), `auth-${library}: home after the login`).toContain("Welcome ada")
        expect(page.problems(), `auth-${library}: console problems`).toEqual([])
      })
    })
  }
})
