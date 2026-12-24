// Written by scripts/api-report.ts from the declarations tsc emits for each entry point; run bun run api-report after a change.

// @hamur/icon
declare module "@hamur/icon" {
  type IconCustomize = (content: string, name: string, prefix: string) => string
  interface IconDefaults {
    size?: string | number
    class?: string
    mode?: IconMode
    aliases?: Record<string, string>
  }
  type IconMode = "svg" | "css"
  export interface IconOptions extends IconDefaults {
    provider?: "server" | "iconify" | "none"
    iconifyApiEndpoint?: string
    fallbackToApi?: boolean
    fetchTimeout?: number
    serverBundle?:
      | "local"
      | false
      | {
          collections: string[]
        }
    clientBundle?: {
      icons?: string[]
      scan?:
        | boolean
        | {
            include?: string[]
            exclude?: string[]
          }
      sizeLimitKb?: number
    }
    customCollections?: Array<{
      prefix: string
      dir: string
      recursive?: boolean
    }>
    cssLayer?: string
    cssSelectorPrefix?: string
    cssWherePseudo?: boolean
    cssClasses?: boolean
  }
  export interface IconProps {
    name: string
    size?: string | number
    mode?: IconMode
    title?: string
    customize?: IconCustomize
  }
  interface IconifyAlias extends Omit<Partial<IconifyIcon>, "body"> {
    parent: string
  }
  export interface IconifyIcon {
    body: string
    width?: number
    height?: number
    left?: number
    top?: number
    rotate?: number
    hFlip?: boolean
    vFlip?: boolean
    hidden?: boolean
  }
  export interface IconifyJSON {
    prefix: string
    icons: Record<string, IconifyIcon>
    aliases?: Record<string, IconifyAlias>
    width?: number
    height?: number
    left?: number
    top?: number
    not_found?: string[]
  }
  const _default: import("hamur/kit").HamurModule<IconOptions, IconOptions>
  export { _default as default }
}

// @hamur/icon/react
declare module "@hamur/icon/react" {
  export function Icon({ name, size, mode, title, customize, className, ...rest }: ReactIconProps): ReactNode
  type IconCustomize = (content: string, name: string, prefix: string) => string
  type IconMode = "svg" | "css"
  export interface IconProps {
    name: string
    size?: string | number
    mode?: IconMode
    title?: string
    customize?: IconCustomize
  }
  export type ReactIconProps = IconProps & Omit<SVGProps<SVGSVGElement>, keyof IconProps | "ref" | "children">
}

// @hamur/icon/vue
declare module "@hamur/icon/vue" {
  export const Icon: import("vue").DefineComponent<
    import("vue").ExtractPropTypes<{
      name: {
        type: StringConstructor
        required: true
      }
      size: {
        type: PropType<string | number>
      }
      mode: {
        type: PropType<IconMode>
      }
      title: {
        type: StringConstructor
      }
      customize: {
        type: PropType<IconCustomize>
      }
    }>,
    () => import("vue").VNode<
      import("vue").RendererNode,
      import("vue").RendererElement,
      {
        [key: string]: any
      }
    >,
    {},
    {},
    {},
    import("vue").ComponentOptionsMixin,
    import("vue").ComponentOptionsMixin,
    {},
    string,
    import("vue").PublicProps,
    Readonly<
      import("vue").ExtractPropTypes<{
        name: {
          type: StringConstructor
          required: true
        }
        size: {
          type: PropType<string | number>
        }
        mode: {
          type: PropType<IconMode>
        }
        title: {
          type: StringConstructor
        }
        customize: {
          type: PropType<IconCustomize>
        }
      }>
    > &
      Readonly<{}>,
    {},
    {},
    {},
    {},
    string,
    import("vue").ComponentProvideOptions,
    true,
    {},
    any
  >
  type IconCustomize = (content: string, name: string, prefix: string) => string
  type IconMode = "svg" | "css"
  export interface IconProps {
    name: string
    size?: string | number
    mode?: IconMode
    title?: string
    customize?: IconCustomize
  }
}

