import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { mkdir, mkdtemp, realpath, rm, symlink } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join, relative, resolve } from "node:path"
import { diagnostic, importPath } from "hamur/kit"
import { createContext } from "../../../hamur/src/build/context.ts"
import { createApp, linkPackages } from "../../../../tests/utils/app.ts"
import { scanTemplates, styleWarnings, templatesModule, templateTypes } from "./templates.ts"
import { posix } from "../../../../tests/utils/paths.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../../../hamur/src/config/use.ts"))

const REPO = resolve(import.meta.dir, "../../../..")
const TIMEOUT = 120_000

async function tscErrors(root: string, project: string): Promise<string[]> {
  const child = Bun.spawn([join(REPO, "node_modules/.bin/tsc"), "--noEmit", "-p", join(root, project)], {
    cwd: root,
    stdout: "pipe",
    stderr: "pipe",
    env: { ...process.env, NO_COLOR: "1" },
  })
  const output = await new Response(child.stdout).text()
  await child.exited
  return output
    .split("\n")
    .filter((line) => line.includes("error TS"))
    .map((line) => line.replace(/^(\S+)\((\d+),\d+\): error TS.*$/, "$1:$2"))
}

describe("the scan", () => {
  let root: string
  const write = (file: string, text: string) => Bun.write(join(root, file), text)

  beforeAll(async () => {
    root = await mkdtemp(join(tmpdir(), "hamur-mail-templates-"))
    await write("app/mail/Welcome.tsx", "export default () => <p>app</p>")
    await write("app/mail/Styled.vue", "<template><p>x</p></template>\n<style scoped>p { color: red }</style>\n")
    await write("app/mail/Quiet.vue", "<!-- no <style> here -->\n<template><p>x</p></template>\n")
    await write("app/mail/Layout.tsx", "export const Layout = () => <p>helper</p>")
    await write("app/mail/footer.tsx", "export default () => <p>lower</p>")
    await write("app/mail/Welcome.test.tsx", "export default 1")
    await write("layer/app/mail/Welcome.tsx", "export default () => <p>layer</p>")
    await write("layer/app/mail/Reset.tsx", "export default () => <p>layer</p>")
  })
  afterAll(() => rm(root, { recursive: true, force: true }))

  const scan = (extensions: string[]) =>
    scanTemplates([join(root, "app"), join(root, "layer/app")], extensions).map(({ name, file }) => [
      name,
      posix(relative(root, file)),
    ])

  test("reads the app and its layers by name, the app's file first, for the adapter's extensions", () => {
    expect(scan([".tsx", ".jsx"])).toEqual([
      ["Reset", "layer/app/mail/Reset.tsx"],
      ["Welcome", "app/mail/Welcome.tsx"],
    ])
    expect(scan([".vue"])).toEqual([
      ["Quiet", "app/mail/Quiet.vue"],
      ["Styled", "app/mail/Styled.vue"],
    ])
    expect(scanTemplates([join(root, "none")], [".tsx"])).toEqual([])
  })

  test("a style block warns, word for word", () => {
    expect(styleWarnings(root, scanTemplates([join(root, "app")], [".vue"]))).toEqual([
      diagnostic(
        {
          code: "HAMUR_W6707",
          message: "app/mail/Styled.vue has a <style> block; mail clients drop it, so write styles inline",
        },
        {},
      ),
    ])
  })

  test("the adapter is imported only when there is a template", () => {
    const at = { importPath: (file: string) => importPath("/app/.hamur/virtual/server/mail/templates.ts", file) }
    const module = templatesModule(
      [],
      () => {
        throw new Error("resolved")
      },
      at,
    )
    expect(module).toContain("export const renderComponent = undefined;")
    expect(templatesModule([{ name: "A", file: "/app/mail/a.tsx" }], () => "/server.ts", at)).toBe(
      `export { renderComponent } from "../../../../../server.ts";\nexport const templates = {\n  A: () => import("../../../../mail/a.tsx"),\n};\n`,
    )
  })
})

