import type { PageMeta } from "hamur/app"

export const meta = { hydrate: "full" } satisfies PageMeta

export default function Live() {
  return <h1>Live APP_HYDRATE_LIVE</h1>
}
