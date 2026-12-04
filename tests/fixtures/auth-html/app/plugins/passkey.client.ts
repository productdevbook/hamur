import { definePlugin } from "hamur/app"
import { useUserSession, useWebAuthn } from "@hamur/auth/html"

export default definePlugin((app) => {
  app.hooks.hookOnce("app:mounted", () => {
    const passkey = useWebAuthn({ registerEndpoint: "/passkey/register", authenticateEndpoint: "/passkey/login" })
    const mark = (selector: string, text: string) => {
      const node = document.querySelector(selector)
      if (node) node.textContent = text
    }
    mark("[data-supported]", passkey.isSupported ? "Supported" : "Unsupported")
    const run = async (call: () => Promise<unknown>) => {
      try {
        await call()
        await useUserSession().fetch()
      } catch (error) {
        mark("[data-status]", `Failed: ${(error as Error).message}`)
      }
    }
    document.addEventListener("click", (event) => {
      const target = event.target as Element
      if (target.closest("[data-register]")) void run(() => passkey.register({ userName: "ada", displayName: "Ada" }))
      if (target.closest("[data-authenticate]")) void run(() => passkey.authenticate())
    })
  })
})
