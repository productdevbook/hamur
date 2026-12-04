import type { TaskTypes } from "hamur/server";
declare module "hamur/server" {
  interface HamurTasks {
    "db:migrate": TaskTypes<typeof import("../../../../../packages/db/src/server/task").default>;
  }
}
