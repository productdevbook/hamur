import { useCookie } from "hamur/app"
import type { CookieJar } from "hamur/app"

const store = new Map<string, string>()
const jar: CookieJar = {
  get: (name) => store.get(name),
  set(name, value) {
    if (value === undefined) store.delete(name)
    else store.set(name, value)
  },
  subscribe: () => () => {},
}

export const locale = useCookie("locale", { app: { cookies: jar } })
