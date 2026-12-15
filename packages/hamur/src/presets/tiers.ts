export type PresetTier = "deployed" | "run" | "built"

export interface PresetTierRow {
  tier: PresetTier
  /** What proves the tier: `<workflow file>#<job>` of `.github/workflows/`, or a test file from the repository root. */
  jobs: string[]
}

/** Every built-in preset and host alias by name; `scripts/check-preset-tiers.ts` checks it against the workflows and the tests. */
export const PRESET_TIERS: Record<string, PresetTierRow> = {
  cloudflare: {
    tier: "deployed",
    jobs: [
      "cloudflare-smoke.yml#cloudflare-deploy",
      "tests/cloudflare-smoke.ts",
      "check.yml#conformance",
      "check.yml#workerd",
      "check.yml#wrangler-dev",
    ],
  },
  vercel: {
    tier: "deployed",
    jobs: [
      "vercel.yml#vercel-deploy",
      "tests/vercel-smoke.ts",
      "tests/vercel-smoke-bun.ts",
      "tests/vercel-smoke-edge.ts",
      "check.yml#conformance",
    ],
  },
  netlify: {
    tier: "deployed",
    jobs: ["netlify-smoke.yml#netlify-deploy", "tests/netlify-smoke.ts", "check.yml#conformance"],
  },
  "netlify-edge": { tier: "deployed", jobs: ["netlify-smoke.yml#netlify-deploy", "tests/netlify-smoke-edge.ts"] },
  bun: {
    tier: "run",
    jobs: [
      "check.yml#conformance",
      "packages/hamur/src/presets/bun.test.ts",
      "packages/hamur/src/presets/serve.slow.test.ts",
    ],
  },
  node: {
    tier: "run",
    jobs: [
      "check.yml#conformance",
      "packages/hamur/src/presets/node.test.ts",
      "packages/hamur/src/presets/serve.slow.test.ts",
    ],
  },
  static: { tier: "run", jobs: ["check.yml#conformance"] },
  render: {
    tier: "run",
    jobs: [
      "check.yml#conformance",
      "packages/hamur/src/presets/traits.test.ts",
      "packages/hamur/src/presets/features.test.ts",
    ],
  },
  koyeb: {
    tier: "run",
    jobs: [
      "check.yml#conformance",
      "packages/hamur/src/presets/traits.test.ts",
      "packages/hamur/src/presets/features.test.ts",
    ],
  },
  heroku: {
    tier: "run",
    jobs: [
      "check.yml#conformance",
      "packages/hamur/src/presets/traits.test.ts",
      "packages/hamur/src/presets/features.test.ts",
    ],
  },
  cleavr: {
    tier: "run",
    jobs: [
      "check.yml#conformance",
      "packages/hamur/src/presets/traits.test.ts",
      "packages/hamur/src/presets/features.test.ts",
    ],
  },
  flightcontrol: {
    tier: "run",
    jobs: [
      "check.yml#conformance",
      "packages/hamur/src/presets/traits.test.ts",
      "packages/hamur/src/presets/features.test.ts",
    ],
  },
  upsun: {
    tier: "run",
    jobs: [
      "check.yml#conformance",
      "packages/hamur/src/presets/traits.test.ts",
      "packages/hamur/src/presets/features.test.ts",
    ],
  },
  zerops: {
    tier: "run",
    jobs: [
      "check.yml#conformance",
      "packages/hamur/src/presets/traits.test.ts",
      "packages/hamur/src/presets/features.test.ts",
    ],
  },
  alwaysdata: {
    tier: "run",
    jobs: [
      "check.yml#conformance",
      "packages/hamur/src/presets/traits.test.ts",
      "packages/hamur/src/presets/features.test.ts",
    ],
  },
  digitalocean: {
    tier: "run",
    jobs: [
      "check.yml#conformance",
      "packages/hamur/src/presets/traits.test.ts",
      "packages/hamur/src/presets/features.test.ts",
    ],
  },
  "cloud-run": {
    tier: "run",
    jobs: [
      "check.yml#conformance",
      "packages/hamur/src/presets/traits.test.ts",
      "packages/hamur/src/presets/features.test.ts",
    ],
  },
  "cloudflare-static": {
    tier: "built",
    jobs: [
      "packages/hamur/src/presets/static-variants.test.ts",
      "check.yml#wrangler-dev",
      "tests/workers-assets-dev.test.ts",
    ],
  },
  "cloudflare-pages": {
    tier: "built",
    jobs: [
      "packages/hamur/src/presets/cloudflare-pages.test.ts",
      "check.yml#wrangler-dev",
      "tests/pages-dev.test.ts",
      "tests/access-rules.test.ts",
    ],
  },
  "cloudflare-pages-static": {
    tier: "built",
    jobs: ["packages/hamur/src/presets/static-variants.test.ts", "packages/hamur/src/presets/base-url.test.ts"],
  },
  "vercel-static": {
    tier: "built",
    jobs: ["packages/hamur/src/presets/static-variants.test.ts", "packages/hamur/src/presets/base-url.test.ts"],
  },
  "netlify-static": {
    tier: "built",
    jobs: ["packages/hamur/src/presets/static-variants.test.ts", "packages/hamur/src/presets/base-url.test.ts"],
  },
  "zeabur-static": {
    tier: "built",
    jobs: ["packages/hamur/src/presets/static-variants.test.ts", "packages/hamur/src/presets/base-url.test.ts"],
  },
  "github-pages": {
    tier: "built",
    jobs: ["packages/hamur/src/presets/static-variants.test.ts", "packages/hamur/src/presets/base-url.test.ts"],
  },
  "gitlab-pages": {
    tier: "built",
    jobs: ["packages/hamur/src/presets/static-variants.test.ts", "packages/hamur/src/presets/base-url.test.ts"],
  },
  standard: { tier: "run", jobs: ["check.yml#conformance", "packages/hamur/src/presets/standard.test.ts"] },
  "aws-lambda": { tier: "run", jobs: ["check.yml#conformance", "packages/hamur/src/presets/aws-lambda.test.ts"] },
  "node-middleware": { tier: "built", jobs: ["packages/hamur/src/presets/node-middleware.test.ts"] },
  "lambda-edge": {
    tier: "built",
    jobs: ["packages/hamur/src/presets/lambda-edge.test.ts", "packages/hamur/src/presets/edge.test.ts"],
  },
  "aws-amplify": { tier: "built", jobs: ["packages/hamur/src/presets/aws-amplify.test.ts"] },
  "azure-swa": { tier: "built", jobs: ["packages/hamur/src/presets/azure.test.ts"] },
  "azure-functions": { tier: "built", jobs: ["packages/hamur/src/presets/azure.test.ts"] },
  "edgeone-pages": { tier: "built", jobs: ["packages/hamur/src/presets/edgeone.test.ts"] },
  zeabur: { tier: "built", jobs: ["packages/hamur/src/presets/zeabur-stormkit-zephyr.test.ts"] },
  stormkit: { tier: "built", jobs: ["packages/hamur/src/presets/zeabur-stormkit-zephyr.test.ts"] },
  zephyr: { tier: "built", jobs: ["packages/hamur/src/presets/zeabur-stormkit-zephyr.test.ts"] },
  "firebase-app-hosting": { tier: "built", jobs: ["packages/hamur/src/presets/firebase.test.ts"] },
  "iis-node": { tier: "built", jobs: ["packages/hamur/src/presets/iis.test.ts"] },
  "iis-handler": { tier: "built", jobs: ["packages/hamur/src/presets/iis.test.ts"] },
  "bun-compile": { tier: "built", jobs: ["packages/hamur/src/presets/bun-compile.test.ts"] },
}
