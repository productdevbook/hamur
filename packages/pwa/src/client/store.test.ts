import { expect, test } from "bun:test"
import { createPwaStore, PWA_OFF, type PwaEnvironment } from "./store.ts"

class Target {
  listeners = new Map<string, Array<{ run: (event: Event) => void; once: boolean }>>()
  addEventListener(type: string, run: (event: Event) => void, options?: { once?: boolean }): void {
    this.listeners.set(type, [...(this.listeners.get(type) ?? []), { run, once: options?.once === true }])
  }
  emit(type: string, event: Event = new Event(type, { cancelable: true })): Event {
    for (const entry of [...(this.listeners.get(type) ?? [])]) {
      if (entry.once)
        this.listeners.set(
          type,
          this.listeners.get(type)!.filter((other) => other !== entry),
        )
      entry.run(event)
    }
    return event
  }
}

class FakeWorker extends Target {
  state = "installing"
  posted: unknown[] = []
  postMessage(message: unknown): void {
    this.posted.push(message)
  }
  become(state: string): void {
    this.state = state
    this.emit("statechange")
  }
}

class FakeRegistration extends Target {
  updates = 0
  update(): Promise<void> {
    this.updates++
    return Promise.resolve()
  }
  waiting: FakeWorker | null = null
  installing: FakeWorker | null = null
}

class FakeContainer extends Target {
  controller: object | null = null
  registration = new FakeRegistration()
  ready = Promise.resolve(this.registration)
}

function setup(controller = true) {
  const win = new Target()
  const container = new FakeContainer()
  if (controller) container.controller = {}
  let reloads = 0
  const env = {
    window: win,
    serviceWorker: container as unknown as ServiceWorkerContainer,
    reload: () => void reloads++,
  } satisfies PwaEnvironment
  const store = createPwaStore(env)
  return { win, container, store, reloads: () => reloads }
}

const tick = () => new Promise<void>((resolve) => setTimeout(resolve, 0))

function installPrompt(outcome: "accepted" | "dismissed") {
  const event = new Event("beforeinstallprompt", { cancelable: true }) as Event & {
    prompt(): Promise<void>
    userChoice: Promise<{ outcome: string }>
    prompted: number
  }
  event.prompted = 0
  event.prompt = () => (event.prompted++, Promise.resolve())
  event.userChoice = Promise.resolve({ outcome })
  return event
}

function updateFound(registration: FakeRegistration): FakeWorker {
  const worker = new FakeWorker()
  registration.installing = worker
  registration.emit("updatefound")
  return worker
}

test("a store that has not started reads all false", () => {
  expect(setup().store.get()).toBe(PWA_OFF)
})

test("beforeinstallprompt is kept with preventDefault and turns installable true; the listener runs once", () => {
  const { win, store } = setup()
  store.start({ registerType: "prompt" })
  let calls = 0
  store.subscribe(() => calls++)
  const event = win.emit("beforeinstallprompt", installPrompt("accepted"))
  expect(event.defaultPrevented).toBe(true)
  expect(store.get().installable).toBe(true)
  expect(calls).toBe(1)
})

test("install() prompts the kept event, resolves its outcome and turns installable false", async () => {
  const { win, store } = setup()
  store.start({ registerType: "prompt" })
  const event = installPrompt("dismissed")
  win.emit("beforeinstallprompt", event)
  expect(await store.install()).toBe("dismissed")
  expect(event.prompted).toBe(1)
  expect(store.get().installable).toBe(false)
  expect(await store.install()).toBe("unavailable")
})

test("appinstalled drops the kept event", async () => {
  const { win, store } = setup()
  store.start({ registerType: "prompt" })
  win.emit("beforeinstallprompt", installPrompt("accepted"))
  win.emit("appinstalled")
  expect(store.get().installable).toBe(false)
  expect(await store.install()).toBe("unavailable")
})

test("an event that fired before a subscriber still shows in get()", () => {
  const { win, store } = setup()
  store.start({ registerType: "prompt" })
  win.emit("beforeinstallprompt", installPrompt("accepted"))
  const seen: boolean[] = []
  store.subscribe(() => seen.push(store.get().installable))
  expect(store.get().installable).toBe(true)
  expect(seen).toEqual([])
})

