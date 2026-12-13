import { afterEach, expect, test } from "bun:test"
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { HOST_ALIASES, PRESETS } from "../packages/hamur/src/presets/index.ts"
import { PRESET_TIERS, type PresetTierRow } from "../packages/hamur/src/presets/tiers.ts"
import { checkPresetTiers } from "./check-preset-tiers.ts"

const roots: string[] = []

const check = `jobs:
  conformance:
    strategy:
      matrix:
        presets: ["bun vercel"]
`

const smoke = (message: string, guard = true) => `jobs:
  deploy:
    env:
      HAS_X: \${{ secrets.X_TOKEN != '' }}
    steps:
      - name: Skip without a token
        if: env.HAS_X != 'true'
        run: |
${guard ? '          if [ "$REPO" = productdevbook/hamur ] && [ "$REF" = refs/heads/main ]; then\n            echo "' + message + '"\n            exit 1\n          fi\n' : ""}          echo "::notice::X_TOKEN is empty"
      - uses: actions/checkout
`

const GOOD = "::error::X_TOKEN is empty; the x deploy of a push to main cannot be skipped"

function tree(smokeText = smoke(GOOD)): string {
  const root = mkdtempSync(join(tmpdir(), "hamur-tiers-"))
  roots.push(root)
  const files: Record<string, string> = {
    ".github/workflows/check.yml": check,
    ".github/workflows/cloudflare-smoke.yml": smokeText,
    ".github/workflows/netlify-smoke.yml": smokeText,
    ".github/workflows/vercel.yml": smokeText.replace("  deploy:", "  vercel-deploy:"),
    "tests/a.test.ts": "",
  }
  for (const [path, content] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true })
    writeFileSync(join(root, path), content)
  }
  return root
}

afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true })
})

const rows: Record<string, PresetTierRow> = {
  bun: { tier: "run", jobs: ["check.yml#conformance"] },
  vercel: { tier: "deployed", jobs: ["vercel.yml#vercel-deploy", "check.yml#conformance"] },
  static: { tier: "built", jobs: ["tests/a.test.ts"] },
}
const input = { tiers: rows, presets: ["bun", "vercel", "static"], aliases: [] }

test("a table that matches the workflows has no violation", () => {
  expect(checkPresetTiers(tree(), input)).toEqual([])
})

test("a built-in preset or host alias without a row fails", () => {
  expect(checkPresetTiers(tree(), { ...input, presets: [...input.presets, "edge"], aliases: ["render"] })).toEqual([
    "edge: a built-in preset with no row in tiers.ts",
    "render: a built-in preset with no row in tiers.ts",
  ])
})

test("a tier that disagrees with the conformance matrix or the smoke workflows fails", () => {
  const errors = checkPresetTiers(tree(), {
    ...input,
    tiers: {
      ...rows,
      bun: { tier: "built", jobs: ["check.yml#conformance"] },
      vercel: { tier: "deployed", jobs: ["tests/a.test.ts"] },
      static: { tier: "deployed", jobs: ["tests/a.test.ts"] },
    },
  })
  expect(errors).toContain("bun: tier built but check.yml#conformance runs it")
  expect(errors).toContain("vercel: in the conformance matrix, but check.yml#conformance is not among its jobs")
  expect(errors).toContain("vercel: tier deployed without a smoke workflow job")
  expect(errors).toContain("static: tier deployed without a smoke workflow job")
})

test("a job that names no workflow job or test file fails", () => {
  const errors = checkPresetTiers(tree(), {
    ...input,
    tiers: { ...rows, static: { tier: "built", jobs: ["check.yml#nothing", "tests/missing.test.ts"] } },
  })
  expect(errors).toEqual([
    'static: "check.yml#nothing" names no workflow job',
    'static: "tests/missing.test.ts" names no test file',
  ])
})

test("a smoke workflow whose secret check skips on a push to main fails", () => {
  const errors = checkPresetTiers(tree(smoke(GOOD, false)), input)
  expect(errors.length).toBe(6)
  expect(errors[0]).toContain("must print")
  expect(errors[1]).toContain("must fail there")
})

test("a secret check that names the wrong message fails", () => {
  expect(checkPresetTiers(tree(smoke("::error::X_TOKEN is empty")), input)[0]).toContain("must print")
})

test("the table of the repository matches its workflows", () => {
  expect(
    checkPresetTiers(join(import.meta.dir, ".."), {
      tiers: PRESET_TIERS,
      presets: PRESETS.map((preset) => preset.name),
      aliases: HOST_ALIASES,
    }),
  ).toEqual([])
})
