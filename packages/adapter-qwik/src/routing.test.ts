import { afterAll, beforeAll, expect, test } from "bun:test"
import { ANNOUNCER_ASSERTIVE_ID, ANNOUNCER_POLITE_ID, ROUTE_ANNOUNCER_ID } from "hamur/adapter"
import { buildFixture, type Fixture } from "../../../tests/utils/app.ts"

let fixture: Fixture

beforeAll(async () => {
  fixture = await buildFixture("qwik-routing")
}, 300_000)

afterAll(() => fixture?.close())

const page = async (path: string) => {
  const response = await fixture.fetch(path, { headers: { accept: "text/html" } })
  return { response, html: await response.text() }
}

/** The opening tag of the element with `id`. */
const tag = (html: string, id: string) => new RegExp(`<\\w+\\b[^>]*\\sid="${id}"[^>]*>`).exec(html)?.[0] ?? ""

/** The text of the element with `id`, without the comments and tags Qwik writes inside it. */
const textOf = (html: string, id: string) => {
  const start = html.indexOf(tag(html, id))
  if (start === -1) return ""
  const rest = html.slice(start + tag(html, id).length)
  return rest
    .slice(0, rest.search(/<\/(?:p|span|a|h1|h2)>/))
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<[^>]+>/g, "")
    .replaceAll("&quot;", '"')
}

const text = (html: string) =>
  html
    .slice(html.indexOf("<body"))
    .replace(/<script[\s\S]*?<\/script>/g, "")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim()

test("server links resume without a startup listener", async () => {
  const { html } = await page("/")
  expect(html).not.toMatch(/<a\b[^>]*\sq-d:hamur--start=/)
})

test("Link renders a plain anchor with the based href, the core's data attributes and no handler of its own", async () => {
  const { html } = await page("/")
  const home = tag(html, "home-link")
  expect(home).toContain('href="/"')
  expect(home).toContain('data-hamur-prefetch="hover visible tap"')
  expect(home).not.toMatch(/\sq-e:/)
  const about = tag(html, "about-link")
  expect(about).toContain('href="/about"')
  expect(about).toContain('data-hamur-prefetch="none"')
  expect(about).not.toContain('class="')
  expect(about).not.toMatch(/\sq-e:/)
})

test("Link marks the page on screen: exactActiveClass and aria-current on an exact match, activeClass on a matched one", async () => {
  const { html } = await page("/")
  const home = tag(html, "home-link")
  expect(home).toContain('class="router-link-active here"')
  expect(home).toContain('aria-current="page"')
  const item = await page("/items/7")
  const self = tag(item.html, "self-link")
  expect(self).toContain('class="on exact"')
  expect(tag(item.html, "about-link")).not.toContain("aria-current")
})

test("Link to a named route renders its path, and replace writes data-hamur-replace", async () => {
  const named = tag((await page("/")).html, "named-link")
  expect(named).toContain('href="/items/7"')
  expect(named).toContain('data-hamur-replace=""')
})

test("Link external, mask, viewTransition and target write the attributes of the other adapters", async () => {
  const { html } = await page("/links")
  const external = tag(html, "external-link")
  expect(external).toContain('href="https://example.com/"')
  expect(external).toContain('data-hamur-prefetch="false"')
  expect(external).toMatch(/\srel="external[^"]*"/)
  const masked = tag(html, "masked-link")
  expect(masked).toContain('data-hamur-mask="/shown"')
  expect(masked).toContain('data-hamur-view-transition=""')
  expect(masked).toContain('target="_blank"')
  expect(masked).toContain('rel="noopener noreferrer"')
})

test("useLinkStatus inside a Link's content is not pending on the server", async () => {
  const { html } = await page("/links")
  expect(html).toMatch(/<span\b[^>]*class="status"[^>]*>(?:<!--[^>]*-->)*idle/)
})

test("useRoute, useLayout and useNavigation read the store", async () => {
  const { html } = await page("/")
  expect(textOf(html, "route")).toBe("Route: /")
  expect(textOf(html, "layout")).toBe("Layout: default")
  expect(textOf(html, "navigation")).toBe("Navigation: idle")
})

test("a $ that captures useRouter() serializes: the button's handler is in the page", async () => {
  const { response, html } = await page("/")
  expect(response.status).toBe(200)
  expect(tag(html, "router-about")).toMatch(/\sq-e:click="[^"]+"/)
})

test("useLayoutSegments, useLayoutSegment, useResolvedPath, useMatches, useData and useSearch", async () => {
  const { response, html } = await page("/items/7?page=3")
  expect(response.status).toBe(200)
  expect(text(html)).toContain("Item page 7")
  expect(textOf(html, "layout-segments")).toBe("Layout segments: items,7")
  expect(textOf(html, "layout-segment")).toBe("Layout segment: items")
  expect(textOf(html, "segments")).toBe("Segments: ")
  expect(textOf(html, "segment")).toBe("Segment: null")
  expect(textOf(html, "resolved")).toBe("Resolved: /items/8")
  expect(textOf(html, "matches")).toBe("Matches: items-id")
  expect(textOf(html, "data")).toBe("Data: Item 7 data")
  expect(textOf(html, "search")).toBe('Search: {"page":"3"}')
  expect(textOf(html, "page")).toBe("Page: 3")
})