describe("MailTemplates", () => {
  test(
    "typegen writes each template's props; sendMail with a wrong template or prop fails tsc",
    async () => {
      const app = await createApp(
        {
          "app/pages/index.ts": `export default () => "home";`,
          "app/mail/Welcome.ts":
            "export default function Welcome(props: { name: string }): string {\n  return `<h1>Welcome, ${props.name}</h1>`;\n}\n",
          "server/checks.ts": [
            `import { sendMail } from "@hamur/mail/server";`,
            `const base = { to: "ada@x.dev", subject: "Hi" };`,
            `export const right = sendMail({ ...base, template: "Welcome", props: { name: "x" } });`,
            `export const html = sendMail({ ...base, html: "<p>x</p>" });`,
            `export const prop = sendMail({ ...base, template: "Welcome", props: { nme: "x" } });`,
            `export const name = sendMail({ ...base, template: "Welcom", props: { name: "x" } });`,
            "",
          ].join("\n"),
        },
        `import mail from "@hamur/mail";\nimport { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", use: [mail({ from: "hello@acme.dev" })] }));`,
      )
      try {
        await linkPackages(app.root)
        await mkdir(join(app.root, "node_modules/@types"), { recursive: true })
        await symlink(join(REPO, "node_modules/@types/bun"), join(app.root, "node_modules/@types/bun"))
        await createContext({ rootDir: app.root })
        expect(await Bun.file(join(app.root, ".hamur/types/mail.d.ts")).text()).toContain(
          `Welcome: MailProps<typeof import("../../app/mail/Welcome.ts").default>;`,
        )
        const errors = await tscErrors(await realpath(app.root), ".hamur/tsconfig.json")
        expect(errors.filter((line) => line.startsWith("server/checks.ts"))).toEqual([
          "server/checks.ts:5",
          "server/checks.ts:6",
        ])
      } finally {
        await app.cleanup()
      }
    },
    TIMEOUT,
  )

  test(
    "an Angular template's props are its inputs",
    async () => {
      const root = await realpath(await mkdtemp(join(tmpdir(), "hamur-mail-angular-")))
      try {
        const welcome = join(root, "Welcome.ts")
        await Bun.write(
          welcome,
          `import { input } from "@angular/core"\nexport default class Welcome {\n  readonly name = input.required<string>()\n  shown(): string {\n    return this.name()\n  }\n}\n`,
        )
        await Bun.write(
          join(root, "types/mail.d.ts"),
          templateTypes([{ name: "Welcome", file: welcome }], join(root, "types"), "angular"),
        )
        await Bun.write(
          join(root, "checks.ts"),
          [
            `import type { MailTemplates } from "@hamur/mail"`,
            `export const right: MailTemplates["Welcome"] = { name: "x" }`,
            `export const type: MailTemplates["Welcome"] = { name: 1 }`,
            `export const prop: MailTemplates["Welcome"] = { nme: "x" }`,
            `export const method: MailTemplates["Welcome"] = { shown: "x" }`,
            "",
          ].join("\n"),
        )
        await Bun.write(
          join(root, "tsconfig.json"),
          JSON.stringify({
            extends: join(REPO, "tsconfig/base.json"),
            compilerOptions: {
              typeRoots: [join(REPO, "node_modules/@types")],
              paths: {
                hamur: [join(REPO, "packages/hamur/src/index.ts")],
                "hamur/*": [join(REPO, "packages/hamur/src/*/index.ts")],
                "@hamur/mail": [join(REPO, "packages/mail/src/index.ts")],
                "@angular/*": [join(REPO, "packages/adapter-angular/node_modules/@angular/*")],
              },
            },
            files: ["types/mail.d.ts", "checks.ts"],
          }),
        )
        const errors = await tscErrors(root, "tsconfig.json")
        expect(errors.filter((line) => line.startsWith("checks.ts"))).toEqual([
          "checks.ts:3",
          "checks.ts:4",
          "checks.ts:5",
        ])
      } finally {
        await rm(root, { recursive: true, force: true })
      }
    },
    TIMEOUT,
  )
})
