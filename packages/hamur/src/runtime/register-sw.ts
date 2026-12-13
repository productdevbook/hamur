import { app, serviceWorker } from "#hamur/config"
import { registerServiceWorker, unregisterServiceWorker } from "../app/service-worker.ts"
import { payloadId } from "../shared/app-id.ts"

function sentBaseURL(): unknown {
  const text = document.getElementById(payloadId())?.textContent
  if (!text) return undefined
  try {
    return (JSON.parse(text) as { baseURL?: unknown }).baseURL
  } catch {
    return undefined
  }
}

function run(): void {
  const sent = sentBaseURL()
  const baseURL = typeof sent === "string" ? sent : app.baseURL
  if (serviceWorker === "unregister") unregisterServiceWorker(baseURL)
  else registerServiceWorker(baseURL)
}

if (document.readyState === "complete") run()
else addEventListener("load", run, { once: true })
