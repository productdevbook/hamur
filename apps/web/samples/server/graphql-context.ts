import { defineGraphQLContext, getRequestHeader } from "hamur/server"

export default defineGraphQLContext((event) => ({ viewer: getRequestHeader(event, "x-viewer") ?? null }))
