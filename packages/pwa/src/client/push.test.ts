import { expect, test } from "bun:test"
import { NO_WORKER, subscribePush, subscribeWith } from "./push.ts"

const KEY = "BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4"
const JSON_SUBSCRIPTION = {
  endpoint: "https://push.example.net/push/1",
  expirationTime: null,
  keys: { p256dh: KEY, auth: "BTBZMqHH6r4Tts7J_aSIgg" },
}

function container(ready: Promise<unknown>): ServiceWorkerContainer {
  return { ready } as unknown as ServiceWorkerContainer
}

function registration(
  calls: PushSubscriptionOptionsInit[],
  subscribe?: () => Promise<never>,
  earlier: { unsubscribe(): Promise<boolean> } | null = null,
) {
  return {
    pushManager: {
      subscribe: (options: PushSubscriptionOptionsInit) => {
        calls.push(options)
        return subscribe ? subscribe() : Promise.resolve({ toJSON: () => JSON_SUBSCRIPTION })
      },
      getSubscription: () => Promise.resolve(earlier),
    },
  }
}

test("subscribes the ready registration with userVisibleOnly and the key's bytes, and resolves the subscription's JSON", async () => {
  const calls: PushSubscriptionOptionsInit[] = []
  expect(await subscribeWith(container(Promise.resolve(registration(calls))), KEY)).toEqual(JSON_SUBSCRIPTION)
  expect(calls).toHaveLength(1)
  expect(calls[0]!.userVisibleOnly).toBe(true)
  const key = calls[0]!.applicationServerKey as Uint8Array
  expect(key.length).toBe(65)
  expect(key[0]).toBe(4)
  expect(
    btoa(String.fromCharCode(...key))
      .replace(/\+/g, "-")
      .replace(/\//g, "_")
      .replace(/=+$/, ""),
  ).toBe(KEY)
})

test("no registration within the wait rejects with the service worker message", async () => {
  await expect(subscribeWith(container(new Promise(() => {})), KEY, 20)).rejects.toThrow(NO_WORKER)
  expect(NO_WORKER).toBe("subscribePush needs a service worker (app/sw.ts or serviceWorker.generate)")
})

test("without navigator.serviceWorker it rejects at once with the same message", async () => {
  await expect(subscribeWith(undefined, KEY)).rejects.toThrow(NO_WORKER)
  await expect(subscribeWith(undefined, KEY)).rejects.toMatchObject({ code: "HAMUR_E6207" })
  await expect(subscribePush(KEY)).rejects.toThrow(NO_WORKER)
})

test("a refused permission rejects with the browser's error", async () => {
  const refused = new DOMException("Permission denied", "NotAllowedError")
  const calls: PushSubscriptionOptionsInit[] = []
  await expect(
    subscribeWith(container(Promise.resolve(registration(calls, () => Promise.reject(refused)))), KEY),
  ).rejects.toBe(refused)
})

test("a subscription made with another key is unsubscribed and the page subscribes again", async () => {
  const mismatch = new DOMException(
    "A subscription with a different applicationServerKey already exists",
    "InvalidStateError",
  )
  const steps: string[] = []
  const calls: PushSubscriptionOptionsInit[] = []
  let first = true
  const subscribe = () => {
    steps.push("subscribe")
    if (!first) return Promise.resolve({ toJSON: () => JSON_SUBSCRIPTION }) as Promise<never>
    first = false
    return Promise.reject(mismatch)
  }
  const earlier = {
    unsubscribe: async () => {
      steps.push("unsubscribe")
      return true
    },
  }
  const ready = Promise.resolve(registration(calls, subscribe, earlier))
  expect(await subscribeWith(container(ready), KEY)).toEqual(JSON_SUBSCRIPTION)
  expect(steps).toEqual(["subscribe", "unsubscribe", "subscribe"])
  expect(calls).toHaveLength(2)
})

test("an InvalidStateError with no subscription to replace rejects as it came", async () => {
  const failure = new DOMException("No active service worker", "InvalidStateError")
  const calls: PushSubscriptionOptionsInit[] = []
  await expect(
    subscribeWith(container(Promise.resolve(registration(calls, () => Promise.reject(failure)))), KEY),
  ).rejects.toBe(failure)
  expect(calls).toHaveLength(1)
})
