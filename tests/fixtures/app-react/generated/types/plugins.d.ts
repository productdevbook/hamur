import type { ProvidesOf } from "hamur/app";
import type plugin_0 from "../../app/plugins/client-only.client";
import type plugin_1 from "../../app/plugins/order";
import type plugin_2 from "../../app/plugins/server-only.server";
declare module "hamur/app" {
  interface HamurAppProvides extends ProvidesOf<typeof plugin_0>, ProvidesOf<typeof plugin_1>, ProvidesOf<typeof plugin_2> {}
  interface HamurPluginNames {
    "client-only": true;
    "order": true;
    "server-only": true;
  }
}
