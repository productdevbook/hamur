import { registerEndpoint, renderComponent, renderPage } from "hamur/test"
import { expect, test } from "bun:test"

test("renderPage renders a page with the value of its read replaced", async () => {
  const page = await renderPage("/blog/ada", { data: { article: { title: "Mocked", readAt: "now" } } })
  expect(page.status).toBe(200)
  expect(page.html).toContain("<h1>Mocked</h1>")
  expect(page.head).toContain("<title>Mocked</title>")
}, 60_000)

test("data replaces a read by its name, and the other read runs", async () => {
  const page = await renderPage("/books/ada", { data: { book: { title: "Mocked" } } })
  expect(page.html).toContain("<h1>Mocked</h1>")
  expect(page.html).toContain("<p>3 left</p>")
})

test("an unknown path renders the not-found page and threw nothing", async () => {
  const page = await renderPage("/no-such-page")
  expect(page.status).toBe(404)
  expect("error" in page).toBe(false)
})

test("a page that throws gives the error page, its status and the thrown error", async () => {
  const page = await renderPage("/boom")
  expect(page.status).toBe(500)
  expect((page.error as Error).message).toBe("boom")
})

test("renderComponent renders one component with its props", async () => {
  const { html, status } = await renderComponent("app/components/Greeting.ts", { props: { name: "Ada" } })
  expect(status).toBe(200)
  expect(html).toContain("Hello, Ada!")
})

test("a registered endpoint answers the page's fetch until it is removed", async () => {
  expect((await renderPage("/forecast")).html).toContain("sunny")
  const remove = registerEndpoint("/api/forecast", () => ({ summary: "stormy" }))
  expect((await renderPage("/forecast")).html).toContain("stormy")
  remove()
  expect((await renderPage("/forecast")).html).toContain("sunny")
})
