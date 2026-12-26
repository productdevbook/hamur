import { expect, test } from "bun:test"
import {
  anchorLike,
  decideIntercept,
  decideSubmit,
  type AnchorElementLike,
  type AnchorLike,
  type ClickLike,
  type FormLike,
  type SubmitterLike,
} from "./intercept.ts"
import { createPageProbe, type ClientPaths } from "./client-paths.ts"
import { createRouteTable, type LazyRoute } from "./routes.ts"

const click: ClickLike = {
  defaultPrevented: false,
  button: 0,
  metaKey: false,
  ctrlKey: false,
  shiftKey: false,
  altKey: false,
}
const anchor = (href: string | null, extra: Partial<AnchorLike> = {}): AnchorLike => ({
  href,
  target: null,
  download: false,
  reload: false,
  ...extra,
})
const ctx = { current: "https://site.test/home?a=1", baseURL: "/" }

test("a same-origin link is intercepted with its path, query and hash", () => {
  expect(decideIntercept(click, anchor("/about?x=1#top"), ctx)).toEqual({
    intercept: true,
    to: "https://site.test/about?x=1#top",
    replace: false,
  })
  expect(decideIntercept(click, anchor("https://site.test/about"), ctx)).toEqual({
    intercept: true,
    to: "https://site.test/about",
    replace: false,
  })
  expect(decideIntercept(click, anchor("team"), ctx)).toEqual({
    intercept: true,
    to: "https://site.test/team",
    replace: false,
  })
})

test("on a page whose path starts with // a relative link and a form without an action ask for a URL of the origin", () => {
  const current = "http://localhost//evil.test/x"
  const asked = (to: string) => new URL(to, current).href
  const link = decideIntercept(click, anchor("?a=1"), { current, baseURL: "/" })
  expect(link.intercept && asked(link.to)).toBe("http://localhost//evil.test/x?a=1")
  const sent = decideSubmit(submit, form(), null, { current, baseURL: "/" })
  expect(sent.intercept && asked(sent.action)).toBe(current)
})

test("data-hamur-replace and a click on the current URL replace the entry", () => {
  expect(decideIntercept(click, anchor("/about", { replace: true }), ctx)).toMatchObject({
    intercept: true,
    replace: true,
  })
  expect(decideIntercept(click, anchor("/home?a=1"), ctx)).toMatchObject({ intercept: true, replace: true })
})

test.each([
  ["default prevented", { ...click, defaultPrevented: true }, anchor("/a"), "default-prevented"],
  ["middle button", { ...click, button: 1 }, anchor("/a"), "button"],
  ["meta", { ...click, metaKey: true }, anchor("/a"), "modifier"],
  ["ctrl", { ...click, ctrlKey: true }, anchor("/a"), "modifier"],
  ["shift", { ...click, shiftKey: true }, anchor("/a"), "modifier"],
  ["alt", { ...click, altKey: true }, anchor("/a"), "modifier"],
  ["target _blank", click, anchor("/a", { target: "_blank" }), "target"],
  ["download", click, anchor("/a", { download: true }), "download"],
  ["data-hamur-reload", click, anchor("/a", { reload: true }), "reload"],
  ["no href", click, anchor(null), "no-href"],
  ["other origin", click, anchor("https://other.test/a"), "origin"],
  ["other port", click, anchor("https://site.test:8443/a"), "origin"],
  ["other protocol", click, anchor("http://site.test/a"), "origin"],
  ["mailto", click, anchor("mailto:a@b.test"), "protocol"],
  ["javascript", click, anchor("javascript:void(0)"), "protocol"],
  ["same-page hash", click, anchor("#section"), "hash"],
  ["same-page hash with path", click, anchor("/home?a=1#section"), "hash"],
  ["same-page empty hash", click, anchor("#"), "hash"],
  ["same-page empty hash with path", click, anchor("/home?a=1#"), "hash"],
] as const)("%s is a normal browser load", (_name, event, link, reason) => {
  expect(decideIntercept(event, link, ctx)).toEqual({ intercept: false, reason })
})

test("target _self counts as no target", () => {
  expect(decideIntercept(click, anchor("/a", { target: "_self" }), ctx)).toMatchObject({ intercept: true })
})

