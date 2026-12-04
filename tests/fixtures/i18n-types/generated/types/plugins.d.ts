import type { ProvidesOf } from "hamur/app";
import type plugin_0 from "../../../../../packages/i18n/src/runtime/plugin";
declare module "hamur/app" {
  interface HamurAppProvides extends ProvidesOf<typeof plugin_0> {}
}
