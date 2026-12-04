import { defineMiddleware, ipRestriction } from "hamur/server"

export const internalOnly = defineMiddleware({ server: ipRestriction({ allow: ["10.0.0.0/8", "2001:db8::/32"] }) })
