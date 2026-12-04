import { mkdirSync, writeFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { BUILT_IN } from "../packages/scripts/src/build/registry.ts"
import { checkEntryInput } from "../packages/scripts/src/runtime/input-schema.ts"
import type { ScriptRegistryEntry } from "../packages/scripts/src/types.ts"

export const PAGES_DIR = "apps/web/content/12.8-scripts"
export const SAMPLES_DIR = "apps/web/samples/scripts/registry"

/** One valid input per built-in entry; the generator checks each against the entry's own schema. */
export const EXAMPLES: Record<string, Record<string, unknown>> = {
  googleAnalytics: { id: "G-ABCDEF1234" },
  googleTagManager: { id: "GTM-ABC1234" },
  plausibleAnalytics: { domain: "example.com" },
  umamiAnalytics: { websiteId: "d9b3f6f1-2a4c-4f0e-8d57-3c9e1a7b2f10" },
  fathomAnalytics: { site: "ABCDEFGH" },
  cloudflareWebAnalytics: { token: "0123456789abcdef0123456789abcdef" },
  vercelAnalytics: {},
  posthog: { apiKey: "phc_abc123", region: "eu" },
  matomoAnalytics: { matomoUrl: "https://analytics.example.com/", siteId: "1" },
  clarity: { id: "abcdefghij" },
  hotjar: { id: "1234567" },
  metaPixel: { id: "123456789012345" },
  stripe: {},
  intercom: { appId: "abc12345" },
  crisp: { id: "00000000-0000-4000-8000-000000000000" },
  youtubePlayer: {},
  vimeoPlayer: {},
  googleMaps: { apiKey: "AIzaSyExample0123456789abcdefghijklmnop" },
  googleRecaptcha: { siteKey: "6LcExample0123456789abcdefghijklmnopqrst" },
  ahrefsAnalytics: { key: "abcDEF123" },
  bingUet: { id: "12345678" },
  blueskyEmbed: {},
  calendly: {},
  databuddy: { clientId: "abc123def456" },
  googleAdsense: { client: "ca-pub-1234567890123456" },
  googleSignIn: { clientId: "1234567890-abc.apps.googleusercontent.com" },
  instagramEmbed: {},
  leaflet: { version: "1.9.4" },
  lemonSqueezy: {},
  linkedinInsight: { id: "1234567" },
  maplibre: { version: "5.6.0" },
  mixpanel: { token: "0123456789abcdef0123456789abcdef" },
  npm: { packageName: "lodash", file: "dist/lodash.min.js" },
  paypal: { clientId: "AbCdEf0123456789", currency: "EUR" },
  redditPixel: { id: "t2_abc123" },
  rybbit: { siteId: "1" },
  segment: { writeKey: "abcDEF123" },
  snapchatPixel: { id: "123e4567-e89b-42d3-a456-426614174000" },
  speedcurve: { id: "123456789" },
  tiktokPixel: { id: "C1234567890ABCDEF" },
  tawk: { propertyId: "0123456789abcdef01234567", widgetId: "1abcdefgh" },
  usercentrics: { id: "AbCdEf123" },
  xEmbed: {},
  xPixel: { id: "o1abc" },
}

export const kebab = (name: string): string => name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)
const pascal = (name: string): string => name.replace(/^./, (letter) => letter.toUpperCase())

interface Shape {
  keys: string[]
  required: string[]
}

/** The keys of an entry's input, read through its schema: an unknown key's issue lists them, an empty input's issues name the required ones. */
function shapeOf(entry: ScriptRegistryEntry): Shape {
  const standard = entry.schema["~standard"]
  const probe = standard.validate({ unknownKey: true })
  const issues = probe instanceof Promise ? [] : (probe.issues ?? [])
  const listed = /; use (.+)$/.exec(issues[0]?.message ?? "")?.[1]
  const keys = listed ? listed.split(", ") : []
  const empty = standard.validate({})
  const missing = empty instanceof Promise ? [] : (empty.issues ?? [])
  const required = missing
    .filter((issue) => issue.message.endsWith(" is required"))
    .map((issue) => issue.message.split(" ")[0]!)
  return { keys, required }
}

const code = (text: string): string => `\`${text}\``

function samplePage(entry: ScriptRegistryEntry): string {
  const example = EXAMPLES[entry.name]
  if (!example)
    throw new Error(`scripts/registry-pages.ts: no example for the registry entry "${entry.name}"; add it to EXAMPLES`)
  const input = checkEntryInput(entry, example, `scripts: ${entry.name} example`)
  const pairs = Object.entries(input as Record<string, unknown>).map(
    ([key, value]) => `${key}: ${JSON.stringify(value)}`,
  )
  const body = pairs.length ? `{ ${pairs.join(", ")} }` : "{}"
  return `import { defineConfig } from "hamur";\nimport scripts from "@hamur/scripts";\n\nexport default defineConfig({\n  framework: "react",\n  modules: [scripts],\n  scripts: {\n    registry: {\n      ${entry.name}: ${body},\n    },\n  },\n});\n`
}

