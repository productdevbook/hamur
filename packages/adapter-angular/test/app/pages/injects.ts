import { Component } from "@angular/core"
import {
  injectApp,
  injectAsyncData,
  injectCookie,
  injectData,
  injectFetch,
  injectLazyAsyncData,
  injectNuxtData,
  injectRequestHeader,
  injectRequestHeaders,
  injectRequestURL,
  injectResponseHeader,
  injectRuntimeConfig,
  injectState,
  read,
  setResponseStatus,
} from "../../../src/index.ts"

const later = <T>(value: T, ms: number) => new Promise<T>((resolve) => setTimeout(() => resolve(value), ms))

export const reads = { n: read(() => 0) }

@Component({
  template: `<main>
    <p>Data: {{ data().n }}</p>
    <p>Async: {{ async.status() }} {{ async.value() }} {{ async.isLoading() }}</p>
    <p>Lazy: {{ lazy.status() }} {{ lazy.value() }}</p>
    <p>Client: {{ client.status() }} {{ client.hasValue() }}</p>
    <p>Failed: {{ failed.status() }} {{ failed.error()?.message }} {{ failed.hasValue() }}</p>
    <p>Entry: {{ entry.value() }}</p>
    <p>Fetch: {{ fetched.value()?.echo }}</p>
    <p>State: {{ greeting() }}</p>
    <p>Cookie: {{ theme() }}</p>
    <p>Config: {{ site }}</p>
    <p>Request: {{ url.host }} {{ language }} {{ names }} {{ app.state.get("greeting") }}</p>
    <p>Header: {{ header() }}</p>
  </main>`,
})
export default class Injects {
  readonly data = injectData(reads)
  readonly async = injectAsyncData("injects:async", () => later("async-value", 20))
  readonly lazy = injectLazyAsyncData("injects:lazy", () => later("lazy-value", 20))
  readonly client = injectAsyncData("injects:client", () => later("never", 20), { server: false })
  readonly failed = injectAsyncData("injects:failed", () => Promise.reject(new Error("no")))
  readonly fetched = injectFetch<{ echo: string }>("/api/echo")
  readonly entry = injectNuxtData<string>("injects:async")
  readonly greeting = injectState("greeting", () => "server")
  readonly theme = injectCookie("theme", { default: () => "light" })
  readonly site = String(injectRuntimeConfig().public.site)
  readonly url = injectRequestURL()
  readonly language = injectRequestHeader("accept-language")
  readonly names = Object.keys(injectRequestHeaders(["cookie", "x-none"])).join(",")
  readonly app = injectApp()
  readonly header = injectResponseHeader("x-a")

  constructor() {
    setResponseStatus(404, "Gone")
    this.header.set("1")
    this.greeting.update((value) => `${value}!`)
  }
}
