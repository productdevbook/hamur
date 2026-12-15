import { expect, test } from "bun:test"
import {
  checkFacadeTrigger,
  facadeEvents,
  facadeHtml,
  facadeModel,
  facadeTree,
  styleText,
  wantsAutoplay,
  type FacadeSource,
} from "./facades.ts"

const youtube = (props: Partial<Extract<FacadeSource, { kind: "youtube" }>["props"]> = {}): FacadeSource => ({
  kind: "youtube",
  props: { videoId: "dQw4w9WgXcQ", ...props },
})

test("a YouTube video id is checked before it goes into a URL", () => {
  expect(facadeModel(youtube()).thumbnail).toBe("https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg")
  for (const videoId of ["", "short", "dQw4w9WgXcQ1", "../../x/y/zz", "dQw4w9Wg?Q=", "dQw4w9Wg XQ"]) {
    expect(() => facadeModel(youtube({ videoId }))).toThrow(
      `scripts: YouTubePlayer videoId must be an 11-character YouTube video id (got ${JSON.stringify(videoId)})`,
    )
    expect(() => facadeModel(youtube({ videoId }))).toThrow(expect.objectContaining({ code: "HAMUR_E6314" }))
  }
  expect(() => facadeModel(youtube({ videoId: 12345678901 as never }))).toThrow("(got 12345678901)")
})

test("the YouTube host, ratio and title are checked", () => {
  expect(() => facadeModel(youtube({ host: "youtube" }))).toThrow(
    'scripts: YouTubePlayer host "youtube" must be an absolute http or https URL',
  )
  expect(() => facadeModel(youtube({ ratio: 0 }))).toThrow(
    "scripts: YouTubePlayer ratio must be a positive number (got 0)",
  )
  expect(() => facadeModel(youtube({ title: 3 as never }))).toThrow(
    "scripts: YouTubePlayer title must be a string (got 3)",
  )
  expect(facadeModel(youtube()).ratio).toBeCloseTo(16 / 9)
  expect(facadeModel(youtube({ ratio: 1 })).ratio).toBe(1)
})

test("the play button is named after the title", () => {
  expect(facadeModel(youtube({ title: "Intro" })).label).toBe("Play video: Intro")
  expect(facadeModel(youtube()).label).toBe("Play video")
  expect(facadeModel({ kind: "vimeo", props: { videoId: "76979871", title: "Clip" } }).label).toBe("Play video: Clip")
})

test("a Vimeo video id is numeric and the player has no thumbnail of its own", () => {
  expect(facadeModel({ kind: "vimeo", props: { videoId: 76979871 } }).thumbnail).toBeUndefined()
  expect(() => facadeModel({ kind: "vimeo", props: { videoId: "abc" } })).toThrow(
    'scripts: VimeoPlayer videoId must be a numeric Vimeo video id (got "abc")',
  )
  expect(() => facadeModel({ kind: "vimeo", props: { videoId: "1/2" } })).toThrow("numeric Vimeo video id")
})

test("a map's static image carries the centre, zoom, size, markers and the public key", () => {
  const model = facadeModel({
    kind: "maps",
    props: {
      apiKey: "K",
      center: { lat: 41.0082, lng: 28.9784 },
      zoom: 12,
      markers: [
        { lat: 41, lng: 29 },
        { lat: 40.5, lng: 28.5 },
      ],
      ratio: 2,
    },
  })
  const url = new URL(model.thumbnail!)
  expect(url.origin + url.pathname).toBe("https://maps.googleapis.com/maps/api/staticmap")
  expect(Object.fromEntries(url.searchParams)).toEqual({
    center: "41.0082,28.9784",
    zoom: "12",
    size: "640x320",
    scale: "2",
    markers: "41,29|40.5,28.5",
    key: "K",
  })
  expect(model.label).toBe("Load interactive map")
  expect(
    new URL(
      facadeModel({ kind: "maps", props: { apiKey: "K", center: { lat: 0, lng: 0 }, zoom: 1 } }).thumbnail!,
    ).searchParams.has("markers"),
  ).toBe(false)
})

test("a map's props are checked", () => {
  const props = { apiKey: "K", center: { lat: 1, lng: 2 }, zoom: 3 }
  expect(() => facadeModel({ kind: "maps", props: { ...props, apiKey: "" } })).toThrow(
    'scripts: GoogleMaps apiKey must be a non-empty string (got "")',
  )
  expect(() => facadeModel({ kind: "maps", props: { ...props, zoom: 22 } })).toThrow(
    "scripts: GoogleMaps zoom must be an integer from 0 to 21 (got 22)",
  )
  expect(() => facadeModel({ kind: "maps", props: { ...props, center: { lat: 91, lng: 0 } } })).toThrow(
    "scripts: GoogleMaps center.lat must be a number from -90 to 90 (got 91)",
  )
  expect(() => facadeModel({ kind: "maps", props: { ...props, markers: [{ lat: 0, lng: 181 }] } })).toThrow(
    "scripts: GoogleMaps markers[0].lng must be a number from -180 to 180 (got 181)",
  )
})

test("a trigger is one of the three names or a promise, and a click always loads", () => {
  const promise = Promise.resolve()
  expect(checkFacadeTrigger("YouTubePlayer", undefined)).toBe("click")
  expect(checkFacadeTrigger("YouTubePlayer", "visible")).toBe("visible")
  expect(checkFacadeTrigger("YouTubePlayer", promise)).toBe(promise)
  expect(() => checkFacadeTrigger("GoogleMaps", "later")).toThrow(
    'scripts: GoogleMaps trigger must be "click", "visible", "mouseover" or a Promise (got "later")',
  )
  expect(() => checkFacadeTrigger("GoogleMaps", "later")).toThrow(expect.objectContaining({ code: "HAMUR_E6315" }))
  expect(facadeEvents("click")).toEqual(["click"])
  expect(facadeEvents("mouseover")).toEqual(["mouseover", "click"])
  expect(facadeEvents("visible")).toBe("visible")
  expect([
    wantsAutoplay("click"),
    wantsAutoplay("mouseover"),
    wantsAutoplay("visible"),
    wantsAutoplay(promise),
  ]).toEqual([true, true, false, false])
})

