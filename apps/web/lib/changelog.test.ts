import { expect, test } from "bun:test"
import { join } from "node:path"
import { changelogSource } from "../build/changelog-source.ts"
import { asked, gist, inNumbers, isBreaking, readChangelog, releasePath } from "./changelog.ts"

const URL = "https://github.com/a/b"

const { releases, earlier } = readChangelog(`# Changelog

## 1.2.0 (2026-12-20)

One **big** thing:

- a list

### Move an app

Run \`hamur migrate\`.

### 🚨 Breaking Changes

- **core**:
  - The old name is gone. Use \`next\` - by [@a](${URL}) in [#12](${URL}/pull/12) ([abcdef1](${URL}/commit/abcdef1))
  - Nothing to do here

### 🐞 Bug Fixes

- Keep <b> as text ([abcdef2](${URL}/commit/abcdef2))

##### [View changes on GitHub](${URL}/compare/v1.1.0...v1.2.0)

## 1.1.0 (2026-12-01)

Upgrade with \`bun update\`.

## Earlier releases

See [GitHub](${URL}/releases).
`)

test("a release is its version, its date, its text and its changes by group", () => {
  const [latest] = releases
  expect(releases.map(({ version, date }) => `${version} ${date}`)).toEqual(["1.2.0 2026-12-20", "1.1.0 2026-12-01"])
  expect(latest!.guide).toStartWith("### Move an app")
  expect(latest!.compare).toBe(`${URL}/compare/v1.1.0...v1.2.0`)
  expect(latest!.groups[0]!.changes[0]).toEqual({
    scope: "core",
    text: "The old name is gone. Use <code>next</code>",
    ref: { label: "#12", url: `${URL}/pull/12` },
  })
  expect(latest!.groups[1]!.changes[0]).toEqual({
    text: "Keep &lt;b&gt; as text",
    ref: { label: "abcdef2", url: `${URL}/commit/abcdef2` },
  })
  expect(earlier).toContain(`<a href="${URL}/releases"`)
})

test("a release says what it is about, what it asks of an app and how much changed", () => {
  const [latest, before] = releases
  expect(gist(latest!)).toBe("One <strong>big</strong> thing.")
  expect(gist(before!)).toBe("")
  expect(asked(latest!)).toEqual({ first: ["The old name is gone."], more: 1 })
  expect(inNumbers(latest!)).toBe("2 breaking changes, 1 fix")
  expect([latest!, before!].map(isBreaking)).toEqual([true, false])
})

test("every version of CHANGELOG.md is read, and each has an address without a dot", async () => {
  const text = await Bun.file(join(import.meta.dir, "../../../CHANGELOG.md")).text()
  const versions = [...text.matchAll(/^## (\d\S*) \(/gm)].map((match) => match[1]!)
  const read = readChangelog(await changelogSource()).releases.map(({ version }) => version)
  expect(read).toEqual(versions)
  const paths = read.map(releasePath)
  expect(new Set(paths).size).toBe(paths.length)
  expect(paths.filter((path) => path.includes("."))).toEqual([])
})
