// Loads @hamur/content so the augmentation below resolves.
import type {} from "@hamur/content"

export { default } from "./module.ts"
export type { CmsEntry, CmsMenuItem, CmsOptions, CmsTenant } from "./types.ts"

declare module "@hamur/content" {
  /** A collection a site makes in the admin is known at run time only; `hamur cms pull` types the base site's. */
  interface HamurRunTimeCollections {
    [name: string]: import("./types.ts").CmsEntry
  }
}
