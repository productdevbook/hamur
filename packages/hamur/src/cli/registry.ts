import type { CommandEntry } from "./types.ts"

export const commands: CommandEntry[] = [
  {
    name: "dev",
    summary: "Start the dev server with HMR",
    load: () => import("./commands/dev.ts").then((module) => module.dev),
  },
  {
    name: "build",
    summary: "Build for production into .output/",
    load: () => import("./commands/build.ts").then((module) => module.build),
  },
  {
    name: "preview",
    summary: "Run the built output",
    load: () => import("./commands/preview.ts").then((module) => module.preview),
  },
  {
    name: "deploy",
    summary: "Deploy the build with the platform's own CLI",
    load: () => import("./commands/deploy.ts").then((module) => module.deploy),
  },
  {
    name: "generate",
    summary: "Build the static variant of the selected preset and prerender every route",
    load: () => import("./commands/build.ts").then((module) => module.generate),
  },
  {
    name: "typegen",
    summary: "Write .hamur/tsconfig.json and .hamur/types without building",
    load: () => import("./commands/typegen.ts").then((module) => module.typegen),
  },
  {
    name: "typecheck",
    summary: "Write the types, then run the app's own type checker",
    load: () => import("./commands/typecheck.ts").then((module) => module.typecheck),
  },
  {
    name: "task",
    summary: "List the server tasks, or run one and print its result",
    load: () => import("./commands/task.ts").then((module) => module.task),
  },
  {
    name: "down",
    summary: "Put the app in maintenance mode",
    load: () => import("./commands/maintenance.ts").then((module) => module.down),
  },
  {
    name: "up",
    summary: "Take the app out of maintenance mode",
    load: () => import("./commands/maintenance.ts").then((module) => module.up),
  },
  {
    name: "db",
    summary: "Apply, list or create the SQL migrations of @hamur/db",
    load: () => import("./commands/db.ts").then((module) => module.db),
  },
  {
    name: "i18n",
    summary: "Extract the message keys of the source into the catalogs of @hamur/i18n",
    load: () => import("./commands/i18n.ts").then((module) => module.i18n),
  },
  {
    name: "cms",
    summary: "Run the commands of @hamur/cms",
    load: () => import("./commands/cms.ts").then((module) => module.cms),
  },
  {
    name: "polar",
    summary: "Compare the products of @hamur/polar with Polar, or read the customers again",
    load: () => import("./commands/polar.ts").then((module) => module.polar),
  },
  {
    name: "init",
    summary: "Write a starter app",
    load: () => import("./commands/init.ts").then((module) => module.init),
  },
  {
    name: "add",
    summary: "Write a page, layout, handler or other file from a template",
    load: () => import("./commands/add.ts").then((module) => module.add),
  },
  {
    name: "module",
    summary: "Add a module to the app, search for one or list the packages a module replaces",
    load: () => import("./commands/module.ts").then((module) => module.moduleCommand),
  },
  {
    name: "upgrade",
    summary: "Move hamur and every @hamur/* package of the app to one version",
    load: () => import("./commands/upgrade.ts").then((module) => module.upgrade),
  },
  {
    name: "migrate",
    summary:
      "Report what an app of another framework uses and its Hamur equivalent, in hamur-migration.md, and rewrite it with --write",
    load: () => import("./commands/migrate.ts").then((module) => module.migrate),
  },
  {
    name: "agents",
    summary: "Write the agent rules block of AGENTS.md",
    load: () => import("./commands/agents.ts").then((module) => module.agents),
  },
  {
    name: "cleanup",
    summary: "Remove the build, output and cache directories",
    load: () => import("./commands/cleanup.ts").then((module) => module.cleanup),
  },
  {
    name: "info",
    summary: "Print environment and resolved paths",
    load: () => import("./commands/info.ts").then((module) => module.info),
  },
  {
    name: "docs",
    summary: "Print the URL of a docs page",
    load: () => import("./commands/docs.ts").then((module) => module.docs),
  },
  {
    name: "create-key",
    summary: "Print a new app key (HAMUR_KEY), or write it to .env with --env",
    load: () => import("./commands/create-key.ts").then((module) => module.createKey),
  },
  {
    name: "warm",
    summary: "Request every prerendered, isr and cached path of a deployment",
    load: () => import("./commands/warm.ts").then((module) => module.warm),
  },
  {
    name: "audit",
    summary: "Audit the prerendered pages of a built site: search engines, accessibility and loading",
    load: () => import("./commands/audit.ts").then((module) => module.audit),
  },
  {
    name: "routes",
    summary: "Print server routes and pages in the order the router matches them",
    load: () => import("./commands/routes.ts").then((module) => module.routes),
  },
  {
    name: "inspect",
    summary: "Print a module's final text after the transform chain of a build",
    load: () => import("./commands/inspect.ts").then((module) => module.inspect),
  },
  {
    name: "build-module",
    summary: "Build a module package: src/module.ts and src/runtime into dist/",
    load: () => import("./commands/build-module.ts").then((module) => module.buildModuleCommand),
  },
  {
    name: "package",
    summary: "Build a component library: src/lib into dist/, with exports in package.json",
    load: () => import("./commands/package.ts").then((module) => module.packageCommand),
  },
]

export function findCommand(name: string): CommandEntry | undefined {
  return commands.find((command) => command.name === name)
}
