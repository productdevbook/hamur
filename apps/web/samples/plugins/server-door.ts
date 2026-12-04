import { createError, defineErrorHandler, defineRenderHandler, defineServer, definePlugin } from "hamur/server"

const logging = definePlugin(({ hooks, log }) => {
  hooks.hook("request", (event) => log.debug(`request ${event.url.pathname}`))
  hooks.hook("error", (error) => log.error(String(error)))
})

class MissingError extends Error {}

export default defineServer({
  plugins: [logging],
  error: defineErrorHandler((error, _event, { next }) =>
    error instanceof MissingError ? next(createError({ status: 404 })) : undefined,
  ),
  render: defineRenderHandler(async (_event, { render }) => {
    const response = await render()
    response.headers.set("x-rendered-by", "hamur")
    return response
  }),
})
