import { afterAll, beforeAll, expect, test } from "bun:test"
import { buildFixture, type Fixture } from "./utils/app.ts"

const postOf = (html: string) =>
  /<p[^>]*data-post="yes"[^>]*>(.*?)<\/p>/s.exec(html)?.[1]?.replace(/<!--.*?-->/gs, "")

for (const framework of ["react", "preact", "vue", "solid"]) {
  let app: Fixture
  beforeAll(async () => void (app = await buildFixture(`mdx-props-${framework}`)), 120_000)
  afterAll(() => app?.close())

  test(`${framework}: an MDX page of app/pages/posts/[id].mdx with meta.props reads the route's params as props.id`, async () => {
    expect(postOf(await app.html("/posts/42"))).toBe("42")
    expect(postOf(await app.html("/posts/7"))).toBe("7")
  })
}
