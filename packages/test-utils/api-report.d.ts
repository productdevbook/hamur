// Written by scripts/api-report.ts from the declarations tsc emits for each entry point; run bun run api-report after a change.

// @hamur/test-utils/react
declare module "@hamur/test-utils/react" {
  export type MountOptions<C> = MountOptionsOf<PropsOf<C>>
  interface MountOptionsOf<P> {
    props?: P
    route?: string
    backend?: "chrome" | "webkit" | "cdp"
  }
  export type Mounted<C> = MountedOf<PropsOf<C>>
  interface MountedOf<P> {
    readonly page: TestPage
    text(selector?: string): Promise<string>
    html(selector?: string): Promise<string>
    click(selector: string): Promise<void>
    setProps(props: Partial<P>): Promise<void>
    unmount(): Promise<void>
  }
  export type PropsOf<C> = LibraryProps<
    C,
    C extends JSXElementConstructor<any> ? ComponentProps<C> : Record<string, unknown>
  >
  type RenderSuspendedOptionsOf<P> = Omit<RenderComponentOptions, "props"> & {
    props?: P
  }
  export function mockComponent(path: string, replacement: string | (() => unknown)): Promise<void>
  export function mountSuspended<C = unknown>(
    component: string | RouteStub,
    options?: MountOptions<C>,
  ): Promise<Mounted<C>>
  export function renderSuspended<C>(
    component: C | string | RouteStub,
    options?: RenderSuspendedOptionsOf<PropsOf<C>>,
  ): Promise<RenderedComponent>
}

// @hamur/test-utils/vue
declare module "@hamur/test-utils/vue" {
  type ComponentProps<C> = C extends abstract new (...args: never) => {
    $props: infer P
  }
    ? P
    : C extends (...args: infer A) => unknown
      ? A extends [(infer P)?, ...unknown[]]
        ? P
        : Record<string, unknown>
      : Record<string, unknown>
  export type MountOptions<C> = MountOptionsOf<PropsOf<C>>
  interface MountOptionsOf<P> {
    props?: P
    route?: string
    backend?: "chrome" | "webkit" | "cdp"
  }
  export type Mounted<C> = MountedOf<PropsOf<C>>
  interface MountedOf<P> {
    readonly page: TestPage
    text(selector?: string): Promise<string>
    html(selector?: string): Promise<string>
    click(selector: string): Promise<void>
    setProps(props: Partial<P>): Promise<void>
    unmount(): Promise<void>
  }
  export type PropsOf<C> = LibraryProps<C, ComponentProps<C>>
  type RenderSuspendedOptionsOf<P> = Omit<RenderComponentOptions, "props"> & {
    props?: P
  }
  export function mockComponent(path: string, replacement: string | (() => unknown)): Promise<void>
  export function mountSuspended<C = unknown>(
    component: string | RouteStub,
    options?: MountOptions<C>,
  ): Promise<Mounted<C>>
  export function renderSuspended<C>(
    component: C | string | RouteStub,
    options?: RenderSuspendedOptionsOf<PropsOf<C>>,
  ): Promise<RenderedComponent>
}

// @hamur/test-utils/preact
declare module "@hamur/test-utils/preact" {
  export type MountOptions<C> = MountOptionsOf<PropsOf<C>>
  interface MountOptionsOf<P> {
    props?: P
    route?: string
    backend?: "chrome" | "webkit" | "cdp"
  }
  export type Mounted<C> = MountedOf<PropsOf<C>>
  interface MountedOf<P> {
    readonly page: TestPage
    text(selector?: string): Promise<string>
    html(selector?: string): Promise<string>
    click(selector: string): Promise<void>
    setProps(props: Partial<P>): Promise<void>
    unmount(): Promise<void>
  }
  export type PropsOf<C> = LibraryProps<C, C extends ComponentType<any> ? ComponentProps<C> : Record<string, unknown>>
  type RenderSuspendedOptionsOf<P> = Omit<RenderComponentOptions, "props"> & {
    props?: P
  }
  export function mockComponent(path: string, replacement: string | (() => unknown)): Promise<void>
  export function mountSuspended<C = unknown>(
    component: string | RouteStub,
    options?: MountOptions<C>,
  ): Promise<Mounted<C>>
  export function renderSuspended<C>(
    component: C | string | RouteStub,
    options?: RenderSuspendedOptionsOf<PropsOf<C>>,
  ): Promise<RenderedComponent>
}

// @hamur/test-utils/svelte
declare module "@hamur/test-utils/svelte" {
  export type MountOptions<C> = MountOptionsOf<PropsOf<C>>
  interface MountOptionsOf<P> {
    props?: P
    route?: string
    backend?: "chrome" | "webkit" | "cdp"
  }
  export type Mounted<C> = MountedOf<PropsOf<C>>
  interface MountedOf<P> {
    readonly page: TestPage
    text(selector?: string): Promise<string>
    html(selector?: string): Promise<string>
    click(selector: string): Promise<void>
    setProps(props: Partial<P>): Promise<void>
    unmount(): Promise<void>
  }
  export type PropsOf<C> = LibraryProps<C, C extends Component<any, any> ? ComponentProps<C> : Record<string, unknown>>
  type RenderSuspendedOptionsOf<P> = Omit<RenderComponentOptions, "props"> & {
    props?: P
  }
  export function mockComponent(path: string, replacement: string | (() => unknown)): Promise<void>
  export function mountSuspended<C = unknown>(
    component: string | RouteStub,
    options?: MountOptions<C>,
  ): Promise<Mounted<C>>
  export function renderSuspended<C>(
    component: C | string | RouteStub,
    options?: RenderSuspendedOptionsOf<PropsOf<C>>,
  ): Promise<RenderedComponent>
}

// @hamur/test-utils/solid
declare module "@hamur/test-utils/solid" {
  export type MountOptions<C> = MountOptionsOf<PropsOf<C>>
  interface MountOptionsOf<P> {
    props?: P
    route?: string
    backend?: "chrome" | "webkit" | "cdp"
  }
  export type Mounted<C> = MountedOf<PropsOf<C>>
  interface MountedOf<P> {
    readonly page: TestPage
    text(selector?: string): Promise<string>
    html(selector?: string): Promise<string>
    click(selector: string): Promise<void>
    setProps(props: Partial<P>): Promise<void>
    unmount(): Promise<void>
  }
  export type PropsOf<C> = LibraryProps<C, C extends Component<any> ? ComponentProps<C> : Record<string, unknown>>
  type RenderSuspendedOptionsOf<P> = Omit<RenderComponentOptions, "props"> & {
    props?: P
  }
  export function mockComponent(path: string, replacement: string | (() => unknown)): Promise<void>
  export function mountSuspended<C = unknown>(
    component: string | RouteStub,
    options?: MountOptions<C>,
  ): Promise<Mounted<C>>
  export function renderSuspended<C>(
    component: C | string | RouteStub,
    options?: RenderSuspendedOptionsOf<PropsOf<C>>,
  ): Promise<RenderedComponent>
}
