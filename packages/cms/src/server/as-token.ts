import { accessTokens } from "#hamur/auth/access-tokens"
import { requireAccessToken } from "@hamur/auth/middleware"
import { createError, type HamurEvent } from "hamur/server"

/**
 * `run` as the user of the request's access token, whose scopes the policies then get; throws the 401 of a token that is not valid, as
 * every token is in an app without `auth.accessTokens`.
 */
export async function asToken(event: HamurEvent, run: () => Promise<Response>): Promise<Response> {
  if (!accessTokens) throw createError({ status: 401, message: "Unauthorized" })
  return (await requireAccessToken.server!({ input: undefined, context: {}, event, next: run })) as Response
}
