import { expect, test } from "bun:test"
import type { ImageModifiers, ImageProvider } from "../types.ts"
import bunny from "./bunny.ts"
import cloudflare from "./cloudflare.ts"
import cloudinary from "./cloudinary.ts"
import glide from "./glide.ts"
import gumlet from "./gumlet.ts"
import imagekit from "./imagekit.ts"
import imgix from "./imgix.ts"
import imgproxy from "./imgproxy.ts"
import ipx from "./ipx.ts"
import prismic from "./prismic.ts"
import sanity from "./sanity.ts"
import { hex } from "./shared.ts"
import twicpics from "./twicpics.ts"
import weserv from "./weserv.ts"

const url = (provider: ImageProvider, options: Record<string, unknown>, modifiers: ImageModifiers): string =>
  provider.getImage("/a.jpg", { modifiers, options, baseURL: "/" })

test("hex writes a background as six lower-case digits, and passes another value on", () => {
  expect(hex("#FFF")).toBe("ffffff")
  expect(hex("1a2B3c")).toBe("1a2b3c")
  expect(hex("red")).toBe("red")
})

// Each service's own name and form: Cloudinary `b_rgb:` and `e_blur:`, imgix `bg` and `blur`, ImageKit `bg-` and `bl-`, Bunny `blur`, Sanity `bg`, TwicPics `background`, imgproxy `bg:` and `bl:`, weserv `bg` and `blur`, IPX `b_` and `blur_`, Cloudflare `background=%23` and `blur`, Glide `bg` and `blur`, Gumlet `bg`, Prismic imgix's `bg` and `blur`.
const rows: [ImageProvider, Record<string, unknown>, ImageModifiers, string][] = [
  [
    cloudinary,
    { cloudName: "demo" },
    { background: "#fff", blur: 300 },
    "https://res.cloudinary.com/demo/image/upload/f_auto,b_rgb:ffffff,e_blur:300/a.jpg",
  ],
  [
    imgix,
    { origin: "https://x.imgix.net" },
    { background: "#ff0000", blur: 20 },
    "https://x.imgix.net/a.jpg?auto=format&bg=ff0000&blur=20",
  ],
  [
    imagekit,
    { origin: "https://ik.imagekit.io/x" },
    { background: "#ff0000", blur: 10 },
    "https://ik.imagekit.io/x/a.jpg?tr=f-auto,bg-FF0000,bl-10",
  ],
  [bunny, { origin: "https://x.b-cdn.net" }, { blur: 5 }, "https://x.b-cdn.net/a.jpg?blur=5"],
  [
    sanity,
    { projectId: "p" },
    { background: "#abc" },
    "https://cdn.sanity.io/images/p/production/a.jpg?auto=format&bg=aabbcc",
  ],
  [
    twicpics,
    { origin: "https://x.twic.pics" },
    { background: "#ffffff" },
    "https://x.twic.pics/a.jpg?twic=v1/background=ffffff",
  ],
  [
    imgproxy,
    { origin: "https://p.test" },
    { background: "#ffffff", blur: 2 },
    "https://p.test/insecure/bg:ffffff/bl:2/plain/local:///a.jpg",
  ],
  [
    weserv,
    { sourceURL: "https://app.test" },
    { background: "#000", blur: 3 },
    "https://wsrv.nl/?url=https%3A%2F%2Fapp.test%2Fa.jpg&bg=000000&blur=3",
  ],
  [ipx, { origin: "https://ipx.test" }, { background: "#ffffff", blur: 4 }, "https://ipx.test/b_ffffff,blur_4/a.jpg"],
  [
    cloudflare,
    {},
    { background: "#ffffff", blur: 50 },
    "/cdn-cgi/image/format=auto,background=%23ffffff,blur=50/a.jpg",
  ],
  [glide, {}, { background: "#f00", blur: 5 }, "/a.jpg?bg=ff0000&blur=5"],
  [
    gumlet,
    { origin: "https://demo.gumlet.io" },
    { background: "#b03e5c" },
    "https://demo.gumlet.io/a.jpg?format=auto&bg=b03e5c",
  ],
  [
    prismic,
    {},
    { background: "#ffffff", blur: 20 },
    "https://images.prismic.io/a.jpg?auto=compress,format&bg=ffffff&blur=20",
  ],
]

test("the providers whose service draws a background or a blur write it in the service's own form, and list it", () => {
  for (const [provider, options, modifiers, expected] of rows) {
    expect(url(provider, options, modifiers)).toBe(expected)
    for (const key of Object.keys(modifiers)) expect(provider.modifiers).toContain(key)
  }
})
