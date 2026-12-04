import { defineRouteMiddleware, setPageLayout } from "hamur/app"

type Held = { __hamurHold?: Record<string, () => void> }

export default defineRouteMiddleware(async (to, _from, ctx) => {
  if (typeof window === "undefined") return
  const late = "late" in to.query
  await new Promise<void>(
    (resolve) => (((window as unknown as Held).__hamurHold ??= {})[late ? "late" : "held"] = resolve),
  )
  if (late) setPageLayout("guest", ctx, { props: { collapsed: true } })
})
