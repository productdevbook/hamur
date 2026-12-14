import { expect, test } from "bun:test"
import {
  appTarget,
  assertWildcardHost,
  isExternal,
  linkScheme,
  redirectTarget,
  rewriteTarget,
  setLinkProtocols,
} from "./url.ts"

test("appTarget keeps paths, refuses external and non-http(s) targets, and writes // with external; isExternal compares origins", () => {
  for (const to of ["/a", "?q", "#h", "x"]) expect(appTarget(to, false)).toBe(to)
  for (const to of ["//evil.com", "/\\evil.com", "\\/evil.com", "\\\\evil.com", "\t//evil.com"]) {
    expect(() => appTarget(to, false)).toThrow("pass { external: true } to allow it")
    expect(appTarget(to, true)).toBe("//evil.com")
  }
  for (const to of ["javascript:alert(1)", "data:,x"]) {
    expect(() => appTarget(to, false)).toThrow(expect.objectContaining({ status: 400 }))
    expect(() => appTarget(to, true)).toThrow(expect.objectContaining({ status: 400 }))
  }
  expect(appTarget("https://evil.com", false)).toBe("https://evil.com")
  expect(isExternal("https://a.test/x", "https://a.test")).toBe(false)
  expect(isExternal("//b.test", "https://a.test")).toBe(true)
  expect(isExternal("https://a.test:8443/", "https://a.test")).toBe(true)
  expect(isExternal("/about", "file:///site/index.html")).toBe(false)
  expect(isExternal("https://a.test/x", "file:///site/index.html")).toBe(true)
})

test("http: or https: without // is a malformed absolute target: external without external, refused with it and by redirectTarget", () => {
  for (const to of [
    "http:evil.com",
    "http:/evil.com",
    "HTTP:evil.com",
    "https:evil",
    "Https:/evil.com",
    "http:\\evil.com",
    "http:/\\evil.com",
    "http:\\/evil.com",
    "ht\ttp:evil.com",
    "http:\t/evil.com",
    "http:\n\\evil.com",
    " http:evil.com",
    "\x00http:/evil.com",
  ]) {
    expect(() => appTarget(to, false)).toThrow("pass { external: true } to allow it")
    expect(() => appTarget(to, true)).toThrow('has a scheme but no "//"; write the full URL, https://host/path')
    expect(() => redirectTarget(to)).toThrow('has a scheme but no "//"')
  }
  for (const to of ["http:", "HTTPS:"]) {
    expect(() => appTarget(to, false)).toThrow('has a scheme but no "//"')
    expect(() => appTarget(to, true)).toThrow('has a scheme but no "//"')
  }
  for (const to of ["http:\t//evil.com", " https://evil.com", "http:/\n/evil.com"]) {
    expect(isExternal(appTarget(to, false), "http://a.test")).toBe(true)
    expect(redirectTarget(to)).toMatch(/^https?:\/\/evil\.com$/)
  }
  for (const to of ["https://other.example/x", "HTTP://other.example"]) expect(redirectTarget(to)).toBe(to)
})

test("assertWildcardHost refuses ** right after a host, protocol-relative too for a proxy, and names the kind", () => {
  for (const to of ["https://api.internal**", "HTTP://a.b\\**"]) {
    expect(() => assertWildcardHost(to, "Proxy")).toThrow(
      `Proxy target ${JSON.stringify(to)} has ** right after the host`,
    )
    expect(() => assertWildcardHost(to)).toThrow(`Redirect target ${JSON.stringify(to)} has ** right after the host`)
  }
  for (const to of [
    "//api.internal**",
    "\\\\api.internal**",
    "/\\api.internal**",
    "\\/api.internal**",
    " //api.internal**",
    "//api.internal\\**",
  ]) {
    expect(() => assertWildcardHost(to, "Proxy")).toThrow(
      `Proxy target ${JSON.stringify(to)} has ** right after the host`,
    )
    expect(() => assertWildcardHost(to)).not.toThrow()
  }
  for (const to of [
    "https://api.internal/**",
    "https://api.internal?x=**",
    "https://api.internal#**",
    "//api.internal/**",
    "\\\\api.internal/v1?p=**",
    "/api/**",
    "/a**",
    "\\a**",
    "**",
    "/fixed",
  ]) {
    expect(() => assertWildcardHost(to, "Proxy")).not.toThrow()
  }
})

test("linkScheme reads the scheme as the browser does; a path, ?… or #… has none", () => {
  expect(linkScheme(" JaVa\tScript:x")).toBe("javascript")
  expect(linkScheme("\x00\x1f java\r\nscript:x")).toBe("javascript")
  expect(linkScheme("MAILTO:a@b.c")).toBe("mailto")
  expect(linkScheme("web+hamur:x")).toBe("web+hamur")
  for (const to of ["/a:b", "?a:b", "#a:b", "a/b:c", "./x:y", "1x:y", ""]) expect(linkScheme(to)).toBeUndefined()
})

test("appTarget throws HamurError 400 for a scheme app.linkProtocols does not list; a listed non-http(s) scheme is external", () => {
  for (const to of ["javascript:alert(1)", " JaVa\tScript:x", "vbscript:x", "data:text/html,x"]) {
    for (const external of [false, true]) {
      expect(() => appTarget(to, external)).toThrow(
        expect.objectContaining({
          status: 400,
          message: expect.stringMatching(/^Link target "(javascript|vbscript|data):…" blocked by app\.linkProtocols$/),
        }),
      )
    }
  }
  expect(() => appTarget("mailto:a@b.c", false)).toThrow("pass { external: true } to allow it")
  expect(appTarget("mailto:a@b.c", true)).toBe("mailto:a@b.c")
  try {
    setLinkProtocols([])
    expect(() => appTarget("https://example.com", true)).toThrow(
      expect.objectContaining({
        status: 400,
        code: "HAMUR_E3015",
        message: 'Link target "https:…" blocked by app.linkProtocols',
      }),
    )
    expect(appTarget("/x", false)).toBe("/x")
  } finally {
    setLinkProtocols()
  }
})

test("a redirect target with another scheme and a rewrite target that is not a path throw a coded error", () => {
  expect(() => redirectTarget("ftp://example.com/a")).toThrow(
    /^HAMUR_E2475 Redirect target "ftp:\/\/example.com\/a" uses the scheme "ftp:"; only http: and https: are allowed/,
  )
  expect(() => rewriteTarget("https://example.com/a")).toThrow(
    /^HAMUR_E2476 rewrite target must be an app path; use a proxy rule for https:\/\/example.com\/a/,
  )
})
