import type { FontFaceData, FontProvider, FontsOptions } from "./types.ts"

export { default } from "./module.ts"
export type {
  FontDefaults,
  FontFaceData,
  FontFamilyOptions,
  FontFormat,
  FontProvider,
  FontResolution,
  FontsOptions,
  ResolveFontOptions,
} from "./types.ts"

declare module "hamur" {
  interface HamurModuleOptions {
    fonts?: FontsOptions
  }
  interface HamurHooks {
    /** Once in `modules:done`; add a provider or replace one by name. */
    "fonts:providers": (providers: Record<string, FontProvider>) => void | Promise<void>
    /** A family's faces as written and the absolute paths of their files, once per family. */
    "fonts:resolved": (resolved: { family: string; faces: FontFaceData[]; files: string[] }) => void | Promise<void>
  }
}
