import { expect, test } from "bun:test"
import { mayMeet, sameText } from "./fold.ts"
import { createRouter } from "./router.ts"

const SPELLINGS = [
  "admin",
  "Admin",
  "ADMIN",
  "K",
  "k",
  "\u212a",
  "\u0130",
  "i\u0307",
  "i",
  "\u03c2",
  "\u03c3",
  "\u03a3",
  "\u00df",
  "SS",
]

test("sameText is exact with caseSensitive, and else matches whatever the router does", () => {
  for (const own of SPELLINGS)
    for (const asked of SPELLINGS) {
      expect(sameText(own, asked, true)).toBe(own === asked)
      for (const pattern of [`/${own}`, `/${own}-:id`]) {
        const router = createRouter<true>({ caseSensitive: false })
        router.insert(pattern, true)
        if (router.match(pattern.includes(":") ? `/${asked}-1` : `/${asked}`))
          expect([own, asked, sameText(own, asked, false)]).toEqual([own, asked, true])
      }
    }
  expect(sameText("Admin", "admin", false)).toBe(true)
  expect(sameText("admin", "admins", false)).toBe(false)
})

test("mayMeet is exact with caseSensitive, and else true for any two texts that one text matches", () => {
  for (const a of SPELLINGS)
    for (const b of SPELLINGS) {
      expect(mayMeet(a, b, true)).toBe(a === b)
      if (SPELLINGS.some((asked) => sameText(a, asked, false) && sameText(b, asked, false)))
        expect([a, b, mayMeet(a, b, false)]).toEqual([a, b, true])
    }
  expect(mayMeet("admin", "admins", false)).toBe(false)
})
