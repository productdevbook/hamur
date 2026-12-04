// Loads hamur so the augmentation below resolves in a program where nothing else imports bare "hamur".
import type {} from "hamur"
import type { DevtoolsOptions } from "./options.ts"

export { default } from "./module.ts"
export type { DevtoolsOptions } from "./options.ts"

declare module "hamur" {
  interface HamurModuleOptions {
    devtools?: DevtoolsOptions
  }
}