test("the tree is a reserved box with the thumbnail and a named button; loading sets aria-busy and loaded leaves only the player's slot", () => {
  const model = facadeModel(youtube({ title: "Demo" }))
  const none = { placeholder: false, loading: false, error: false }
  const idle = facadeTree(model, "idle", none)
  expect(idle.attrs).toMatchObject({
    "data-hamur-facade": "",
    "data-hamur-facade-kind": "youtube",
    "aria-busy": undefined,
  })
  expect(idle.style?.aspectRatio).toBe(String(16 / 9))
  expect(idle.children?.map((child) => (typeof child === "object" && "tag" in child ? child.tag : "slot"))).toEqual([
    "img",
    "button",
  ])
  expect(facadeTree(model, "loading", none).attrs["aria-busy"]).toBe("true")
  const loaded = facadeTree(model, "loaded", none)
  expect(loaded.attrs["aria-busy"]).toBeUndefined()
  expect(loaded.children).toEqual([
    { tag: "div", attrs: { "data-hamur-facade-player": "" }, style: expect.any(Object) },
  ])
})

test("a placeholder replaces the thumbnail, and loading and error content show only in their state", () => {
  const model = facadeModel(youtube())
  const given = { placeholder: true, loading: true, error: true }
  const names = (state: "idle" | "loading" | "error") =>
    facadeTree(model, state, given).children!.map((child) =>
      typeof child === "object" && "tag" in child
        ? (Object.keys(child.attrs).find((name) => name !== "type" && name !== "aria-label") ?? child.tag)
        : "slot",
    )
  expect(names("idle")).toEqual(["data-hamur-facade-placeholder", "button"])
  expect(names("loading")).toEqual(["data-hamur-facade-placeholder", "button", "data-hamur-facade-loading"])
  expect(names("error")).toEqual(["data-hamur-facade-placeholder", "button", "data-hamur-facade-error"])
})

test("the html markup escapes attributes, keeps the app's slots as given and describes the facade for the enhancer", () => {
  const source = youtube({ title: 'A "quoted" <title>' })
  const html = facadeHtml(
    facadeTree(
      facadeModel(source),
      "idle",
      { placeholder: true, loading: true, error: false },
      { html: { source, trigger: "visible" } },
    ),
    { placeholder: "<b>soon</b>", loading: "Wait" },
  )
  expect(html).toContain('aria-label="Play video: A &quot;quoted&quot; &lt;title>"')
  expect(html).toContain("<b>soon</b>")
  expect(html).toContain('data-hamur-facade-trigger="visible"')
  expect(html).toContain('<div data-hamur-facade-loading style="')
  expect(html).not.toContain("<img")
  const attribute = /data-hamur-facade-source="([^"]*)"/
    .exec(html)![1]!
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, "<")
    .replace(/&amp;/g, "&")
  expect(JSON.parse(attribute)).toEqual(source)
  expect(html).not.toContain("aria-busy")
})

test("a style record becomes CSS text", () => {
  expect(styleText({ aspectRatio: "1.5", borderRadius: "12px", width: "100%" })).toBe(
    "aspect-ratio:1.5;border-radius:12px;width:100%",
  )
  expect(styleText(undefined)).toBeUndefined()
})

test("a chat facade is a fixed bubble named Open chat, checked through the entry's schema", () => {
  const intercom = facadeModel({ kind: "intercom", props: { appId: "abc123" } })
  const crisp = facadeModel({ kind: "crisp", props: { websiteId: "site-1" } })
  expect([intercom.label, intercom.bubble, intercom.entry.name, intercom.input]).toEqual([
    "Open chat",
    true,
    "intercom",
    { appId: "abc123" },
  ])
  expect([crisp.label, crisp.bubble, crisp.entry.name, crisp.input]).toEqual([
    "Open chat",
    true,
    "crisp",
    { id: "site-1" },
  ])
  expect(() => facadeModel({ kind: "intercom", props: { appId: "" } })).toThrow(
    'scripts: IntercomFacade has an invalid input: appId must be a non-empty string (got "")',
  )
  expect(() => facadeModel({ kind: "crisp", props: { websiteId: 3 as never } })).toThrow(
    "scripts: CrispFacade has an invalid input: websiteId must be a non-empty string (got 3)",
  )
  expect(() => facadeModel({ kind: "crisp", props: {} as never })).toThrow(
    "scripts: CrispFacade has an invalid input: websiteId is required",
  )
})

test("a chat bubble's tree is fixed bottom right with no reserved box, and is hidden once loaded", () => {
  const model = facadeModel({ kind: "intercom", props: { appId: "abc123" } })
  const idle = facadeTree(model, "idle", { placeholder: false, loading: false, error: false })
  expect(styleText(idle.style)).toContain("position:fixed;right:20px;bottom:20px")
  expect(facadeHtml(idle, {})).toContain('<button type="button" aria-label="Open chat"')
  expect(facadeTree(model, "loading", { placeholder: false, loading: false, error: false }).attrs["aria-busy"]).toBe(
    "true",
  )
  const loaded = facadeTree(model, "loaded", { placeholder: false, loading: false, error: false })
  expect(styleText(loaded.style)).toBe("display:none")
  expect(facadeHtml(loaded, {})).not.toContain("<button")
})
