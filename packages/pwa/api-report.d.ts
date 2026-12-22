// Written by scripts/api-report.ts from the declarations tsc emits for each entry point; run bun run api-report after a change.

// @hamur/pwa
declare module "@hamur/pwa" {
  export interface PwaIcons {
    source: string
    maskable?: string
    sizes?: number[]
    apple?: boolean
  }
  export interface PwaOptions {
    registerType?: "prompt" | "autoUpdate"
    icons?: PwaIcons | false
  }
  const _default: import("hamur/kit").HamurModule<PwaOptions, PwaOptions>
  export { _default as default }
}

// @hamur/pwa/client
declare module "@hamur/pwa/client" {
  export const PWA_OFF: PwaState
  export interface PwaActions {
    update(): Promise<void>
    install(): Promise<PwaInstallOutcome>
  }
  export interface PwaEnvironment {
    window: {
      addEventListener(type: string, listener: (event: Event) => void): void
    }
    serviceWorker: ServiceWorkerContainer | undefined
    reload(): void
  }
  export type PwaInstallOutcome = "accepted" | "dismissed" | "unavailable"
  export interface PwaStartOptions {
    registerType: "prompt" | "autoUpdate"
  }
  export interface PwaState {
    readonly needRefresh: boolean
    readonly offlineReady: boolean
    readonly installable: boolean
  }
  export interface PwaStore extends PwaActions {
    get(): PwaState
    subscribe(listener: () => void): () => void
    start(options: PwaStartOptions): void
    refresh(): Promise<void>
  }
  export function createPwaStore(env: PwaEnvironment): PwaStore
  export function pwaStore(): PwaStore
  export function subscribePush(publicKey: string): Promise<PushSubscriptionJSON>
}

// @hamur/pwa/server
declare module "@hamur/pwa/server" {
  interface PushSubscriptionData {
    endpoint: string
    keys: {
      p256dh: string
      auth: string
    }
  }
  interface SendPushOptions {
    vapid: {
      subject: string
      publicKey: string
      privateKey: string
    }
    ttl?: number
    urgency?: Urgency
    topic?: string
    timeout?: number
    allowInsecureEndpoint?: boolean
  }
  type Urgency = "very-low" | "low" | "normal" | "high"
  export function generateVapidKeys(): Promise<{
    publicKey: string
    privateKey: string
  }>
  export function sendPush(
    subscription: PushSubscriptionData,
    payload: string | Uint8Array | null,
    options: SendPushOptions,
  ): Promise<{
    status: number
    gone: boolean
  }>
}

// @hamur/pwa/react
declare module "@hamur/pwa/react" {
  export interface PwaActions {
    update(): Promise<void>
    install(): Promise<PwaInstallOutcome>
  }
  type PwaInstallOutcome = "accepted" | "dismissed" | "unavailable"
  export interface PwaState {
    readonly needRefresh: boolean
    readonly offlineReady: boolean
    readonly installable: boolean
  }
  export function usePwa(): PwaState & PwaActions
}

// @hamur/pwa/vue
declare module "@hamur/pwa/vue" {
  export interface PwaActions {
    update(): Promise<void>
    install(): Promise<PwaInstallOutcome>
  }
  type PwaInstallOutcome = "accepted" | "dismissed" | "unavailable"
  export interface PwaState {
    readonly needRefresh: boolean
    readonly offlineReady: boolean
    readonly installable: boolean
  }
  export function usePwa(): {
    [K in keyof PwaState]: Readonly<Ref<PwaState[K]>>
  } & PwaActions
}

// @hamur/pwa/preact
declare module "@hamur/pwa/preact" {
  export interface PwaActions {
    update(): Promise<void>
    install(): Promise<PwaInstallOutcome>
  }
  type PwaInstallOutcome = "accepted" | "dismissed" | "unavailable"
  export interface PwaState {
    readonly needRefresh: boolean
    readonly offlineReady: boolean
    readonly installable: boolean
  }
  export function usePwa(): PwaState & PwaActions
}

// @hamur/pwa/svelte
declare module "@hamur/pwa/svelte" {
  export interface PwaActions {
    update(): Promise<void>
    install(): Promise<PwaInstallOutcome>
  }
  type PwaInstallOutcome = "accepted" | "dismissed" | "unavailable"
  export interface PwaState {
    readonly needRefresh: boolean
    readonly offlineReady: boolean
    readonly installable: boolean
  }
  export function usePwa(): PwaState & PwaActions
}

// @hamur/pwa/solid
declare module "@hamur/pwa/solid" {
  export interface PwaActions {
    update(): Promise<void>
    install(): Promise<PwaInstallOutcome>
  }
  type PwaInstallOutcome = "accepted" | "dismissed" | "unavailable"
  export interface PwaState {
    readonly needRefresh: boolean
    readonly offlineReady: boolean
    readonly installable: boolean
  }
  export function usePwa(): {
    [K in keyof PwaState]: Accessor<PwaState[K]>
  } & PwaActions
}

// @hamur/pwa/html
declare module "@hamur/pwa/html" {
  export interface PwaActions {
    update(): Promise<void>
    install(): Promise<PwaInstallOutcome>
  }
  type PwaInstallOutcome = "accepted" | "dismissed" | "unavailable"
  interface PwaStartOptions {
    registerType: "prompt" | "autoUpdate"
  }
  export interface PwaState {
    readonly needRefresh: boolean
    readonly offlineReady: boolean
    readonly installable: boolean
  }
  interface PwaStore extends PwaActions {
    get(): PwaState
    subscribe(listener: () => void): () => void
    start(options: PwaStartOptions): void
    refresh(): Promise<void>
  }
  export function usePwa(): PwaState & PwaActions & Pick<PwaStore, "subscribe">
}

