/// <reference path="../../env.d.ts" />
import { redirect as targets } from "#hamur/auth/guards"
import { defineRouteMiddleware, redirect } from "hamur/app"
import { authStore } from "../store.ts"
import { loginTarget } from "../targets.ts"

/** A logged-out navigation goes to `auth.redirect.login?redirect=<app path>`. It steers navigation; it protects no data. */
export default defineRouteMiddleware(async (to, _from, { app, event }) => {
  const store = authStore(app)
  if (!store.get().ready) {
    if (event) return
    await store.fetch()
  }
  if (store.get().loggedIn) return
  return redirect(loginTarget(targets.login, to.fullPath))
})
