import { defineMiddleware, getRequestIP, rateLimit } from "hamur/server"
import { emailOf } from "./utils/email.ts"

/** What one address may ask of the password hash; each handler it stands on counts apart. */
export const addressLimit = defineMiddleware({ server: rateLimit({ limit: 20, window: 60 }) })

/** One address's guesses at one account, which lock nobody else out of it. */
export const guessLimit = defineMiddleware({
  server: rateLimit({
    limit: 5,
    window: 60,
    key: ({ event, input }) => `${getRequestIP(event) ?? "unknown"}|${emailOf(input)}`,
  }),
})

/** Everyone's guesses at one account: more than three times what one address can make, so it stops only many at once. */
export const accountLimit = defineMiddleware({
  server: rateLimit({ limit: 1000, window: 3600, key: ({ input }) => emailOf(input) }),
})
