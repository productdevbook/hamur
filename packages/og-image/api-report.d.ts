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
      ? A extends [infer P, string | null, number, ...unknown[]]
        ? P
        : A extends [unknown, infer P, ...unknown[]]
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

// @hamur/og-image/qwik
declare module "@hamur/og-image/qwik" {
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
