import { add } from "./commands/add.ts"
import { audit } from "./commands/audit.ts"
import { build, generate } from "./commands/build.ts"
import { cms } from "./commands/cms.ts"
import { agents } from "./commands/agents.ts"
import { cleanup } from "./commands/cleanup.ts"
import { upgrade } from "./commands/upgrade.ts"
import { migrate } from "./commands/migrate.ts"
import { moduleCommand } from "./commands/module.ts"
import { buildModuleCommand } from "./commands/build-module.ts"
import { createKey } from "./commands/create-key.ts"
import { db } from "./commands/db.ts"
import { deploy } from "./commands/deploy.ts"
import { dev } from "./commands/dev.ts"
import { docs } from "./commands/docs.ts"
import { down, up } from "./commands/maintenance.ts"
import { i18n } from "./commands/i18n.ts"
import { info } from "./commands/info.ts"
import { preview } from "./commands/preview.ts"
import { init } from "./commands/init.ts"
import { packageCommand } from "./commands/package.ts"
import { inspect } from "./commands/inspect.ts"
import { routes } from "./commands/routes.ts"
import { task } from "./commands/task.ts"
import { typecheck } from "./commands/typecheck.ts"
import { typegen } from "./commands/typegen.ts"
import { warm } from "./commands/warm.ts"
import type { Command } from "./types.ts"

export const commands: Command[] = [
  dev,
  build,
  preview,
  deploy,
  generate,
  typegen,
  typecheck,
  task,
  down,
  up,
  db,
  i18n,
  cms,
  init,
  add,
  moduleCommand,
  upgrade,
  migrate,
  agents,
  cleanup,
  info,
  docs,
  createKey,
  warm,
  audit,
  routes,
  inspect,
  buildModuleCommand,
  packageCommand,
]

export function findCommand(name: string): Command | undefined {
  return commands.find((command) => command.name === name)
}
