import { expect, test } from "bun:test"
import { join } from "node:path"

const GITHUB = join(import.meta.dir, "../.github")

type Field = { type: string; id?: string; validations?: { required?: boolean } }
type Form = { name: string; body: Field[] }

const parse = async (file: string) => Bun.YAML.parse(await Bun.file(join(GITHUB, file)).text()) as any

test("bug.yml requires adapter, preset, runtime version, hamur info and a reproduction", async () => {
  const form = (await parse("ISSUE_TEMPLATE/bug.yml")) as Form
  const required = form.body.filter((f) => f.validations?.required).map((f) => f.id)
  expect(required).toEqual(["adapter", "preset", "runtime", "info", "reproduction"])
  const info = form.body.find((f) => f.id === "info") as Field & { attributes: { label: string } }
  expect(info.attributes.label).toBe("hamur info")
})

test("feature.yml parses with a problem and a proposal", async () => {
  const form = (await parse("ISSUE_TEMPLATE/feature.yml")) as Form
  expect(form.body.filter((f) => f.validations?.required).map((f) => f.id)).toEqual(["problem", "proposal"])
})

test("config.yml turns blank issues off and sends questions to Discussions", async () => {
  const config = await parse("ISSUE_TEMPLATE/config.yml")
  expect(config.blank_issues_enabled).toBe(false)
  expect(config.contact_links[0].url).toBe("https://github.com/productdevbook/hamur/discussions")
})

test("the issue forms use labels of the public repository", async () => {
  expect(((await parse("ISSUE_TEMPLATE/bug.yml")) as any).labels).toEqual(["type: bug"])
  expect(((await parse("ISSUE_TEMPLATE/feature.yml")) as any).labels).toEqual(["type: feature"])
})

test("the bug form names every adapter", async () => {
  const form = (await parse("ISSUE_TEMPLATE/bug.yml")) as any
  const adapter = form.body.find((f: Field) => f.id === "adapter")
  for (const name of ["html", "react", "vue", "preact", "svelte", "solid", "angular"]) {
    expect(adapter.attributes.description).toContain(name)
  }
})