test("only paths under baseURL are intercepted", () => {
  const based = { current: "https://site.test/app/home", baseURL: "/app/" }
  expect(decideIntercept(click, anchor("/app/about"), based)).toMatchObject({
    intercept: true,
    to: "https://site.test/app/about",
  })
  expect(decideIntercept(click, anchor("/app"), based)).toMatchObject({ intercept: true })
  expect(decideIntercept(click, anchor("/other"), based)).toEqual({ intercept: false, reason: "outside-base" })
  expect(decideIntercept(click, anchor("/application"), based)).toEqual({ intercept: false, reason: "outside-base" })
})

test("a #hash link of the page that carries an option of the navigator is intercepted; an empty hash is not", () => {
  expect(decideIntercept(click, anchor("#section", { takesHash: true }), ctx)).toEqual({
    intercept: true,
    to: "https://site.test/home?a=1#section",
    replace: false,
  })
  expect(decideIntercept(click, anchor("#section", { takesHash: true, replace: true }), ctx)).toMatchObject({
    intercept: true,
    replace: true,
  })
  expect(decideIntercept(click, anchor("#", { takesHash: true }), ctx)).toEqual({ intercept: false, reason: "hash" })
  expect(decideIntercept(click, anchor("#section", { takesHash: true, target: "_blank" }), ctx)).toEqual({
    intercept: false,
    reason: "target",
  })
})

test("rel with the external token is a normal browser load, other rel values are not", () => {
  expect(decideIntercept(click, anchor("/a", { rel: "noopener external" }), ctx)).toEqual({
    intercept: false,
    reason: "external",
  })
  expect(decideIntercept(click, anchor("/a", { rel: "EXTERNAL" }), ctx)).toEqual({
    intercept: false,
    reason: "external",
  })
  expect(decideIntercept(click, anchor("/a", { rel: "noopener nofollow" }), ctx)).toMatchObject({ intercept: true })
  expect(decideIntercept(click, anchor("/a", { rel: "externally" }), ctx)).toMatchObject({ intercept: true })
})

const page = (name: string, path: string): LazyRoute => ({
  name,
  path,
  children: [],
  component: async () => ({ default: name }),
})
const withPaths = (routes: LazyRoute[], overrides: Partial<ClientPaths> = {}) => {
  const paths: ClientPaths = {
    server: ["/api/users/:id", "/auth/login", "/login"],
    public: ["/robots.txt", "/downloads/**"],
    proxy: ["/legacy/**"],
    redirect: [],
    ...overrides,
  }
  return { ...ctx, paths, matchPage: createPageProbe(createRouteTable(routes, "/"), paths, "/") }
}
const root = [
  page("index", "/"),
  page("about", "/about"),
  page("login", "/login"),
  page("sitemap", "/sitemap.xml"),
  page("catch", "/**:slug"),
]

test.each([
  ["a public file", "/robots.txt", "public"],
  ["a file below a /** entry", "/downloads/2026/report.pdf", "public"],
  ["a proxy route rule", "/legacy/page", "proxy"],
  ["a GET server route", "/api/users/7", "server-route"],
  ["a GET server route with a query", "/auth/login?next=/", "server-route"],
  ["a URL no page matches", "/anything", "no-page"],
  ["a URL with an extension that only the catch-all claims", "/feed.xml", "extension"],
] as const)("%s is a normal browser load although the root catch-all matches", (_name, href, reason) => {
  const context = withPaths(reason === "no-page" ? [page("index", "/")] : root)
  expect(decideIntercept(click, anchor(href), context)).toEqual({ intercept: false, reason })
})

test("with fallbackProxy a link that only the catch-all or no page claims is a plain navigation; a concrete page is intercepted", () => {
  const context = withPaths(root, { fallbackProxy: true })
  expect(decideIntercept(click, anchor("/legacy-page/x"), context)).toEqual({
    intercept: false,
    reason: "fallback-proxy",
  })
  expect(decideIntercept(click, anchor("/anything"), withPaths([page("index", "/")], { fallbackProxy: true }))).toEqual(
    { intercept: false, reason: "fallback-proxy" },
  )
  expect(decideIntercept(click, anchor("/about"), context)).toMatchObject({
    intercept: true,
    to: "https://site.test/about",
  })
  expect(decideIntercept(click, anchor("/api/users/7"), context)).toEqual({ intercept: false, reason: "server-route" })
})

