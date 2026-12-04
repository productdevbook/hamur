import { defineRouteMiddleware, setPageLayout } from "hamur/app"

export default defineRouteMiddleware((_to, _from, ctx) => {
  setPageLayout("guest", ctx, { props: { collapsed: true } })
})
