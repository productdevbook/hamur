import { globals, httpURL, inputSchema, text } from "../runtime/input-schema.ts"
import type { ScriptRegistryEntry } from "../types.ts"

export interface IntercomInput {
  /** The workspace's app id. */
  appId: string
  /** The regional API: `https://api-iam.eu.intercom.io`, `https://api-iam.au.intercom.io`. */
  apiBase?: string
}

export interface IntercomApi {
  Intercom: (
    command: "boot" | "update" | "show" | "hide" | "shutdown" | "showNewMessage" | "trackEvent" | "onShow" | "onHide",
    ...args: unknown[]
  ) => unknown
}

/** Intercom's widget with `intercomSettings` and the `Intercom` queue of its install code; it boots from the settings. */
const intercom: ScriptRegistryEntry<IntercomInput, IntercomApi> = {
  name: "intercom",
  schema: /* @__PURE__ */ inputSchema<IntercomInput>({
    appId: { required: true, check: text },
    apiBase: { check: httpURL },
  }),
  script: ({ appId }) => ({
    src: `https://widget.intercom.io/widget/${encodeURIComponent(appId)}`,
    crossorigin: false,
  }),
  setup({ appId, apiBase }, window) {
    const page = globals(window)
    page.intercomSettings = apiBase === undefined ? { app_id: appId } : { api_base: apiBase, app_id: appId }
    if (typeof page.Intercom === "function") return
    const queue: any = function Intercom() {
      queue.c(arguments)
    }
    queue.q = []
    queue.c = (args: unknown) => queue.q.push(args)
    page.Intercom = queue
  },
  use() {
    const Intercom = globals(window).Intercom
    return typeof Intercom === "function" ? { Intercom } : undefined
  },
  trigger: "manual",
  hosts: ["widget.intercom.io", "js.intercomcdn.com", "api-iam.intercom.io"],
}

export default intercom
