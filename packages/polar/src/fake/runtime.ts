/// <reference path="../env.d.ts" />
import { meters, products } from "#hamur/polar/config"
import { baseURL, file } from "#hamur/polar/fake"
import { $fetch, useEvent, useLogger, type HamurEvent } from "hamur/server"
import type { PolarAccess } from "../server/request.ts"
import { createFake } from "./fake.ts"

function currentEvent(): HamurEvent | undefined {
  try {
    return useEvent()
  } catch {
    return undefined
  }
}

export const fake = createFake({
  file,
  baseURL,
  products,
  meters,
  origin: () => currentEvent()?.url.origin ?? "http://localhost:3000",
  async post(headers, body) {
    const { response } = await $fetch.raw("/_hamur/polar/webhook", {
      method: "POST",
      headers,
      body,
      responseType: "text",
      ignoreResponseError: true,
      retry: 0,
    })
    return response.status
  },
  after: (work) => currentEvent()?.waitUntil(work),
  log: () => useLogger(currentEvent()).child({ name: "polar" }),
  now: () => Date.now(),
})

export const polar: PolarAccess = { server: "fake", answer: fake.answer }

export const webhookSecret = (): string => fake.secret()
