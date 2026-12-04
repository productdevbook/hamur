import type { AlpineOptions } from "./options.ts"

export { default } from "./module.ts"
export type { AlpineOptions } from "./options.ts"

declare module "hamur" {
  interface HamurModuleOptions {
    alpine?: AlpineOptions
  }
}
