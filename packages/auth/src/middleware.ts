import { defineMiddleware } from "hamur/app"
import { accessTokenGuard } from "./server/access-token.ts"
import { guard } from "./server/guard.ts"

/** The user session or the 401, and `{ user, session }` on the context; in a request list a document request goes to `auth.redirect.login` instead. */
export const requireUser = defineMiddleware({ server: guard })

/** The user and the scopes of the request's access token, or the 401; a session cookie does not stand in for the token. */
export const requireAccessToken = defineMiddleware({ server: accessTokenGuard })
