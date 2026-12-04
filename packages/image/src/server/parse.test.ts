import { expect, test } from "bun:test"
import { parseImagePath } from "./parse.ts"

const refusal = (path: string) => {
  const parsed = parseImagePath(path)
  return "status" in parsed ? [parsed.status, parsed.message] : parsed
}

test("every modifier is read in its one spelling", () => {
  expect(parseImagePath("fit_outside,flip,flop,h_200,q_75,rot_90,v_3f9a01c2,w_384/team/b.png.png")).toEqual({
    modifiers: "fit_outside,flip,flop,h_200,q_75,rot_90,v_3f9a01c2,w_384",
    fit: "outside",
    flip: true,
    flop: true,
    h: 200,
    q: 75,
    rot: 90,
    v: "3f9a01c2",
    w: 384,
    path: "team/b.png",
    extension: "png",
  })
  expect(parseImagePath("_/a.jpg.jpg")).toEqual({
    modifiers: "_",
    flip: false,
    flop: false,
    path: "a.jpg",
    extension: "jpg",
  })
  expect(parseImagePath("w_640/photos/my%20cat.jpg.webp")).toMatchObject({
    w: 640,
    path: "photos/my cat.jpg",
    extension: "webp",
  })
  expect(parseImagePath("w_1024/_https/images.example.com/u/42.jpg.webp")).toMatchObject({
    w: 1024,
    remote: { protocol: "https:", host: "images.example.com", path: "/u/42.jpg" },
  })
  expect(parseImagePath("w_64/_http/cdn.example.com:8080/img/a.png.png")).toMatchObject({
    remote: { protocol: "http:", host: "cdn.example.com:8080", path: "/img/a.png" },
  })
})

test("an unknown key, an unsorted or repeated key and each value out of range answer 400 with its message", () => {
  expect(refusal("x_1/a.jpg.webp")).toEqual([
    400,
    'image: modifier "x_1" is not known (fit, flip, flop, h, q, rot, v, w)',
  ])
  expect(refusal("f_webp,w_320/a.jpg.webp")).toEqual([
    400,
    'image: modifier "f_webp" is not known (fit, flip, flop, h, q, rot, v, w)',
  ])
  expect(refusal("flip_1/a.jpg.webp")).toEqual([
    400,
    'image: modifier "flip_1" is not known (fit, flip, flop, h, q, rot, v, w)',
  ])
  expect(refusal("_,w_320/a.jpg.webp")).toEqual([
    400,
    'image: modifier "_" is not known (fit, flip, flop, h, q, rot, v, w)',
  ])
  expect(refusal("/a.jpg.webp")).toEqual([400, 'image: modifier "" is not known (fit, flip, flop, h, q, rot, v, w)'])
  expect(refusal("w_300,h_200,fit_fill/a.jpg.webp")).toEqual([
    400,
    'image: modifiers must be sorted and given once (write "fit_fill,h_200,w_300")',
  ])
  expect(refusal("w_300,w_640/a.jpg.webp")).toEqual([
    400,
    'image: modifiers must be sorted and given once (write "w_300")',
  ])
  expect(refusal("q_0/a.jpg.webp")).toEqual([400, "image: q must be an integer from 1 to 100"])
  expect(refusal("q_101/a.jpg.webp")).toEqual([400, "image: q must be an integer from 1 to 100"])
  expect(refusal("q_075/a.jpg.webp")).toEqual([400, "image: q must be an integer from 1 to 100"])
  expect(refusal("w_0/a.jpg.webp")).toEqual([400, "image: w must be an integer from 1 to 16384"])
  expect(refusal("w_16385/a.jpg.webp")).toEqual([400, "image: w must be an integer from 1 to 16384"])
  expect(refusal("w_3e2/a.jpg.webp")).toEqual([400, "image: w must be an integer from 1 to 16384"])
  expect(refusal("fit_fill,h_-1,w_300/a.jpg.webp")).toEqual([400, "image: h must be an integer from 1 to 16384"])
  expect(refusal("rot_45/a.jpg.webp")).toEqual([400, "image: rot must be 90, 180 or 270"])
  expect(refusal("v_3F9A01C2/a.jpg.webp")).toEqual([400, "image: v must be 8 lower-case hex digits"])
  expect(refusal("fit_cover,h_200,w_300/a.jpg.webp")).toEqual([
    400,
    'image: fit "cover" is not made here (fill, inside, outside)',
  ])
  expect(refusal("fit_contain,h_200,w_300/a.jpg.webp")).toEqual([
    400,
    'image: fit "contain" is not made here (fill, inside, outside)',
  ])
})

test("h and fit come together and need w", () => {
  for (const modifiers of ["h_200,w_300", "fit_inside,w_300", "fit_inside,h_200"]) {
    expect(refusal(`${modifiers}/a.jpg.webp`)).toEqual([400, "image: h and fit go together, with w"])
  }
})

test("the output extension is jpg, png or webp, written last", () => {
  expect(refusal("w_320/a.jpg.gif")).toEqual([400, 'image: output extension ".gif" is not made here (jpg, png, webp)'])
  expect(refusal("w_320/a.jpg.avif")).toEqual([
    400,
    'image: output extension ".avif" is not made here (jpg, png, webp)',
  ])
  expect(refusal("w_320/a.jpg.jpeg")).toEqual([
    400,
    'image: output extension ".jpeg" is not made here (jpg, png, webp)',
  ])
  expect(refusal("w_320/a.jpg.WEBP")).toEqual([
    400,
    'image: output extension ".WEBP" is not made here (jpg, png, webp)',
  ])
  expect(refusal("w_320/photos.d/a")).toEqual([400, 'image: output extension "." is not made here (jpg, png, webp)'])
  expect(refusal("w_320")).toEqual([400, 'image: output extension "." is not made here (jpg, png, webp)'])
})

test("a source that would leave the source dir answers 400", () => {
  for (const source of [
    "..%2F..%2Fetc/passwd",
    "a%2fb.png",
    "a%5Cb.png",
    "%2E%2E/a.png",
    "photos//a.png",
    "./a.png",
    "a%00.png",
    "%E0%A4%A.png",
    "a%5c..%5cb.png",
  ]) {
    expect(refusal(`w_320/${source}.webp`)).toEqual([400, "image: source path escapes the source dir"])
  }
})
