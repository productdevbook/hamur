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

// @hamur/icon/diagnostics
declare module "@hamur/icon/diagnostics" {
  export const DIAGNOSTICS: {
    readonly HAMUR_E5901: {
      readonly title: "An icon option has an invalid value"
      readonly message: "{subject} must be {expected} (got {shown})"
      readonly cause: "An `icon` option has a value the module does not accept. The message names the option."
      readonly fix: "Fix the option as the message says."
    }
    readonly HAMUR_E5902: {
      readonly title: "An icon:collections entry is not Iconify JSON"
      readonly message: "icon:collections: collections[{prefix}] must be Iconify JSON, {{ prefix, icons }}"
      readonly cause: "An entry of the `icon:collections` hook is not Iconify JSON."
      readonly fix: "Pass `{ prefix, icons }`."
    }
    readonly HAMUR_E5903: {
      readonly title: "appConfig.icon.customize is a function"
      readonly message: "appConfig.icon.customize is a function, and the app config is sent to the browser as data; pass customize as a prop of Icon"
      readonly cause: "`appConfig.icon.customize` is a function. The app config is sent to the browser as data."
      readonly fix: "Pass `customize` as a prop of `Icon`."
      readonly retired: true
    }
    readonly HAMUR_E5904: {
      readonly title: "The client icon bundle is over its size limit"
      readonly message: "The icon client bundle is {size} KB, over icon.clientBundle.sizeLimitKb {limit}"
      readonly cause: "The icons bundled into the client are over the size limit."
      readonly fix: "Bundle fewer icons, or raise the limit. The message says by how much."
    }
    readonly HAMUR_E5905: {
      readonly title: "A custom icon file is not an SVG"
      readonly message: "not an SVG file (no <svg> element)"
      readonly cause: "A custom icon file has no `<svg>` element."
      readonly fix: "Use an SVG file."
    }
    readonly HAMUR_E5906: {
      readonly title: "A custom icon name is not a valid name"
      readonly message: "custom icon name {name} must match {pattern}"
      readonly cause: "A custom icon name does not match the allowed pattern."
      readonly fix: "Rename the file."
    }
    readonly HAMUR_E5907: {
      readonly title: "Two custom icons have one name"
      readonly message: "icon name {name} is also the name of {origin}"
      readonly cause: "Two custom icon files give one icon name."
      readonly fix: "Rename one."
    }
    readonly HAMUR_E5908: {
      readonly title: "loadIconCollections names a bad prefix"
      readonly message: 'loadIconCollections: "{prefix}" is not a collection prefix'
      readonly cause: "A prefix given to `loadIconCollections` is not the name of an Iconify collection."
      readonly fix: "Pass collection prefixes such as `mdi`."
    }
    readonly HAMUR_E5909: {
      readonly title: "loadIconCollections finds no collection"
      readonly message: 'loadIconCollections: collection "{prefix}" is not installed; looked for {looked} from {rootDir} up. Add @iconify-json/{prefix} to the app\'s devDependencies'
      readonly cause: "A test loads an icon collection that is not installed in `node_modules`."
      readonly fix: "Install `@iconify-json/<prefix>` as a dev dependency."
    }
    readonly HAMUR_E5910: {
      readonly title: "An icon option has an invalid value (value not accepted)"
      readonly message: "{subject} {value} is not {expected}"
      readonly cause: "An `icon` option has a value the module does not accept. The message names the option."
      readonly fix: "Fix the option as the message says."
    }
    readonly HAMUR_E5911: {
      readonly title: "An icon option has an invalid value (unknown option)"
      readonly message: "{subject} is not an option; use {allowed}"
      readonly cause: "An `icon` option has a value the module does not accept. The message names the option."
      readonly fix: "Fix the option as the message says."
    }
    readonly HAMUR_E5912: {
      readonly title: "An icon option has an invalid value (….prefix … must match …)"
      readonly message: "{at}.prefix {prefix} must match {NAME_PATTERN}"
      readonly cause: "An `icon` option has a value the module does not accept. The message names the option."
      readonly fix: "Fix the option as the message says."
    }
    readonly HAMUR_E5913: {
      readonly title: "An icon option has an invalid value (path that does not exist)"
      readonly message: "{subject} {value} does not exist"
      readonly cause: "An `icon` option has a value the module does not accept. The message names the option."
      readonly fix: "Fix the option as the message says."
    }
    readonly HAMUR_E5914: {
      readonly title: "An icon option has an invalid value (….prefix … is already an installed collection)"
      readonly message: "{at}.prefix {prefix} is already an installed collection"
      readonly cause: "An `icon` option has a value the module does not accept. The message names the option."
      readonly fix: "Fix the option as the message says."
    }
    readonly HAMUR_E5915: {
      readonly title: "An icon option has an invalid value (….prefix … is used twice)"
      readonly message: "{at}.prefix {prefix} is used twice"
      readonly cause: "An `icon` option has a value the module does not accept. The message names the option."
      readonly fix: "Fix the option as the message says."
    }
    readonly HAMUR_E5916: {
      readonly title: "An icon option has an invalid value (icon.cssSelectorPrefix … must match …)"
      readonly message: "icon.cssSelectorPrefix {cssSelectorPrefix} must match {SELECTOR_PREFIX}"
      readonly cause: "An `icon` option has a value the module does not accept. The message names the option."
      readonly fix: "Fix the option as the message says."
    }
  }
}
