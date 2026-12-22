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

// @hamur/test-utils/diagnostics
declare module "@hamur/test-utils/diagnostics" {
  export const DIAGNOSTICS: {
    readonly HAMUR_E6501: {
      readonly title: "mountSuspended props are not JSON"
      readonly message: "@hamur/test-utils: mountSuspended props must be JSON values; {problem}"
      readonly cause: "The props of `mountSuspended` are sent to the browser, and a value in them is not JSON, such as a function, a Date or a cycle."
      readonly fix: "Pass JSON values, or mock the function."
    }
    readonly HAMUR_E6502: {
      readonly title: "createRouteStub has a component value"
      readonly message: "@hamur/test-utils: mountSuspended needs module paths in createRouteStub; {value} has a component value"
      readonly cause: "A route stub of `createRouteStub` holds a component, and the component is mounted in a browser and cannot be sent as a value."
      readonly fix: "Pass the module path of the component."
    }
    readonly HAMUR_E6503: {
      readonly title: "mountSuspended has a component value"
      readonly message: '@hamur/test-utils: mountSuspended needs a module path such as "app/components/Counter.vue"; a component value cannot be sent to the browser'
      readonly cause: "`mountSuspended` got a component value, and the page it mounts into is a browser that cannot receive one."
      readonly fix: "Pass the module path of the component."
    }
    readonly HAMUR_E6504: {
      readonly title: "A component mock is a factory"
      readonly message: '@hamur/test-utils: mountSuspended cannot send the factory of mockComponent({label}) to the browser; pass a module path: mockComponent({label}, "test/mocks/{file}")'
      readonly cause: "`mockComponent` was given a factory, which cannot be sent to the browser that `mountSuspended` mounts in."
      readonly fix: "Pass the module path of a file that default-exports the mock."
    }
  }
}
