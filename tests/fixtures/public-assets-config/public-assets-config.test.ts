import { expect, test } from "bun:test"
import { mkdir, readFile, writeFile } from "node:fs/promises"
import { join } from "node:path"
import { buildFixture } from "../../utils/app.ts"

const IMMUTABLE = "public, max-age=31536000, immutable"

test("a publicAssets entry answers its files immutable on the bun preset", async () => {
  const fixture = await buildFixture("public-assets-config")
  try {
    const answer = await fixture.fetch("/images/a.png")
    expect(answer.status).toBe(200)
    expect(await answer.text()).toBe("image-a")
    expect(answer.headers.get("cache-control")).toBe(IMMUTABLE)
  } finally {
    await fixture.close()
  }
})

test("the netlify _headers file carries the entry's cache-control", async () => {
  const fixture = await buildFixture("public-assets-config", { preset: "netlify" })
  try {
    expect(await readFile(join(fixture.root, "dist/_headers"), "utf8")).toContain(
      "/images/*\n  cache-control: " + IMMUTABLE,
    )
    expect(await readFile(join(fixture.root, "dist/images/a.png"), "utf8")).toBe("image-a")
  } finally {
    await fixture.close()
  }
})

test("a bad publicAssets shape fails the load with the config message", async () => {
  await expect(
    buildFixture("public-assets-config", { config: { publicAssets: "assets/img" as never } }),
  ).rejects.toThrow("publicAssets must be an array of { dir, baseURL?, maxAge? }")
})

test("a publicAssets file and a public/ file at one path fail the build naming both", async () => {
  const prepare = async (root: string) => {
    await mkdir(join(root, "public/images"), { recursive: true })
    await writeFile(join(root, "public/images/a.png"), "other")
  }
  const failure = await buildFixture("public-assets-config", { prepare }).then(
    () => undefined,
    (error: Error) => error.message,
  )
  expect(failure).toContain("public/images/a.png")
  expect(failure).toContain("assets/img/a.png")
})