// @hamur/pwa/diagnostics
declare module "@hamur/pwa/diagnostics" {
  export const DIAGNOSTICS: {
    readonly HAMUR_E6201: {
      readonly title: "A pwa option has an invalid value"
      readonly message: "{subject} must be {expected} (got {shown})"
      readonly cause: "A `pwa` option has a value the module does not accept. The message names the option."
      readonly fix: "Fix the option as the message says."
    }
    readonly HAMUR_E6202: {
      readonly title: "A pwa icon source file does not exist"
      readonly message: "{at} does not exist or is not a file"
      readonly cause: "The source file of a pwa icon does not exist."
      readonly fix: "Fix the path."
    }
    readonly HAMUR_E6203: {
      readonly title: "A pwa icon source is not a PNG, JPEG or WebP file"
      readonly message: "{at} is not a PNG, JPEG or WebP file"
      readonly cause: "The source file of a pwa icon is not a PNG, JPEG or WebP image."
      readonly fix: "Use one of those."
    }
    readonly HAMUR_E6204: {
      readonly title: "A pwa icon source is not square"
      readonly message: "{at} is {width}x{height}; an app icon is square"
      readonly cause: "The source of a pwa icon is not square."
      readonly fix: "Use a square image."
    }
    readonly HAMUR_E6205: {
      readonly title: "A pwa icon source is smaller than its largest size"
      readonly message: "{at} is {width}x{height}; the largest size, {largest}, needs a source at least that large"
      readonly cause: "The source of a pwa icon is smaller than the largest icon size."
      readonly fix: "Use a larger image."
    }
    readonly HAMUR_E6206: {
      readonly title: "usePwa runs without @hamur/pwa"
      readonly message: "usePwa() needs pwa() in use in hamur.config.ts"
      readonly cause: "`usePwa` is called in an app where `pwa()` is not in `use`."
      readonly fix: "Add `pwa()` to `use`."
    }
    readonly HAMUR_E6207: {
      readonly title: "subscribePush has no service worker"
      readonly message: "subscribePush needs a service worker (app/sw.ts or serviceWorker.generate)"
      readonly cause: "`subscribePush` finds no service worker: the browser has none, or none became ready in time."
      readonly fix: "Add `app/sw.ts`, or set `serviceWorker.generate`."
    }
    readonly HAMUR_E6208: {
      readonly title: "A sendPush argument is not valid"
      readonly message: "sendPush: {subject} must be {expected}"
      readonly cause: "`sendPush` got a `vapid` key or subject, a `subscription`, or an option such as `ttl`, `urgency`, `topic`, `timeout` or `payload` that is not valid. The message names the argument."
      readonly fix: "Fix the argument as the message says."
    }
    readonly HAMUR_E6209: {
      readonly title: "A push payload is too large"
      readonly message: "sendPush: the payload is {bytes} bytes; a push message holds at most {max}"
      readonly cause: "The payload given to `sendPush` is over the size a push message holds."
      readonly fix: "Send less, or send an id and let the worker fetch the rest."
    }
    readonly HAMUR_E6210: {
      readonly title: "The push service did not answer in time"
      readonly message: "sendPush: the push service did not answer within {timeout} ms"
      readonly cause: "The push service did not answer the request within `timeout`."
      readonly fix: "Try again, or raise `timeout`."
    }
    readonly HAMUR_E6211: {
      readonly title: "A pwa option has an invalid value (unknown option)"
      readonly message: "{subject} is not an option; use {allowed}"
      readonly cause: "A `pwa` option has a value the module does not accept. The message names the option."
      readonly fix: "Fix the option as the message says."
    }
    readonly HAMUR_E6212: {
      readonly title: "A sendPush argument is not valid (wrong value)"
      readonly message: "sendPush: {subject} must be {expected} (got {shown})"
      readonly cause: "`sendPush` got a `vapid` key or subject, a `subscription`, or an option such as `ttl`, `urgency`, `topic`, `timeout` or `payload` that is not valid. The message names the argument."
      readonly fix: "Fix the argument as the message says."
    }
    readonly HAMUR_E6213: {
      readonly title: "A sendPush argument is not valid (sendPush: …)"
      readonly message: "sendPush: {message}"
      readonly cause: "`sendPush` got a `vapid` key or subject, a `subscription`, or an option such as `ttl`, `urgency`, `topic`, `timeout` or `payload` that is not valid. The message names the argument."
      readonly fix: "Fix the argument as the message says."
      readonly retired: true
    }
    readonly HAMUR_E6214: {
      readonly title: "A sendPush argument is not valid (subscription.endpoint must not be a local or private address (got host …))"
      readonly message: "sendPush: subscription.endpoint must not be a local or private address (got host {hostname})"
      readonly cause: "`sendPush` got a `vapid` key or subject, a `subscription`, or an option such as `ttl`, `urgency`, `topic`, `timeout` or `payload` that is not valid. The message names the argument."
      readonly fix: "Fix the argument as the message says."
    }
  }
}