test("a named outlet renders its slot's chain beside the page, with the outlet's context", async () => {
  const shown = text((await page("/dash/a")).html)
  expect(shown).toContain("Main A")
  expect(shown).toContain("Team A from dash")
  expect(shown).toContain("Team path: a, first a")
  expect(shown.indexOf("Main A")).toBeLessThan(shown.indexOf("Team A"))
  expect(shown).not.toContain("Team index")
})

test("a slot with no page for the URL renders its default, the slot's index renders on the owner, and an unknown name renders nothing", async () => {
  const dash = text((await page("/dash")).html)
  expect(dash).toContain("Team index")
  expect(dash).toContain("Team path: none, first null")
  expect(dash).not.toContain("Main")
  const settings = await page("/dash/settings")
  expect(settings.response.status).toBe(200)
  const shown = text(settings.html)
  expect(shown).toContain("Main Settings")
  expect(shown).toContain("Team default")
  expect(shown).not.toContain("Team A")
})

test("Navigate on the server answers with the redirect", async () => {
  const response = await fixture.fetch("/go", { headers: { accept: "text/html" }, redirect: "manual" })
  expect(response.status).toBe(302)
  expect(response.headers.get("location")).toBe("/about")
})

test("Form renders a get form for the core's submit listener, to the page or to its action", async () => {
  const { html } = await page("/form?q=x")
  const search = tag(html, "search-form")
  expect(search).toContain('method="get"')
  expect(search).toContain('action="/form?q=x"')
  expect(search).toContain('data-hamur-form=""')
  expect(search).toContain('data-hamur-replace=""')
  expect(search).toContain('data-hamur-scroll="false"')
  expect(search).toContain('data-hamur-keepfocus=""')
  expect(search).toContain('data-hamur-view-transition="slide"')
  expect(search).not.toMatch(/\sq-e:/)
  const about = tag(html, "about-form")
  expect(about).toContain('action="/about"')
  expect(about).toContain('class="plain"')
  expect(textOf(html, "query")).toBe("Query: x")
})

test("Form with a server function posts to the page with the handler's id, which the server answers without JavaScript", async () => {
  const { response, html } = await page("/note")
  expect(response.status).toBe(200)
  const form = tag(html, "note-form")
  expect(form).toContain('method="post"')
  expect(form).toMatch(/\saction="\/note\?_fn=[^"]+:one"/)
  expect(form).toContain('data-hamur-reset=""')
  const action = /\saction="([^"]+)"/.exec(form)![1]!.replaceAll("&amp;", "&")
  const posted = await fixture.fetch(action, {
    method: "POST",
    headers: { accept: "text/html", "content-type": "application/x-www-form-urlencoded" },
    body: "note=hello",
    redirect: "manual",
  })
  expect(posted.status).toBeLessThan(400)
})

test("useAction and useForm hold what a form posted without JavaScript: the issues, the values and the failure", async () => {
  const { html } = await page("/check")
  expect(text(html)).toContain("State: first - -")
  expect(tag(html, "check-note")).toContain('name="note"')
  expect(tag(html, "check-note")).not.toContain("aria-invalid")
  const action = /\saction="([^"]+)"/.exec(tag(html, "check-form"))![1]!.replaceAll("&amp;", "&")
  const post = async (note: string) => {
    const response = await fixture.fetch(action, {
      method: "POST",
      headers: { accept: "text/html", "content-type": "application/x-www-form-urlencoded" },
      body: `note=${note}`,
    })
    return response.text()
  }
  const short = await post("a")
  expect(text(short)).toContain("State: first 422 -")
  expect(text(short)).toContain("Note: Too short")
  expect(tag(short, "check-note")).toContain('value="a"')
  expect(tag(short, "check-note")).toContain('aria-invalid="true"')
  expect(text(await post("good"))).toContain("State: good - -")
})

test("LoadingIndicator, RouteAnnouncer and Announcer render their regions for the client module to bind", async () => {
  const home = (await page("/")).html
  expect(home).toMatch(
    /<div\b[^>]*\sdata-hamur-loading-indicator=""[^>]*\sdata-color="#123456"|<div\b[^>]*\sdata-color="#123456"[^>]*\sdata-hamur-loading-indicator=""/,
  )
  const announcer = tag(home, ROUTE_ANNOUNCER_ID)
  expect(announcer).toContain('aria-live="polite"')
  expect(announcer).toContain('role="status"')
  expect(announcer).toContain("data-hamur-route-announcer")
  const links = (await page("/links")).html
  expect(tag(links, ANNOUNCER_POLITE_ID)).toContain('data-hamur-announcer="polite"')
  expect(tag(links, ANNOUNCER_ASSERTIVE_ID)).toContain('role="alert"')
})

test("transitionName writes the element's view-transition-name", async () => {
  const { html } = await page("/links")
  expect(html).toMatch(/<h1\b[^>]*style="view-transition-name:\s*title"/)
})
