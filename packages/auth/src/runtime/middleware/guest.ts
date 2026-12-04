/// <reference path="../../env.d.ts" />
import { redirect as targets } from "#hamur/auth/guards"
import { defineRouteMiddleware, redirect } from "hamur/app"
import { authStore } from "../store.ts"
import { isAppPath } from "../targets.ts"

/** A logged-in navigation goes to the `redirect` query when it is an app path, else to `auth.redirect.home`. */
export default defineRouteMiddleware(async (to, _from, { app, event }) => {
  const store = authStore(app)
  if (!store.get().ready) {
    if (event) return
    await store.fetch()
  }
  if (!store.get().loggedIn) return
  const wanted = to.query.redirect
  return redirect(isAppPath(wanted) ? wanted : targets.home)
})
