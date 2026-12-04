import type { ProvidesOf } from "hamur/app";
import type plugin_0 from "../../app/plugins/quiet";
import type plugin_1 from "../../app/plugins/track";
declare module "hamur/app" {
  interface HamurAppProvides extends ProvidesOf<typeof plugin_0>, ProvidesOf<typeof plugin_1> {}
  interface HamurPluginNames {
    "quiet": true;
    "track": true;
  }
}
