import { env } from "hamur"

export default {
  framework: "html",
  server: { revalidate: { token: env("REVALIDATE_TOKEN") } },
  routeRules: { "/blog/**": { swr: 3600 } },
}