test("a page of the same shape as a server route is intercepted", () => {
  expect(decideIntercept(click, anchor("/login"), withPaths(root))).toMatchObject({
    intercept: true,
    to: "https://site.test/login",
  })
})

test("a page file that ends in the extension, sitemap.xml.tsx, claims its link", () => {
  expect(decideIntercept(click, anchor("/sitemap.xml"), withPaths(root))).toMatchObject({
    intercept: true,
    to: "https://site.test/sitemap.xml",
  })
})

test("pages and URLs only the catch-all claims, without an extension, are intercepted", () => {
  expect(decideIntercept(click, anchor("/about"), withPaths(root))).toMatchObject({
    intercept: true,
    to: "https://site.test/about",
  })
  expect(decideIntercept(click, anchor("/no/such/page"), withPaths(root))).toMatchObject({
    intercept: true,
    to: "https://site.test/no/such/page",
  })
})

test("download and target stay normal browser loads with the path list in place", () => {
  expect(decideIntercept(click, anchor("/about", { download: true }), withPaths(root))).toEqual({
    intercept: false,
    reason: "download",
  })
  expect(decideIntercept(click, anchor("/about", { target: "_blank" }), withPaths(root))).toEqual({
    intercept: false,
    reason: "target",
  })
})

test("without a page probe only the browser-level checks apply", () => {
  expect(decideIntercept(click, anchor("/api/users/7"), ctx)).toMatchObject({ intercept: true })
})

interface FakeNode extends AnchorElementLike {
  closest(selectors: string): FakeNode | null
}
const node = (attributes: Record<string, string>, parent: FakeNode | null = null): FakeNode => {
  const self: FakeNode = {
    getAttribute: (name) => attributes[name] ?? null,
    hasAttribute: (name) => name in attributes,
    closest: (selectors) => (selectors.slice(1, -1) in attributes ? self : (parent?.closest(selectors) ?? null)),
  }
  return self
}

test('an <a> inside <div data-hamur-reload> is not intercepted, inside <div data-hamur-reload="false"> it is', () => {
  const link = (attributes: Record<string, string>) => anchorLike(node({ href: "/about" }, node(attributes, node({}))))
  expect(decideIntercept(click, link({ "data-hamur-reload": "" }), ctx)).toEqual({ intercept: false, reason: "reload" })
  expect(decideIntercept(click, link({ "data-hamur-reload": "false" }), ctx)).toEqual({
    intercept: true,
    to: "https://site.test/about",
    replace: false,
  })
})

test("the closest carrier of data-hamur-replace wins, the anchor first", () => {
  const outer = node({ "data-hamur-replace": "" })
  expect(decideIntercept(click, anchorLike(node({ href: "/about" }, node({}, outer))), ctx)).toMatchObject({
    intercept: true,
    replace: true,
  })
  expect(
    decideIntercept(click, anchorLike(node({ href: "/about" }, node({ "data-hamur-replace": "false" }, outer))), ctx),
  ).toMatchObject({ intercept: true, replace: false })
  expect(
    decideIntercept(
      click,
      anchorLike(node({ href: "/about", "data-hamur-reload": "false" }, node({ "data-hamur-reload": "" }))),
      ctx,
    ),
  ).toMatchObject({ intercept: true })
})

const submit = { defaultPrevented: false }
const form = (extra: Partial<FormLike> = {}): FormLike => ({
  method: null,
  action: null,
  enctype: null,
  target: null,
  reload: false,
  replace: false,
  ...extra,
})
const submitter = (extra: Partial<SubmitterLike> = {}): SubmitterLike => ({
  formMethod: null,
  formAction: null,
  formEnctype: null,
  formTarget: null,
  reload: false,
  ...extra,
})

