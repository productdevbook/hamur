import type { LoadContext } from "hamur/app"
import { useSiteConfig } from "hamur/server"

let renders = 0

export function load({ event }: LoadContext) {
  return { tenant: useSiteConfig(event).tenant, render: ++renders }
}
