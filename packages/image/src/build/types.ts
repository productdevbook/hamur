import { addTypeTemplate, createResolver } from "hamur/kit"
import type { ImageBuildOptions } from "../types.ts"
import { providerNames } from "./runtime.ts"

/** The provider and preset names the build knows, as the registries `HamurImageProvider` and `HamurImagePreset` read; the first line pulls the module's `#hamur/image/*` declarations into every program that reads the file. */
export function typesTemplate(options: ImageBuildOptions): string {
  const entries = (names: string[]) => names.map((name) => `    ${JSON.stringify(name)}: true;`).join("\n")
  return `/// <reference path="${createResolver(import.meta.url).resolve("../env.d.ts")}" />
declare module "@hamur/image" {
  interface HamurImageProviders {
${entries(providerNames(options))}
  }
  interface HamurImagePresets {
${entries(Object.keys(options.presets))}
  }
}
export {};
`
}

export function setupTypes(options: ImageBuildOptions): void {
  addTypeTemplate({ filename: "image.d.ts", getContents: () => typesTemplate(options) })
}