test("decideSubmit takes the action from the submitter, then the form, then the page, and leaves a POST to the browser", () => {
  expect(decideSubmit(submit, form(), null, ctx)).toEqual({
    intercept: true,
    action: "https://site.test/home?a=1",
    replace: false,
  })
  expect(
    decideSubmit(submit, form({ method: "POST", action: "/login#f", enctype: "multipart/form-data" }), null, ctx),
  ).toEqual({ intercept: false, reason: "post" })
  expect(
    decideSubmit(
      submit,
      form({ method: "get", action: "/about" }),
      submitter({ formMethod: "post", formAction: "/login" }),
      ctx,
    ),
  ).toEqual({ intercept: false, reason: "post" })
  expect(decideSubmit(submit, form({ method: "put" }), null, ctx)).toMatchObject({ intercept: true })
  expect(decideSubmit(submit, form({ target: "_self" }), submitter({ formTarget: "_SELF" }), ctx)).toMatchObject({
    intercept: true,
  })
})

test.each([
  ["default prevented", { defaultPrevented: true }, form(), null, "default-prevented"],
  ["data-hamur-reload on the form", submit, form({ reload: true }), null, "reload"],
  ["data-hamur-reload on the submitter", submit, form(), submitter({ reload: true }), "reload"],
  ["target", submit, form({ target: "_blank" }), null, "target"],
  ["formtarget", submit, form(), submitter({ formTarget: "frame" }), "target"],
  ["dialog", submit, form({ method: "dialog" }), null, "method"],
  ["GET multipart", submit, form({ enctype: "multipart/form-data" }), null, "get-multipart"],
  ["text/plain", submit, form({ enctype: "text/plain" }), null, "enctype"],
  ["another origin", submit, form({ action: "https://other.test/a" }), null, "origin"],
  ["mailto", submit, form({ action: "mailto:a@b.test" }), null, "protocol"],
  ["a server route", submit, form({ action: "/api/users/7" }), null, "server-route"],
  ["a public file", submit, form({ action: "/robots.txt" }), null, "public"],
  ["a POST", submit, form({ method: "post", action: "/about" }), null, "post"],
] as const)("%s is a native submission", (_name, event, element, button, reason) => {
  expect(decideSubmit(event, element, button, withPaths(root))).toEqual({ intercept: false, reason })
})

test("a GET form to a page is intercepted; a form outside baseURL is not", () => {
  expect(decideSubmit(submit, form({ action: "/about" }), null, withPaths(root))).toMatchObject({
    intercept: true,
    action: "https://site.test/about",
  })
  expect(
    decideSubmit(submit, form({ action: "/other" }), null, { current: "https://site.test/app/home", baseURL: "/app/" }),
  ).toEqual({ intercept: false, reason: "outside-base" })
})

test("under the hash history a GET form's action of #/<path> is that app path below the base, and no action the page", () => {
  const current = "file:///site/about"
  const sent = (action: string | null) =>
    decideSubmit(submit, form({ action }), null, { current, baseURL: "/site/", hash: true })
  expect(sent("#/search")).toEqual({ intercept: true, action: "file:///site/search", replace: false })
  expect(sent(null)).toEqual({ intercept: true, action: current, replace: false })
  expect(sent("/search")).toEqual({ intercept: false, reason: "hash-history" })
})

test("under the hash history only an href of #/<path> is intercepted, as that app path below the base", () => {
  const hashed = { current: "file:///site/about", baseURL: "/site/", hash: true }
  expect(decideIntercept(click, anchor("#/blog/a?x=1"), hashed)).toEqual({
    intercept: true,
    to: "/site/blog/a?x=1",
    replace: false,
  })
  expect(decideIntercept(click, anchor("#/about"), hashed)).toEqual({
    intercept: true,
    to: "/site/about",
    replace: true,
  })
  expect(decideIntercept(click, anchor("#top"), hashed)).toEqual({ intercept: false, reason: "hash-history" })
  expect(decideIntercept(click, anchor("/about"), hashed)).toEqual({ intercept: false, reason: "hash-history" })
  expect(decideIntercept({ ...click, metaKey: true }, anchor("#/about"), hashed)).toEqual({
    intercept: false,
    reason: "modifier",
  })
})
