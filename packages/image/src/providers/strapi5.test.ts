import { expect, test } from "bun:test"
import strapi from "./strapi.ts"
import provider from "./strapi5.ts"

test("strapi5 builds the URLs of strapi", () => {
  const ctx = { modifiers: { width: 640 }, options: { origin: "http://localhost:1337" }, baseURL: "/" }
  expect(provider).toBe(strapi)
  expect(provider.getImage("/uploads/photo_8fa6d.jpg", ctx)).toBe(
    "http://localhost:1337/uploads/medium_photo_8fa6d.jpg",
  )
})
