import { afterEach, expect, test } from "bun:test"
import { readdir } from "node:fs/promises"
import { join } from "node:path"
import { build } from "../../../hamur/src/build/build.ts"
import { createContext } from "../../../hamur/src/build/context.ts"
import { createApp, type FakeApp } from "../../../../tests/utils/app.ts"
import { createImg } from "../adapters/html-img.ts"
import { testImgAttributes } from "../adapters/test/support.ts"

const apps: FakeApp[] = []

afterEach(async () => {
  for (const app of apps.splice(0)) await app.cleanup()
})

const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64",
)

test("a ?placeholder import of a local PNG is a data:image/png URL under 4 KB, and Img writes it as the background in the SSR markup", async () => {
  const app = await createApp({
    "app/pages/index.ts": `import blur from "../blur.png?placeholder";\nexport default () => blur;`,
  })
  apps.push(app)
  await Bun.write(join(app.root, "app/blur.png"), PNG)
  await build(await createContext({ rootDir: app.root }))
  const server = join(app.root, ".output/server")
  const bundle = (
    await Promise.all(
      (await readdir(server, { recursive: true }))
        .filter((file) => file.endsWith(".mjs"))
        .map((file) => Bun.file(join(server, file)).text()),
    )
  ).join("\n")
  const placeholder = /data:image\/png;base64,[A-Za-z0-9+/=]+/.exec(bundle)?.[0]
  expect(placeholder).toBeDefined()
  expect(placeholder!.length).toBeLessThan(4096)
  const html = createImg(testImgAttributes())({ src: "/a.png", alt: "", placeholder, placeholderClass: "blur" })
  expect(html).toContain(
    `style="background-image: url(&quot;${placeholder}&quot;); background-size: cover; background-position: center; background-repeat: no-repeat" class="blur"`,
  )
}, 60_000)
