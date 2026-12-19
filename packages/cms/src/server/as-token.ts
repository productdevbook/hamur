import { requireAccessToken } from "@hamur/auth/middleware"
import type { HamurEvent } from "hamur/server"

/** `run` as the user of the request's access token, whose scopes the policies then get; throws the 401 of a token that is not valid. */
export const asToken = async (event: HamurEvent, run: () => Promise<Response>): Promise<Response> =>
  (await requireAccessToken.server!({ input: undefined, context: {}, event, next: run })) as Response