// @hamur/icon/preact
declare module "@hamur/icon/preact" {
  export function Icon({
    name,
    size,
    mode,
    title,
    customize,
    class: className,
    className: alias,
    ...rest
  }: PreactIconProps): ComponentChildren
  type IconCustomize = (content: string, name: string, prefix: string) => string
  type IconMode = "svg" | "css"
  export interface IconProps {
    name: string
    size?: string | number
    mode?: IconMode
    title?: string
    customize?: IconCustomize
  }
  export type PreactIconProps = IconProps & Omit<SVGAttributes<SVGSVGElement>, keyof IconProps | "ref" | "children">
}

// @hamur/icon/svelte
declare module "@hamur/icon/svelte" {
  export { default as Icon } from "./src/adapters/Icon.svelte"
  type IconCustomize = (content: string, name: string, prefix: string) => string
  type IconMode = "svg" | "css"
  export interface IconProps {
    name: string
    size?: string | number
    mode?: IconMode
    title?: string
    customize?: IconCustomize
  }
}

// @hamur/icon/solid
declare module "@hamur/icon/solid" {
  export const Icon: (
    props: import("./src/adapters/solid-icon.ts").SolidIconProps,
  ) => import("@solidjs/web").JSX.Element
  type IconCustomize = (content: string, name: string, prefix: string) => string
  type IconMode = "svg" | "css"
  export interface IconProps {
    name: string
    size?: string | number
    mode?: IconMode
    title?: string
    customize?: IconCustomize
  }
  export type SolidIconProps = IconProps &
    Omit<JSX.SvgSVGAttributes<SVGSVGElement>, keyof IconProps | "ref" | "children">
}

// @hamur/icon/html
declare module "@hamur/icon/html" {
  export type HtmlIconProps = IconProps & {
    class?: string
    [attribute: string]: unknown
  }
  export function Icon(props: HtmlIconProps): string
  type IconCustomize = (content: string, name: string, prefix: string) => string
  type IconMode = "svg" | "css"
  export interface IconProps {
    name: string
    size?: string | number
    mode?: IconMode
    title?: string
    customize?: IconCustomize
  }
}

// @hamur/icon/qwik
declare module "@hamur/icon/qwik" {
  export const Icon: import("@qwik.dev/core/public.js").Component<QwikIconProps>
  type IconCustomize = (content: string, name: string, prefix: string) => string
  type IconMode = "svg" | "css"
  export interface IconProps {
    name: string
    size?: string | number
    mode?: IconMode
    title?: string
    customize?: IconCustomize
  }
  export type QwikIconProps = Omit<IconProps, "customize"> & {
    customize$?: QRL<IconCustomize>
  } & Omit<PropsOf<"svg">, keyof IconProps | "ref" | "children">
}

// @hamur/icon/angular
declare module "@hamur/icon/angular" {
  export class Icon implements OnInit {
    readonly name: import("@angular/core/types/core.js").InputSignal<string>
    readonly size: import("@angular/core/types/core.js").InputSignal<string | number | undefined>
    readonly mode: import("@angular/core/types/core.js").InputSignal<IconMode | undefined>
    readonly title: import("@angular/core/types/core.js").InputSignal<string | undefined>
    readonly customize: import("@angular/core/types/core.js").InputSignal<IconCustomize | undefined>
    private readonly injector
    private readonly app
    private readonly config
    private readonly host
    private readonly renderer
    private readonly label
    private readonly labelledby
    private readonly uid
    private readonly answers
    private readonly view
    constructor()
    ngOnInit(): void
    private draw
    private element
  }
  type IconCustomize = (content: string, name: string, prefix: string) => string
  type IconMode = "svg" | "css"
  export interface IconProps {
    name: string
    size?: string | number
    mode?: IconMode
    title?: string
    customize?: IconCustomize
  }
}

// @hamur/icon/testing
declare module "@hamur/icon/testing" {
  export function loadIconCollections(prefixes: string[]): void
}
