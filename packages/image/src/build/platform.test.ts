import { join } from "node:path"
import { afterEach, expect, test } from "bun:test"
import { createContext } from "../../../hamur/src/build/context.ts"
import { addBuildLogSink, type LogRecord } from "../../../hamur/src/log/index.ts"
import { createApp, linkPackages, type FakeApp } from "../../../../tests/utils/app.ts"
import { diagnostic } from "hamur/kit"
import { HAMUR_W6024 } from "../diagnostics/HAMUR_W6024.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../../../hamur/src/config/use.ts"))

const TIMEOUT = 60_000
const apps: FakeApp[] = []

afterEach(async () => {
  for (const app of apps.splice(0)) await app.cleanup()
})

async function vercelImagesOf(
  files: Record<string, string>,
  image = "{}",
): Promise<{ images: Record<string, unknown>; lines: string[] }> {
  const app = await createApp(
    { "app/pages/index.ts": `export default () => "home";`, ...files },
    `import m from "@hamur/image";\nimport { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "vercel", use: [m(${image})] }));`,
  )
  apps.push(app)
  await linkPackages(app.root)
  const records: LogRecord[] = []
  const remove = addBuildLogSink({ write: (record) => void records.push(record) })
  try {
    const hamur = await createContext({ rootDir: app.root, dev: false })
    return {
      images: hamur.options.vercel.config.images as Record<string, unknown>,
      lines: records.map((record) => `[${record.bindings.name}] ${record.msg}`),
    }
  } finally {
    remove()
  }
}

test(
  "a quality an Img sets as a literal is in the images.qualities of the Vercel config",
  async () => {
    const { images, lines } = await vercelImagesOf(
      {
        "app/components/Hero.tsx": `export const Hero = () => <Img src="/a.jpg" quality={90} />`,
        "app/components/Card.vue": `<template><Picture src="/b.jpg" quality="55" /></template>`,
      },
      `{ quality: 60 }`,
    )
    expect(images.qualities).toEqual([55, 60, 75, 90])
    expect(lines.filter((line) => line.includes("HAMUR_W6024"))).toEqual([])
  },
  TIMEOUT,
)

test(
  "a quality an Img sets from an expression warns with the file and the ways to list it",
  async () => {
    const { images, lines } = await vercelImagesOf({
      "app/components/Hero.tsx": `export const Hero = ({ level }) => <Img src="/a.jpg" quality={level} />`,
    })
    expect(images.qualities).toEqual([75])
    expect(lines).toContain(`[image] ${diagnostic(HAMUR_W6024, { file: "app/components/Hero.tsx" })}`)
  },
  TIMEOUT,
)
