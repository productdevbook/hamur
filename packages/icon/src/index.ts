import type { IconOptions } from "./types.ts"

export { default } from "./module.ts"
export type { IconifyIcon, IconifyJSON, IconOptions, IconProps } from "./types.ts"

declare module "hamur" {
  interface HamurModuleOptions {
    icon?: IconOptions
  }
}
