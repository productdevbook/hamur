import { afterAll, beforeAll, expect, test } from "bun:test"
import { mkdir, readdir, writeFile } from "node:fs/promises"
import { join } from "node:path"
import { buildFixture, type Fixture } from "../../../../tests/utils/app.ts"
import image from "../index.ts"
import { BUILT_IN_PROVIDERS } from "../options.ts"

const NAMES = [
  "cloudinary",
  "imgix",
  "imagekit",
  "cloudflareImages",
  "bunny",
  "fastly",
  "sanity",
  "storyblok",
  "contentful",
  "strapi",
  "supabase",
  "uploadcare",
  "twicpics",
  "imgproxy",
  "weserv",
  "ipx",
  "glide",
  "gumlet",
  "hygraph",
  "imageengine",
  "picsum",
  "prepr",
  "prismic",
  "shopify",
  "sirv",
  "strapi5",
  "umbraco",
  "unsplash",
  "wagtail",
  "edgeonePages",
  "netlifyLargeMedia",
  "aliyun",
  "awsAmplify",
  "builderio",
  "caisy",
  "cloudimage",
  "directus",
  "filerobot",
  "flyimg",
  "github",
]
const OTHER_HOSTS = [
  "ucarecdn.com",
  "img2.storyblok.com",
  "cdn.sanity.io",
  "imagedelivery.net",
  "images.ctfassets.net",
  "wsrv.nl",
]

const PAGE = `import { getImage } from "@hamur/image/html";

export default function Home(): string {
  return \`<img src="\${getImage("/a.jpg", { width: 300 }).url}">\`;
}
`

let app: Fixture

beforeAll(async () => {
  app = await buildFixture("image-endpoint", {
    preset: "node",
    config: {
      prerender: { routes: ["/"] },
      app: { scripts: true },
      use: [image({ provider: "cloudinary", providers: { cloudinary: { options: { cloudName: "demo" } } } })],
    },
    prepare: async (root) => {
      await mkdir(join(root, "public"), { recursive: true })
      await writeFile(join(root, "app/pages/index.ts"), PAGE)
    },
  })
}, 120_000)

afterAll(async () => {
  await app?.close()
})

test("every hosted provider is a built-in name with its own file", async () => {
  for (const name of NAMES) {
    expect([name, BUILT_IN_PROVIDERS.includes(name)]).toEqual([name, true])
    const provider = (await import(`./${name}.ts`)).default
    expect([
      name,
      typeof provider.getImage,
      Array.isArray(provider.formats),
      typeof provider.negotiates,
      Array.isArray(provider.fits),
      Array.isArray(provider.modifiers),
    ]).toEqual([name, "function", true, "boolean", true, true])
  }
})

test("a build that configures only cloudinary has no other provider's base URL in its client bundle", async () => {
  const dir = join(app.root, ".output/public/_hamur")
  const files = (await readdir(dir, { recursive: true })).filter((file) => file.endsWith(".js"))
  expect(files.length).toBeGreaterThan(0)
  const text = (await Promise.all(files.map((file) => Bun.file(join(dir, file)).text()))).join("\n")
  expect(text).toContain("res.cloudinary.com")
  for (const host of OTHER_HOSTS) expect([host, text.includes(host)]).toEqual([host, false])
})
