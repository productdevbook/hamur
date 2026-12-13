import { expect, test } from "bun:test"
import type { ImageMeta } from "hamur"
import { createImgEvents, imagePreloadLink } from "./img.ts"
import { PRELOAD_LINK, SNIPPET, SRC, testImgAttributes } from "../adapters/test/support.ts"

function build() {
  const warnings: string[] = []
  return { attributes: testImgAttributes((message) => void warnings.push(message)), warnings }
}

test("the conformance snippet gives srcset, sizes and both dimensions in a fixed order", () => {
  const { attributes } = build()
  expect(Object.keys(attributes(SNIPPET))).toEqual([
    "src",
    "srcset",
    "sizes",
    "width",
    "height",
    "alt",
    "loading",
    "decoding",
  ])
  expect(attributes(SNIPPET)).toMatchObject({ width: 300, height: 200, alt: "", loading: "lazy", decoding: "async" })
})

test("a local source without width and height takes its own size, and a width alone gives the height of the ratio", () => {
  const { attributes } = build()
  expect(attributes({ src: "/a.png", alt: "" })).toMatchObject({ width: 1200, height: 800 })
  expect(attributes({ src: "/a.png", alt: "", width: "600" })).toMatchObject({ width: 600, height: 400 })
})

test("an ImageMeta src carries its own size", () => {
  const { attributes } = build()
  const meta: ImageMeta = { src: "/b.png", width: 80, height: 40, format: "png" }
  expect(attributes({ src: meta, alt: "" })).toMatchObject({ width: 80, height: 40 })
})

test("loading, decoding and fetchpriority are the author's when given, and other attributes follow in order", () => {
  const { attributes } = build()
  const out = attributes({
    src: "/a.png",
    alt: "x",
    loading: "eager",
    decoding: "sync",
    fetchpriority: "high",
    class: "hero",
    "data-id": "1",
  })
  expect(Object.keys(out)).toEqual([
    "src",
    "width",
    "height",
    "alt",
    "loading",
    "decoding",
    "fetchpriority",
    "class",
    "data-id",
  ])
  expect(out).toMatchObject({ loading: "eager", decoding: "sync", fetchpriority: "high", class: "hero" })
})

test("a width or height that is not a number of pixels throws with the source in the message", () => {
  const { attributes } = build()
  expect(() => attributes({ src: "/a.png", alt: "", width: "50%" })).toThrow(
    'image: <Img src="/a.png"> width "50%" must be a number of pixels',
  )
  expect(() => attributes({ src: "/a.png", alt: "", height: 0 })).toThrow(
    'image: <Img src="/a.png"> height 0 must be a number of pixels',
  )
  expect(() => attributes({ src: "/a.png", alt: "", height: 0 })).toThrow(
    expect.objectContaining({ code: "HAMUR_E6022" }),
  )
  expect(() => attributes({ alt: "" } as never)).toThrow(expect.objectContaining({ code: "HAMUR_E6021" }))
})

test('a missing alt logs once per src and leaves the attribute out; alt="" logs nothing', () => {
  const { attributes, warnings } = build()
  expect("alt" in attributes({ src: "/a.png" })).toBe(false)
  attributes({ src: "/a.png" })
  attributes({ src: "/a.png", alt: "" })
  expect(warnings).toEqual(['[image] <Img src="/a.png"> has no alt; pass alt="" for a decorative image'])
})

test("an unknown size logs once per src", () => {
  const { attributes, warnings } = build()
  attributes({ src: "/missing.png", alt: "" })
  attributes({ src: "/missing.png", alt: "" })
  expect(warnings).toEqual([
    '[image] <Img src="/missing.png"> has no width and height; the layout shifts when it loads',
  ])
})

function fakeImage(state: { complete: boolean; naturalWidth: number; src?: string }) {
  const fired: string[] = []
  const image = {
    ...state,
    src: state.src ?? "http://localhost/a.png",
    getAttribute: () => state.src ?? "/a.png",
    dispatchEvent(event: Event) {
      fired.push(event.type)
      Object.defineProperty(event, "target", { value: image })
      ;(event.type === "load" ? events.load : events.error)(event)
      return true
    },
  }
  return { image: image as unknown as HTMLImageElement, fired }
}

let events: ReturnType<typeof createImgEvents>

test("an image complete before hydration fires load once, and the event of a fresh mount that follows is dropped", () => {
  const calls: string[] = []
  const states: boolean[] = []
  events = createImgEvents(
    () => ({ load: () => void calls.push("load"), error: () => void calls.push("error") }),
    (value) => void states.push(value),
  )
  const { image, fired } = fakeImage({ complete: true, naturalWidth: 300 })
  events.replay(image)
  events.load({ target: image } as unknown as Event)
  expect(fired).toEqual(["load"])
  expect(calls).toEqual(["load"])
  expect(states).toEqual([true])
})

test("a complete image with no pixels fires error, and an incomplete one nothing", () => {
  const calls: string[] = []
  events = createImgEvents(
    () => ({ load: () => void calls.push("load"), error: () => void calls.push("error") }),
    () => {},
  )
  events.replay(fakeImage({ complete: true, naturalWidth: 0 }).image)
  events.replay(fakeImage({ complete: false, naturalWidth: 0 }).image)
  expect(calls).toEqual(["error"])
})

test("a new src fires again", () => {
  const calls: string[] = []
  events = createImgEvents(
    () => ({ load: () => void calls.push("load") }),
    () => {},
  )
  events.load({ target: { src: "/a.png" } } as unknown as Event)
  events.load({ target: { src: "/b.png" } } as unknown as Event)
  expect(calls).toEqual(["load", "load"])
})

test("preload makes the img eager with fetchpriority high, each the author's when given, and is not an attribute", () => {
  const { attributes } = build()
  const out = attributes({ ...SNIPPET, preload: true })
  expect(out).toMatchObject({ loading: "eager", fetchpriority: "high" })
  expect(Object.keys(out)).toEqual([
    "src",
    "srcset",
    "sizes",
    "width",
    "height",
    "alt",
    "loading",
    "decoding",
    "fetchpriority",
  ])
  expect(attributes({ ...SNIPPET, preload: true, loading: "lazy", fetchpriority: "low" })).toMatchObject({
    loading: "lazy",
    fetchpriority: "low",
  })
  expect(attributes({ ...SNIPPET, preload: false })).toMatchObject({ loading: "lazy" })
})

test("the preload link carries href, imagesrcset, imagesizes and fetchpriority, keyed by the src", () => {
  const { attributes } = build()
  expect(imagePreloadLink(attributes({ ...SNIPPET, preload: true }))).toEqual({ key: `image:${SRC}`, ...PRELOAD_LINK })
  const bare = imagePreloadLink({ src: "/a.png" })
  expect(bare).toEqual({ key: "image:/a.png", rel: "preload", as: "image", href: "/a.png" })
})
