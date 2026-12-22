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
