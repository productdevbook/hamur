import { expect, test } from "bun:test"
import { createPageProbe, type ClientPaths } from "./client-paths.ts"
import { createLinkCheck } from "./link-check.ts"
import { createRouteTable, type LazyRoute } from "./routes.ts"
import { diagnostic } from "../shared/diagnostics/index.ts"

const page = (name: string, path: string): LazyRoute => ({
  name,
  path,
  children: [],
  component: async () => ({ default: name }),
})
const pages = [page("index", "/"), page("about", "/about"), page("post", "/blog/:slug")]
const paths: ClientPaths = {
  server: ["/api/users/:id"],
  public: ["/robots.txt", "/images/**"],
  proxy: ["/legacy/**"],
  redirect: ["/old/**"],
  rewrite: [["/moved", "/about"]],
}

function setup(baseURL = "/", options: { active?: boolean; file?: string | undefined } = {}) {
  const reports: string[] = []
  const check = createLinkCheck({
    baseURL,
    paths,
    matchPage: createPageProbe(createRouteTable(pages, baseURL), paths, baseURL),
    rendered: () => ("file" in options ? options.file : "app/pages/index.tsx"),
    report: (message) => reports.push(message),
    ...(options.active === undefined ? {} : { active: options.active }),
  })
  return { check, reports }
}

test("a link to a path nothing answers is reported with the page file", () => {
  const { check, reports } = setup()
  check.check("/abuot")
  expect(reports).toEqual([
    diagnostic("HAMUR_W3014", 'Link to "/abuot" matches no page or server route (rendered by app/pages/index.tsx)'),
  ])
})

test("each path is reported once, however often it renders", () => {
  const { check, reports } = setup()
  for (let render = 0; render < 3; render++) check.check("/abuot")
  check.check("/abuot?x=1#top")
  check.check("/other")
  expect(reports.map((message) => message.split(" matches")[0])).toEqual([
    'HAMUR_W3014 Link to "/abuot"',
    'HAMUR_W3014 Link to "/other"',
  ])
})

test("a page, a dynamic page, a server route, a public file, a proxy, a redirect and a rewrite rule answer", () => {
  const { check, reports } = setup()
  for (const href of [
    "/",
    "/about",
    "/about?x=1",
    "/blog/hello",
    "/api/users/7",
    "/robots.txt",
    "/images/a/b.webp",
    "/legacy/x",
    "/old/x",
    "/moved",
  ])
    check.check(href)
  expect(reports).toEqual([])
})

test("external targets, other schemes, hashes and relative hrefs are not judged", () => {
  const { check, reports } = setup()
  for (const href of [
    "https://example.com/abuot",
    "//example.com/abuot",
    "mailto:a@b.c",
    "#top",
    "#/abuot",
    "abuot",
    "",
    "?q=1",
  ])
    check.check(href)
  expect(reports).toEqual([])
})

test("a dynamic value is checked like a static one", () => {
  const { check, reports } = setup()
  const slug = "nope"
  check.check(`/blog/${slug}/missing`)
  expect(reports).toHaveLength(1)
})

test("under app.baseURL the message names the path below it and a link outside it is not judged", () => {
  const { check, reports } = setup("/docs/")
  check.check("/docs/about")
  check.check("/elsewhere")
  check.check("/docs/abuot")
  expect(reports).toEqual([
    diagnostic("HAMUR_W3014", 'Link to "/abuot" matches no page or server route (rendered by app/pages/index.tsx)'),
  ])
})

test("the message has no parenthesis when the rendering page is unknown", () => {
  const { check, reports } = setup("/", { file: undefined })
  check.check("/abuot")
  expect(reports).toEqual([diagnostic("HAMUR_W3014", 'Link to "/abuot" matches no page or server route')])
})

test("an inactive check records paths and reports none, then none of them later", () => {
  const { check, reports } = setup("/", { active: false })
  check.check("/abuot")
  check.start()
  check.check("/abuot")
  check.check("/typo")
  expect(reports).toHaveLength(1)
  expect(reports[0]).toContain('"/typo"')
})
