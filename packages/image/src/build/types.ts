import { addTypeTemplate, createResolver } from "hamur/kit"
import type { ImageBuildOptions, ImageProvider } from "../types.ts"
import { providerNames } from "./runtime.ts"

const FACTORIES: Record<string, () => Promise<ImageProvider>> = {
  hamur: async () => (await import("../providers/hamur-url.ts")).createHamurProvider({}),
  vercel: async () => (await import("../providers/vercel-url.ts")).createVercelProvider([]),
}

/** The keys a provider's `modifiers` lists, as a type: `never` for none, `string` for a custom provider, which takes any. */
async function modifierKeys(name: string, options: ImageBuildOptions): Promise<string> {
  const entry = options.providers[name]
  if (entry?.file !== undefined) return "string"
  const builtIn = entry?.builtIn ?? name
  const provider =
    FACTORIES[builtIn] === undefined
      ? ((await import(`../providers/${builtIn}.ts`)) as { default: ImageProvider }).default
      : await FACTORIES[builtIn]()
  return provider.modifiers.length ? provider.modifiers.map((key) => JSON.stringify(key)).join(" | ") : "never"
}

/** The provider and preset names the build knows, as the registries `HamurImageProvider` and `HamurImagePreset` read, each provider with the modifier keys it lists; the first line pulls the module's `#hamur/image/*` declarations into every program that reads the file. */
export async function typesTemplate(options: ImageBuildOptions): Promise<string> {
  const names = providerNames(options)
  const keys = await Promise.all(names.map((name) => modifierKeys(name, options)))
  const providers = names.map((name, i) => `    ${JSON.stringify(name)}: ${keys[i]};`).join("\n")
  const presets = Object.keys(options.presets)
    .map((name) => `    ${JSON.stringify(name)}: true;`)
    .join("\n")
  return `/// <reference path="${createResolver(import.meta.url).resolve("../env.d.ts")}" />
declare module "@hamur/image" {
  interface HamurImageProviders {
${providers}
  }
  interface HamurImagePresets {
${presets}
  }
}
export {};
`
}

export function setupTypes(options: ImageBuildOptions): void {
  addTypeTemplate({ filename: "image.d.ts", getContents: () => typesTemplate(options) })
}
