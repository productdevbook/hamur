import { SECTIONS } from "./nav-groups.ts"
import { moduleDrawing } from "./objects.ts"
import type { ObjectName } from "./objects.ts"

const BY_GROUP: Record<string, ObjectName> = {
  "Your tools": "m-devtools",
  "Coming from another framework": "p-move",
  "Data and forms": "p-data",
  Server: "p-server",
  Storage: "p-data",
  "Accounts and security": "m-auth",
  "Quality and operations": "m-test-utils",
  Recipes: "o-recipe",
  "Recipes with a library": "o-recipe",
  "Third-party scripts": "m-scripts",
  "Web analytics": "m-scripts",
  "Product analytics and tags": "m-scripts",
  Ads: "m-scripts",
  "Maps, video and embeds": "m-scripts",
  "Chat, payments and login": "m-scripts",
  CMS: "m-cms",
  "Extend Hamur": "m-vite-compat",
  "Go live": "p-deploy",
  "Step by step": "p-deploy",
  "Caching and updates": "p-cache",
  "Your own server": "p-server",
  "Commands and build": "p-server",
  API: "o-api",
  "API of data modules": "o-api",
  "API of page modules": "o-api",
  "API of tools": "o-api",
  "Guide details": "o-api",
}

const groupOf = (path: string): string =>
  SECTIONS.flatMap((section) => section.groups).find((group) => path in group.pages)?.title ?? ""

/** What the picture of a page shows: its module, or the kind of page it is. */
export const drawingOf = (path: string, module?: string): ObjectName =>
  module ? moduleDrawing(module) : (BY_GROUP[groupOf(path)] ?? "p-page")
