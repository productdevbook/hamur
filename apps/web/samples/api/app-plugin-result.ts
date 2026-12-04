import { definePlugin } from "hamur/app"
import type { AppPlugin, AppPluginResult } from "hamur/app"

const result: AppPluginResult = { provide: { now: () => Date.now() } }
export const plugin: AppPlugin = async () => result

export default definePlugin(plugin)