function flags(privacy: Record<string, boolean | undefined>): string {
  const on = Object.entries(privacy)
    .filter(([, value]) => value)
    .map(([name]) => code(name))
  return on.length ? on.join(", ") : "none"
}

function entryPage(entry: ScriptRegistryEntry): string {
  const { keys, required } = shapeOf(entry)
  const input = checkEntryInput(entry, EXAMPLES[entry.name], `scripts: ${entry.name} example`)
  const src = entry.script(input).src
  const fn = `useScript${pascal(entry.name)}`
  const keyList = keys.length
    ? keys.map((key) => (required.includes(key) ? `${code(key)} (required)` : code(key))).join(", ")
    : "none"
  const rows: string[][] = [
    ["Config key", code(`scripts.registry.${entry.name}`)],
    ["Function", `${code(fn)} of ${code("@hamur/scripts/<library>")}`],
    ["Input keys", keyList],
    ["Default trigger", code(entry.trigger)],
    ["Script", code(src)],
    ["Hosts", entry.hosts.map(code).join(", ")],
    ["Bundle", entry.bundle ? `yes: ${code(`scripts.bundle: ["${entry.name}"]`)}` : "no"],
    [
      "Collection proxy",
      entry.proxy
        ? `yes: ${code(`/_hamur/scripts/p/${entry.proxy.vendor}`)}; flags on by default: ${flags(entry.proxy.privacy as Record<string, boolean | undefined>)}`
        : "no",
    ],
    ["Consent", entry.consent ? "told by `useScriptTriggerConsent`: Google Consent Mode v2" : "none"],
  ]
  const table = ["| | |", "|---|---|", ...rows.map(([name, value]) => `| ${name} | ${value} |`)].join("\n")
  const trigger =
    entry.trigger === "manual"
      ? `It loads when ${code("load()")} is called or when the trigger you pass fires.`
      : "It loads after the app mounted and the first idle callback."
  const bundle = entry.bundle
    ? `List ${code(entry.name)} in ${code("scripts.bundle")} and the build serves the file from your origin with a SHA-384 ${code("integrity")} (see [Bundling](/scripts#bundle-a-script-into-your-build)).`
    : "The file is not bundled: it is served from the vendor's host."
  const proxy = entry.proxy
    ? `With the script bundled, its collection requests go to ${code(`/_hamur/scripts/p/${entry.proxy.vendor}`)} on your origin, which forwards them to ${code(entry.proxy.upstream[0]!)} with the privacy flags applied; see [The privacy proxy](/scripts#the-privacy-proxy).`
    : "The script sends its own requests to the vendor."
  return `# ${code(entry.name)}

The ${code(entry.name)} registry script. It loads ${code(src)} for the input of the example. Call ${code(`${fn}(input, options?)`)} from ${code("@hamur/scripts/<library>")} in a component, or list it under ${code(`scripts.registry.${entry.name}`)} to load it on every page.

${table}

## Example

@include samples/scripts/registry/${kebab(entry.name)}.ts

${trigger} ${bundle} ${proxy}

Every key is checked when the config loads and again in ${code(fn)}: a wrong value stops the build with a message that starts with ${code(`scripts.registry.${entry.name}`)}. The registry list is on the [registry](/scripts/registry) page, and the shared options are in [Scripts](/scripts).
`
}

function indexPage(): string {
  const rows = BUILT_IN.map((entry) => {
    const { keys } = shapeOf(entry)
    return `| [${code(entry.name)}](/scripts/${kebab(entry.name)}) | ${code(`useScript${pascal(entry.name)}`)} | ${keys.length ? keys.map(code).join(", ") : "none"} | ${code(entry.trigger)} | ${entry.bundle ? "yes" : "no"} | ${entry.proxy ? "yes" : "no"} |`
  })
  return `# Registry scripts

${BUILT_IN.length} scripts have a typed input, a default trigger and a page of their own. Each is a ${code("useScript<Name>")} function in every adapter and a key of ${code("scripts.registry")}. The pages and this table are written from the entries by ${code("scripts/registry-pages.ts")}; a test fails when one is out of date or missing.

| Script | Function | Input keys | Default trigger | Bundle | Proxy |
|---|---|---|---|---|---|
${rows.join("\n")}
`
}

/** Every file the registry docs consist of, by path from the repository root. */
export function registryFiles(): Map<string, string> {
  const files = new Map<string, string>()
  files.set(`${PAGES_DIR}/00-registry.md`, indexPage())
  for (const entry of BUILT_IN) {
    files.set(`${PAGES_DIR}/${kebab(entry.name)}.md`, entryPage(entry))
    files.set(`${SAMPLES_DIR}/${kebab(entry.name)}.ts`, samplePage(entry))
  }
  return files
}

if (import.meta.main) {
  const root = join(import.meta.dir, "..")
  for (const [path, text] of registryFiles()) {
    mkdirSync(dirname(join(root, path)), { recursive: true })
    writeFileSync(join(root, path), text)
  }
  console.log(`registry pages: ${BUILT_IN.length} entries written`)
}
