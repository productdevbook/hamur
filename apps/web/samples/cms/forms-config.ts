import auth from "@hamur/auth"
import blob from "@hamur/blob"
import cms from "@hamur/cms"
import content from "@hamur/content"
import db from "@hamur/db"
import mail from "@hamur/mail"
import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "html",
  use: [
    content(),
    db({ connections: { default: { connector: "bun-sqlite", path: ".data/site.sqlite" } } }),
    auth(),
    blob(),
    mail({ from: "Example <hello@example.com>" }),
    cms(),
  ],
  // The server stands behind one proxy of yours: without this every visitor has the proxy's address.
  server: { requestIP: { xForwardedFor: true, trustedHops: 1 } },
}))
