// Written by scripts/api-report.ts from the declarations tsc emits for each entry point; run bun run api-report after a change.

// @hamur/og-image
declare module "@hamur/og-image" {
  interface DefaultProps {
    title?: string
    description?: string
  }
  export interface OgImageInput<N extends keyof OgTemplates = keyof OgTemplates> {
    template?: N
    props?: OgTemplates[N]
    alt?: string
    width?: number
    height?: number
  }
  export interface OgImageOptions {
    template?: string
    width?: number
    height?: number
    prerender?: boolean
    runtime?:
      | false
      | {
          cloudflare?: string
          bun?: boolean
        }
    fonts?: string[]
    emoji?: "noto" | false
  }
  export interface OgTemplates {
    Default: DefaultProps
  }
  const _default: import("hamur/kit").HamurModule<OgImageOptions, OgImageOptions>
  export { _default as default }
}

// @hamur/og-image/template
declare module "@hamur/og-image/template" {
  interface DefaultProps {
    title?: string
    description?: string
  }
  export type OgComponentProps<T> = T extends abstract new (...args: never) => {
    $props: infer P
  }
    ? P
    : T extends (...args: infer A) => unknown
      ? A extends [unknown, infer P, ...unknown[]]
        ? P
        : A extends [(infer P)?, ...unknown[]]
          ? P
          : never
      : never
  export class OgHtml {
    readonly value: string
    constructor(value: string)
    toString(): string
  }
  export interface OgImageInput<N extends keyof OgTemplates = keyof OgTemplates> {
    template?: N
    props?: OgTemplates[N]
    alt?: string
    width?: number
    height?: number
  }
  export type OgTemplate<P = Record<string, unknown>> = (props: P, context: OgTemplateContext) => string | OgHtml
  export interface OgTemplateContext {
    site: {
      url?: string
      name?: string
      description?: string
    }
  }
  export type OgTemplateProps<T> = T extends OgTemplate<infer P> ? P : never
  export interface OgTemplates {
    Default: DefaultProps
  }
  export function defineOgTemplate<P>(render: OgTemplate<P>): OgTemplate<P>
  export function escapeHtml(value: unknown): string
  export function html(strings: TemplateStringsArray, ...values: unknown[]): OgHtml
}

// @hamur/og-image/server
declare module "@hamur/og-image/server" {
  const _default: import("hamur/server").ServerDefinition
  export { _default as default }
  export const ogImageRoute: import("hamur/adapter").Handler<unknown, Response, unknown, Response, {}>
}

// @hamur/og-image/react
declare module "@hamur/og-image/react" {
  interface DefaultProps {
    title?: string
    description?: string
  }
  export interface OgImageInput<N extends keyof OgTemplates = keyof OgTemplates> {
    template?: N
    props?: OgTemplates[N]
    alt?: string
    width?: number
    height?: number
  }
  export interface OgTemplates {
    Default: DefaultProps
  }
  export function defineOgImage<N extends keyof OgTemplates = "Default">(input?: OgImageInput<N>): void
}

// @hamur/og-image/vue
declare module "@hamur/og-image/vue" {
  interface DefaultProps {
    title?: string
    description?: string
  }
  export interface OgImageInput<N extends keyof OgTemplates = keyof OgTemplates> {
    template?: N
    props?: OgTemplates[N]
    alt?: string
    width?: number
    height?: number
  }
  export interface OgTemplates {
    Default: DefaultProps
  }
  export function defineOgImage<N extends keyof OgTemplates = "Default">(input?: OgImageInput<N>): void
}

// @hamur/og-image/preact
declare module "@hamur/og-image/preact" {
  interface DefaultProps {
    title?: string
    description?: string
  }
  export interface OgImageInput<N extends keyof OgTemplates = keyof OgTemplates> {
    template?: N
    props?: OgTemplates[N]
    alt?: string
    width?: number
    height?: number
  }
  export interface OgTemplates {
    Default: DefaultProps
  }
  export function defineOgImage<N extends keyof OgTemplates = "Default">(input?: OgImageInput<N>): void
}

// @hamur/og-image/svelte
declare module "@hamur/og-image/svelte" {
  interface DefaultProps {
    title?: string
    description?: string
  }
  export interface OgImageInput<N extends keyof OgTemplates = keyof OgTemplates> {
    template?: N
    props?: OgTemplates[N]
    alt?: string
    width?: number
    height?: number
  }
  export interface OgTemplates {
    Default: DefaultProps
  }
  export function defineOgImage<N extends keyof OgTemplates = "Default">(input?: OgImageInput<N>): void
}

// @hamur/og-image/solid
declare module "@hamur/og-image/solid" {
  interface DefaultProps {
    title?: string
    description?: string
  }
  export interface OgImageInput<N extends keyof OgTemplates = keyof OgTemplates> {
    template?: N
    props?: OgTemplates[N]
    alt?: string
    width?: number
    height?: number
  }
  export interface OgTemplates {
    Default: DefaultProps
  }
  export function defineOgImage<N extends keyof OgTemplates = "Default">(input?: OgImageInput<N>): void
}

