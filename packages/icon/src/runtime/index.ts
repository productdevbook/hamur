/// <reference path="../env.d.ts" />
import client from "#hamur/icon/client"
import options from "#hamur/icon/options"
import { createIcons } from "./icons.ts"
import { createRemote } from "./remote.ts"

const remote =
  import.meta.server || options.provider === "none"
    ? undefined
    : createRemote({
        provider: options.provider,
        iconifyApiEndpoint: options.iconifyApiEndpoint,
        fetchTimeout: options.fetchTimeout,
      })

export const icons = createIcons(options, undefined, undefined, client, remote)
export { iconHead, type IconRenderView } from "./icons.ts"