test("offlineReady follows the controller", async () => {
  const { container, store } = setup(false)
  store.start({ registerType: "prompt" })
  await tick()
  expect(store.get().offlineReady).toBe(false)
  container.controller = {}
  container.emit("controllerchange")
  expect(store.get().offlineReady).toBe(true)
})

test("a waiting worker under a controller sets needRefresh with prompt, and nothing is posted", async () => {
  const { container, store } = setup()
  const worker = new FakeWorker()
  container.registration.waiting = worker
  store.start({ registerType: "prompt" })
  await tick()
  expect(store.get()).toEqual({ needRefresh: true, offlineReady: true, installable: false })
  expect(worker.posted).toEqual([])
})

test("a worker installed after start becomes needRefresh through updatefound and statechange", async () => {
  const { container, store } = setup()
  store.start({ registerType: "prompt" })
  await tick()
  const worker = updateFound(container.registration)
  worker.become("installing")
  expect(store.get().needRefresh).toBe(false)
  container.registration.waiting = worker
  worker.become("installed")
  expect(store.get().needRefresh).toBe(true)
})

test("a waiting worker with no controller is the first install: needRefresh stays false", async () => {
  const { container, store } = setup(false)
  container.registration.waiting = new FakeWorker()
  store.start({ registerType: "prompt" })
  await tick()
  expect(store.get().needRefresh).toBe(false)
})

test("update() posts SKIP_WAITING once and reloads on controllerchange", async () => {
  const { container, store, reloads } = setup()
  const worker = new FakeWorker()
  container.registration.waiting = worker
  store.start({ registerType: "prompt" })
  await tick()
  const first = store.update()
  const second = store.update()
  expect(worker.posted).toEqual([{ type: "SKIP_WAITING" }])
  expect(reloads()).toBe(0)
  container.registration.waiting = null
  container.emit("controllerchange")
  await Promise.all([first, second])
  expect(reloads()).toBe(1)
  expect(store.get().needRefresh).toBe(false)
})

test("update() with no waiting worker resolves at once and reloads nothing", async () => {
  const { store, reloads } = setup()
  store.start({ registerType: "prompt" })
  await tick()
  await store.update()
  expect(reloads()).toBe(0)
})

test("autoUpdate posts SKIP_WAITING at once, keeps needRefresh false and never reloads", async () => {
  const { container, store, reloads } = setup()
  const worker = new FakeWorker()
  container.registration.waiting = worker
  store.start({ registerType: "autoUpdate" })
  await tick()
  expect(worker.posted).toEqual([{ type: "SKIP_WAITING" }])
  expect(store.get().needRefresh).toBe(false)
  container.registration.waiting = null
  container.emit("controllerchange")
  expect(reloads()).toBe(0)
})

test("a browser without service workers still tracks installable", () => {
  const win = new Target()
  const store = createPwaStore({ window: win, serviceWorker: undefined, reload: () => undefined })
  store.start({ registerType: "prompt" })
  win.emit("beforeinstallprompt", installPrompt("accepted"))
  expect(store.get()).toEqual({ needRefresh: false, offlineReady: false, installable: true })
})

test("start() twice adds the listeners once", () => {
  const { win, store } = setup()
  store.start({ registerType: "prompt" })
  store.start({ registerType: "autoUpdate" })
  expect(win.listeners.get("beforeinstallprompt")).toHaveLength(1)
})

test("a subscriber stops hearing after it unsubscribes", () => {
  const { win, store } = setup()
  store.start({ registerType: "prompt" })
  let calls = 0
  const stop = store.subscribe(() => calls++)
  stop()
  win.emit("beforeinstallprompt", installPrompt("accepted"))
  expect(calls).toBe(0)
})

test("each refresh asks the registration to update once the store follows it, and does nothing before", async () => {
  const { container, store } = setup()
  await store.refresh()
  expect(container.registration.updates).toBe(0)
  store.start({ registerType: "prompt" })
  await tick()
  await store.refresh()
  expect(container.registration.updates).toBe(1)
  await store.refresh()
  expect(container.registration.updates).toBe(2)
})

test("refresh ignores a registration that cannot update", async () => {
  const { container, store } = setup()
  container.registration.update = () => Promise.reject(new Error("offline"))
  store.start({ registerType: "prompt" })
  await tick()
  await store.refresh()
})
