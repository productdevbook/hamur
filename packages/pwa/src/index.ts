// Loads hamur so the augmentation below resolves in a program where nothing else imports bare "hamur".
import type {} from "hamur"
import type { PwaOptions } from "./types.ts"

export { default } from "./module.ts"
export type { PwaIcons, PwaOptions } from "./types.ts"

declare module "hamur" {
  interface HamurModuleOptions {
    pwa?: PwaOptions
  }
}
