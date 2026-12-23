import type { AppContext } from "./app.ts"

/** A plugin that ran on an app: its name, as `dependsOn` names it, its record's `file` and the names it depends on. */
export interface RanPlugin {
  name: string
  file?: string
  dependsOn: readonly string[]
}

export const ran = new WeakMap<AppContext, RanPlugin[]>()

/** The plugins `runAppPlugins` ran on `app`, in the order they ran. */
export function pluginsRan(app: AppContext): readonly RanPlugin[] {
  return ran.get(app) ?? []
}