// @hamur/og-image/html
declare module "@hamur/og-image/html" {
  interface DefaultProps {
    title?: string
    description?: string
  }
  export interface OgImageInput<N extends keyof OgTemplates = keyof OgTemplates> {
    template?: N
    props?: OgTemplates[N]
    alt?: string
    width?: number
    height?: number
  }
  export interface OgTemplates {
    Default: DefaultProps
  }
  export function defineOgImage<N extends keyof OgTemplates = "Default">(input?: OgImageInput<N>): void
}

// @hamur/og-image/diagnostics
declare module "@hamur/og-image/diagnostics" {
  export const DIAGNOSTICS: {
    readonly HAMUR_E6101: {
      readonly title: "An og-image option has an invalid value"
      readonly message: "{subject} must be {expected} (got {shown})"
      readonly cause: "An `ogImage` option has a value the module does not accept. The message names the option."
      readonly fix: "Fix the option as the message says."
    }
    readonly HAMUR_E6102: {
      readonly title: "An og-image template file name does not start with an upper-case letter"
      readonly message: "og-image: {path}: a template name starts with an upper-case letter"
      readonly cause: "The name of a template file in `app/og/` does not start with an upper-case letter."
      readonly fix: "Rename the file."
    }
    readonly HAMUR_E6103: {
      readonly title: "Two og-image templates have one name"
      readonly message: 'og-image: two templates named "{name}": {earlier}, {path}'
      readonly cause: "Two template files in `app/og/` give one template name."
      readonly fix: "Rename one."
    }
    readonly HAMUR_E6104: {
      readonly title: "An og-image template file exports no template"
      readonly message: "og-image: {path} must export {what}"
      readonly cause: "A template file does not have a default export: `defineOgTemplate(…)` in a `.ts` file, a component in the other files."
      readonly fix: "Export the template as default."
    }
    readonly HAMUR_E6105: {
      readonly title: "ogImage.template is not a template in app/og/"
      readonly message: "ogImage.template {options} is not a template in app/og/ (have: {templates})"
      readonly cause: "`ogImage.template` names a template that is not in `app/og/`."
      readonly fix: "Use one of the templates the message lists."
    }
    readonly HAMUR_E6106: {
      readonly title: "A runtimeConfig key reads the og-image signing secret"
      readonly message: "runtimeConfig.{key} reads {secret}, which signs the og-image URLs; rename the key"
      readonly cause: "A `runtimeConfig` key reads the environment variable that holds the secret signing og-image URLs."
      readonly fix: "Rename the key."
      readonly retired: true
    }
    readonly HAMUR_E6107: {
      readonly title: "The built wrangler.json lacks the Browser Rendering binding of og-image"
      readonly message: 'og-image: ogImage.runtime.cloudflare is {binding} but wrangler.json has no "browser": {{ "binding": {binding} }}'
      readonly cause: "The built `wrangler.json` has no Browser Rendering binding, and `ogImage.runtime.cloudflare` names one."
      readonly fix: "Add the binding to the wrangler config."
    }
    readonly HAMUR_E6108: {
      readonly title: "An og-image font cannot be downloaded"
      readonly message: "og-image: font {entry}: could not download {url}: {response}"
      readonly cause: "A font of `ogImage.fonts` cannot be downloaded."
      readonly fix: "Check the network, or put the file in `public/fonts/`."
    }
    readonly HAMUR_E6109: {
      readonly title: "An og-image font is found in no provider"
      readonly message: "og-image: font {name} not found in @hamur/fonts providers or public/fonts/"
      readonly cause: "A font of `ogImage.fonts` is neither in the providers of `@hamur/fonts` nor in `public/fonts/`."
      readonly fix: "Fix the name, or add the file to `public/fonts/`."
    }
    readonly HAMUR_W6110: {
      readonly title: "ogImage.runtime has no effect on the preset"
      readonly message: "og-image: ogImage.runtime has no effect on a static preset"
      readonly cause: "`ogImage.runtime` has no effect on the preset. The message says why."
      readonly fix: "Remove the option, or use a preset it applies to."
    }
    readonly HAMUR_E6111: {
      readonly title: "defineOgImage is called outside an app"
      readonly message: "defineOgImage() must be called inside a Hamur app"
      readonly cause: "`defineOgImage` is called where no app is running, such as at the top level of a module."
      readonly fix: "Call it in a page, a layout or a plugin."
    }
    readonly HAMUR_E6112: {
      readonly title: "An og-image template does not exist"
      readonly message: "og-image: no template {template} in app/og/ (have: {names})"
      readonly cause: "`defineOgImage` names a template that has no file in `app/og/`."
      readonly fix: "Name a template of `app/og/`, or add the file."
    }
    readonly HAMUR_E6113: {
      readonly title: "The props of an og-image are not an object"
      readonly message: "og-image: props of {template} must be an object of JSON values (got {shown})"
      readonly cause: "The `props` of `defineOgImage` are not a plain object."
      readonly fix: "Pass an object of JSON values."
    }
    readonly HAMUR_E6114: {
      readonly title: "The props of an og-image are not JSON"
      readonly message: "og-image: props of {template} must be JSON values (got {kind} at {path})"
      readonly cause: "A value in the `props` of `defineOgImage` is not JSON, such as a function, a Date or a cycle."
      readonly fix: "Pass strings, numbers, booleans, null, arrays and plain objects."
    }
    readonly HAMUR_E6115: {
      readonly title: "An og-image width or height is not an integer in range"
      readonly message: "og-image: {key} must be an integer from 1 to {max} (got {shown})"
      readonly cause: "The `width` or `height` of an og-image is not an integer in range."
      readonly fix: "Use an integer in the range."
    }
    readonly HAMUR_E6116: {
      readonly title: "The alt of an og-image is not a string"
      readonly message: "og-image: alt must be a string (got {shown})"
      readonly cause: "The `alt` of `defineOgImage` is not a string."
      readonly fix: "Pass a string."
    }
    readonly HAMUR_E6117: {
      readonly title: "The adapter cannot render a component template"
      readonly message: 'og-image: the adapter\'s server entry exports no renderComponent, which the component template "{name}" needs'
      readonly cause: "A template of `app/og/` is a component, and the adapter's server entry has no `renderComponent` to draw it."
      readonly fix: "Write the template as a function that returns HTML, or use an adapter that renders components."
    }
    readonly HAMUR_E6118: {
      readonly title: "Browser Rendering answered with an error"
      readonly message: "og-image: {page}: Browser Rendering answered {status}"
      readonly cause: "The Browser Rendering binding answered the screenshot request with a status other than 2xx."
      readonly fix: "Check the `BROWSER` binding and the plan of the account."
    }
    readonly HAMUR_E6119: {
      readonly title: "Browser Rendering did not answer a PNG"
      readonly message: "og-image: {page}: Browser Rendering answered {type}, not a PNG"
      readonly cause: "The Browser Rendering binding answered with something that is not a PNG image."
      readonly fix: "Check the `BROWSER` binding and the plan of the account."
    }
    readonly HAMUR_E6120: {
      readonly title: "The og-image secret is not set"
      readonly message: "og-image: set {name} to render images at run time"
      readonly cause: "Images are rendered at run time and the secret that signs their URLs is not set."
      readonly fix: "Set the variable to a random string."
    }
    readonly HAMUR_E6121: {
      readonly title: "The og-image secret is too short"
      readonly message: "og-image: {name} must be at least {min} characters"
      readonly cause: "The secret that signs og-image URLs is shorter than the minimum."
      readonly fix: "Set a longer random string."
    }
    readonly HAMUR_E6122: {
      readonly title: "defineOgTemplate has no render function"
      readonly message: "defineOgTemplate needs a function of the props that returns HTML"
      readonly cause: "`defineOgTemplate` got something that is not a function."
      readonly fix: "Pass a function of the props that returns HTML."
    }
    readonly HAMUR_E6123: {
      readonly title: "An og-image option has an invalid value (unknown option without a list)"
      readonly message: "{subject} is not an option"
      readonly cause: "An `ogImage` option has a value the module does not accept. The message names the option."
      readonly fix: "Fix the option as the message says."
    }
    readonly HAMUR_E6124: {
      readonly title: "An og-image option has an invalid value (value breaks a rule)"
      readonly message: "{subject} {value} must be {expected}"
      readonly cause: "An `ogImage` option has a value the module does not accept. The message names the option."
      readonly fix: "Fix the option as the message says."
    }
    readonly HAMUR_E6125: {
      readonly title: "The built wrangler.json has a compatibility_date too early for Browser Rendering"
      readonly message: "og-image: Browser Rendering quick actions need compatibility_date {required} or later (wrangler.json has {found})"
      readonly cause: "Browser Rendering quick actions need a later `compatibility_date` than the built `wrangler.json` has."
      readonly fix: "Set `compatibility_date` to the date the message names, or a later one."
    }
    readonly HAMUR_W6126: {
      readonly title: "ogImage.runtime.cloudflare has no effect on the preset"
      readonly message: "og-image: ogImage.runtime.cloudflare has no effect on preset {preset}"
      readonly cause: "`ogImage.runtime.cloudflare` names a binding, and the preset is not a Cloudflare preset."
      readonly fix: "Remove the option, or use a Cloudflare preset."
    }
    readonly HAMUR_W6127: {
      readonly title: "ogImage.runtime.bun has no effect on the preset"
      readonly message: "og-image: ogImage.runtime.bun has no effect on preset {preset}"
      readonly cause: "`ogImage.runtime.bun` is on, and the preset is not a Bun preset."
      readonly fix: "Remove the option, or use a Bun preset."
    }
    readonly HAMUR_W6128: {
      readonly title: "The preset has no browser at run time"
      readonly message: "og-image: preset {preset} has no browser at run time; pages rendered there get SVG images, which Facebook, X and LinkedIn do not show"
      readonly cause: "No `ogImage.runtime` browser applies to the preset, so pages rendered at run time get SVG images."
      readonly fix: "Set `ogImage.runtime` for the preset, or prerender the images."
    }
  }
}
