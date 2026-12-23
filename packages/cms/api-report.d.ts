// Written by scripts/api-report.ts from the declarations tsc emits for each entry point; run bun run api-report after a change.

// @hamur/cms
declare module "@hamur/cms" {
  export interface CmsEntry {
    id: string
    collection: string
    path?: string
    locale?: string
    body?: unknown
    [field: string]: unknown
  }
  export interface CmsEntryEvent {
    tenant: string
    collection: string
    id: string
    version: number
    path: string | null
    previousPaths: string[]
  }
  type CmsIsolation = "rows" | "database"
  export interface CmsMedia {
    url: string
    alt: string
    width?: number
    height?: number
    type: string
    position: string
  }
  export interface CmsMenuItem {
    label: string
    entry?: string
    url?: string
    children?: CmsMenuItem[]
  }
  export interface CmsOptions {
    connection?: string
    admin?: {
      path?: string
      deployment?: "same" | "separate"
    }
    users?: string
    rebuildHook?: Secret
    tenancy?: false | CmsTenancy
    mixed?: {
      maxRows?: number
    }
    search?: {
      collections?: string[]
      maxBytes?: number
    }
    plans?: Record<string, CmsPlan>
    extensions?: string[]
    themes?: string[]
    retentionDays?: number
  }
  interface CmsPlan {
    entries?: number
    mediaBytes?: number
    users?: number
    locales?: number
    requests?: number
    isolation?: CmsIsolation
  }
  interface CmsTenancy {
    baseDomain: string
    isolation?: CmsIsolation
    dataDir?: string
    signup?: boolean
    graceDays?: number
    dnsResolver?: string
  }
  export interface CmsTenant {
    id: string
    slug: string
    name: string
    plan: string
    status: "provisioning" | "active" | "suspended" | "deleting"
    settings: Record<string, unknown>
  }
  export interface CmsUsageEvent {
    tenant: string
    metric: string
    value: number
    limit: number
  }
  const _default: import("hamur/kit").HamurModule<CmsOptions, CmsOptions>
  export { _default as default }
}
declare module "hamur" {
  interface HamurHooks {
    "cms:extensions": (files: string[]) => void | Promise<void>
  }
}

// @hamur/cms/server
declare module "@hamur/cms/server" {
  export interface CmsComment {
    id: string
    name: string
    at: string
    body: CommentNode[]
    deleted?: true
    replies?: CmsComment[]
  }
  export interface CmsCommentList {
    count: number
    items: CmsComment[]
    next?: string
    form?: {
      action: string
      fields: FormField[]
      signIn?: string
    }
  }
  export interface CmsEntryInput {
    path?: string | null
    data?: Record<string, unknown>
    body?: unknown
  }
  export interface CmsEntryWriter {
    create(
      entry: CmsEntryInput & {
        id?: string
        locale?: string
        translationOf?: string
        data: Record<string, unknown>
      },
    ): Promise<{
      id: string
      version: number
    }>
    update(
      id: string,
      change: CmsEntryInput & {
        version: number
      },
    ): Promise<{
      version: number
    }>
    publish(
      id: string,
      options: {
        version: number
        at?: Date | string
        until?: Date | string | null
      },
    ): Promise<{
      version: number
      status: EntryStatus
    }>
    unpublish(
      id: string,
      options: {
        version: number
      },
    ): Promise<{
      version: number
      status: EntryStatus
    }>
    schedule(
      id: string,
      options: {
        version: number
        at?: Date | string
        until?: Date | string | null
      },
    ): Promise<{
      version: number
      status: EntryStatus
    }>
    review(
      id: string,
      options:
        | {
            version: number
            review: "requested"
          }
        | {
            version: number
            review: "changes"
            note: string
          },
    ): Promise<{
      version: number
      review: EntryReview
    }>
    delete(
      id: string,
      options: {
        version: number
        purge?: false
      },
    ): Promise<{
      version: number
    }>
    delete(
      id: string,
      options: {
        version: number
        purge: true
      },
    ): Promise<void>
    restore(
      id: string,
      options: {
        version: number
      },
    ): Promise<{
      version: number
      status: EntryStatus
    }>
  }
  interface CmsMedia {
    url: string
    alt: string
    width?: number
    height?: number
    type: string
    position: string
  }
  export interface CmsMenuItem {
    label: string
    entry?: string
    url?: string
    children?: CmsMenuItem[]
  }
  interface CmsTenant {
    id: string
    slug: string
    name: string
    plan: string
    status: "provisioning" | "active" | "suspended" | "deleting"
    settings: Record<string, unknown>
  }
  export interface CmsUser {
    id: string
    name?: string
    email?: string
    emailVerified?: boolean
    platform?: boolean
  }
  export type CmsUsers = (ids: readonly string[]) => Promise<Iterable<CmsUser>> | Iterable<CmsUser>
  export type CommentNode =
    string | [tag: "p" | "strong" | "em" | "a" | "br", attributes: Record<string, string>, ...children: CommentNode[]]
  export interface CommentsQuery {
    limit?: number
    cursor?: string | null | undefined
  }
  type EntryReview = "requested" | "changes"
  type EntryStatus = "draft" | "scheduled" | "published" | "archived"
  interface FormField {
    name: string
    label: string
    control: "text" | "textarea" | "number" | "date" | "checkbox" | "select" | "checkboxes"
    hint?: string
    required?: boolean
    options?: string[]
    min?: number
    max?: number
    step?: number | "any"
    minLength?: number
    maxLength?: number
  }
  export function cmsEntry(event: HamurEvent, collection: string): CmsEntryWriter
  export function handoffURL(event: HamurEvent, tenant: string): Promise<string>
  export function useComments(
    event: HamurEvent,
    entry: {
      collection: string
      id: string
    },
    options?: CommentsQuery,
  ): Promise<CmsCommentList>
  export function useMedia(event: HamurEvent, id: string | null | undefined): Promise<CmsMedia | null>
  export function useMenu(event: HamurEvent, name: string): Promise<CmsMenuItem[]>
  export function useTenant(
    event: HamurEvent,
  ): Promise<Pick<CmsTenant, "id" | "plan" | "status" | "settings"> | undefined>
}

// @hamur/cms/client
declare module "@hamur/cms/client" {
  export interface CmsAdminContext {
    readonly base: string
    readonly timeZone: string | undefined
    open(path: string): void
  }
  export type CmsElementLoader<E extends HTMLElement> = () => Promise<{
    default: new () => E
  }>
  export interface CmsExtension {
    name: string
    fields?: Record<string, CmsFieldType>
    pages?: CmsExtensionPage[]
    panels?: CmsExtensionPanel[]
  }
  export interface CmsExtensionPage {
    path: string
    title: string
    can?: CmsExtensionRight
    element: CmsElementLoader<CmsPageElement>
  }
  export interface CmsExtensionPanel {
    title: string
    can?: CmsExtensionRight
    element: CmsElementLoader<CmsPageElement>
  }
  export type CmsExtensionRight =
    "Cms::read" | "Cms::media" | "Cms::menus" | "Cms::redirects" | "Cms::collections" | "Cms::users" | "Cms::settings"
  export interface CmsFieldElement<T = unknown> extends HTMLElement {
    value: T | undefined
    field?: CmsFieldInfo | undefined
  }
  export interface CmsFieldInfo {
    label: string
    required: boolean
    schema: Record<string, unknown>
  }
  export interface CmsFieldType {
    label: string
    schema?: Record<string, unknown>
    element: CmsElementLoader<CmsFieldElement<any>>
  }
  export interface CmsPageElement extends HTMLElement {
    admin?: CmsAdminContext | undefined
  }
  export const defineCmsExtension: (extension: CmsExtension) => CmsExtension
}

// @hamur/cms/html
declare module "@hamur/cms/html" {
  interface CmsComment {
    id: string
    name: string
    at: string
    body: CommentNode[]
    deleted?: true
    replies?: CmsComment[]
  }
  interface CmsCommentList {
    count: number
    items: CmsComment[]
    next?: string
    form?: {
      action: string
      fields: FormField[]
      signIn?: string
    }
  }
  export function CmsComments(props: CmsCommentsProps): string
  export interface CmsCommentsProps {
    comments: CmsCommentList
  }
  export function CmsForm(props: CmsFormProps): string
  export interface CmsFormProps {
    form: string
    action?: string
    fields?: readonly FormField[]
  }
  type CommentNode =
    string | [tag: "p" | "strong" | "em" | "a" | "br", attributes: Record<string, string>, ...children: CommentNode[]]
  interface FormField {
    name: string
    label: string
    control: "text" | "textarea" | "number" | "date" | "checkbox" | "select" | "checkboxes"
    hint?: string
    required?: boolean
    options?: string[]
    min?: number
    max?: number
    step?: number | "any"
    minLength?: number
    maxLength?: number
  }
}

// @hamur/cms/react
declare module "@hamur/cms/react" {
  interface CmsComment {
    id: string
    name: string
    at: string
    body: CommentNode[]
    deleted?: true
    replies?: CmsComment[]
  }
  interface CmsCommentList {
    count: number
    items: CmsComment[]
    next?: string
    form?: {
      action: string
      fields: FormField[]
      signIn?: string
    }
  }
  export function CmsComments(props: CmsCommentsProps): ReactNode
  export interface CmsCommentsProps {
    comments: CmsCommentList
  }
  export function CmsForm(props: CmsFormProps): ReactNode
  export interface CmsFormProps {
    form: string
    action?: string
    fields?: readonly FormField[]
  }
  type CommentNode =
    string | [tag: "p" | "strong" | "em" | "a" | "br", attributes: Record<string, string>, ...children: CommentNode[]]
  interface FormField {
    name: string
    label: string
    control: "text" | "textarea" | "number" | "date" | "checkbox" | "select" | "checkboxes"
    hint?: string
    required?: boolean
    options?: string[]
    min?: number
    max?: number
    step?: number | "any"
    minLength?: number
    maxLength?: number
  }
}

// @hamur/cms/preact
declare module "@hamur/cms/preact" {
  interface CmsComment {
    id: string
    name: string
    at: string
    body: CommentNode[]
    deleted?: true
    replies?: CmsComment[]
  }
  interface CmsCommentList {
    count: number
    items: CmsComment[]
    next?: string
    form?: {
      action: string
      fields: FormField[]
      signIn?: string
    }
  }
  export function CmsComments(props: CmsCommentsProps): ComponentChild
  export interface CmsCommentsProps {
    comments: CmsCommentList
  }
  export function CmsForm(props: CmsFormProps): ComponentChild
  export interface CmsFormProps {
    form: string
    action?: string
    fields?: readonly FormField[]
  }
  type CommentNode =
    string | [tag: "p" | "strong" | "em" | "a" | "br", attributes: Record<string, string>, ...children: CommentNode[]]
  interface FormField {
    name: string
    label: string
    control: "text" | "textarea" | "number" | "date" | "checkbox" | "select" | "checkboxes"
    hint?: string
    required?: boolean
    options?: string[]
    min?: number
    max?: number
    step?: number | "any"
    minLength?: number
    maxLength?: number
  }
}

// @hamur/cms/vue
declare module "@hamur/cms/vue" {
  interface CmsComment {
    id: string
    name: string
    at: string
    body: CommentNode[]
    deleted?: true
    replies?: CmsComment[]
  }
  interface CmsCommentList {
    count: number
    items: CmsComment[]
    next?: string
    form?: {
      action: string
      fields: FormField[]
      signIn?: string
    }
  }
  export const CmsComments: import("vue").DefineComponent<
    import("vue").ExtractPropTypes<{
      comments: {
        type: PropType<CmsCommentList>
        required: true
      }
    }>,
    () =>
      | string
      | VNode<
          import("vue").RendererNode,
          import("vue").RendererElement,
          {
            [key: string]: any
          }
        >
      | null,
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
        comments: {
          type: PropType<CmsCommentList>
          required: true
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
  export interface CmsCommentsProps {
    comments: CmsCommentList
  }
  export const CmsForm: import("vue").DefineComponent<
    import("vue").ExtractPropTypes<{
      form: {
        type: StringConstructor
        required: true
      }
      action: {
        type: StringConstructor
      }
      fields: {
        type: PropType<readonly FormField[]>
      }
    }>,
    () =>
      | string
      | VNode<
          import("vue").RendererNode,
          import("vue").RendererElement,
          {
            [key: string]: any
          }
        >
      | null,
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
        form: {
          type: StringConstructor
          required: true
        }
        action: {
          type: StringConstructor
        }
        fields: {
          type: PropType<readonly FormField[]>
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
  export interface CmsFormProps {
    form: string
    action?: string
    fields?: readonly FormField[]
  }
  type CommentNode =
    string | [tag: "p" | "strong" | "em" | "a" | "br", attributes: Record<string, string>, ...children: CommentNode[]]
  interface FormField {
    name: string
    label: string
    control: "text" | "textarea" | "number" | "date" | "checkbox" | "select" | "checkboxes"
    hint?: string
    required?: boolean
    options?: string[]
    min?: number
    max?: number
    step?: number | "any"
    minLength?: number
    maxLength?: number
  }
}

// @hamur/cms/svelte
declare module "@hamur/cms/svelte" {
  interface CmsComment {
    id: string
    name: string
    at: string
    body: CommentNode[]
    deleted?: true
    replies?: CmsComment[]
  }
  interface CmsCommentList {
    count: number
    items: CmsComment[]
    next?: string
    form?: {
      action: string
      fields: FormField[]
      signIn?: string
    }
  }
  export { default as CmsComments } from "./src/adapters/CmsComments.svelte"
  export interface CmsCommentsProps {
    comments: CmsCommentList
  }
  export { default as CmsForm } from "./src/adapters/CmsForm.svelte"
  export interface CmsFormProps {
    form: string
    action?: string
    fields?: readonly FormField[]
  }
  type CommentNode =
    string | [tag: "p" | "strong" | "em" | "a" | "br", attributes: Record<string, string>, ...children: CommentNode[]]
  interface FormField {
    name: string
    label: string
    control: "text" | "textarea" | "number" | "date" | "checkbox" | "select" | "checkboxes"
    hint?: string
    required?: boolean
    options?: string[]
    min?: number
    max?: number
    step?: number | "any"
    minLength?: number
    maxLength?: number
  }
}

// @hamur/cms/solid
declare module "@hamur/cms/solid" {
  interface CmsComment {
    id: string
    name: string
    at: string
    body: CommentNode[]
    deleted?: true
    replies?: CmsComment[]
  }
  interface CmsCommentList {
    count: number
    items: CmsComment[]
    next?: string
    form?: {
      action: string
      fields: FormField[]
      signIn?: string
    }
  }
  export function CmsComments(props: CmsCommentsProps): JSX.Element
  export interface CmsCommentsProps {
    comments: CmsCommentList
  }
  export function CmsForm(props: CmsFormProps): JSX.Element
  export interface CmsFormProps {
    form: string
    action?: string
    fields?: readonly FormField[]
  }
  type CommentNode =
    string | [tag: "p" | "strong" | "em" | "a" | "br", attributes: Record<string, string>, ...children: CommentNode[]]
  interface FormField {
    name: string
    label: string
    control: "text" | "textarea" | "number" | "date" | "checkbox" | "select" | "checkboxes"
    hint?: string
    required?: boolean
    options?: string[]
    min?: number
    max?: number
    step?: number | "any"
    minLength?: number
    maxLength?: number
  }
}

// @hamur/cms/qwik
declare module "@hamur/cms/qwik" {
  interface CmsComment {
    id: string
    name: string
    at: string
    body: CommentNode[]
    deleted?: true
    replies?: CmsComment[]
  }
  interface CmsCommentList {
    count: number
    items: CmsComment[]
    next?: string
    form?: {
      action: string
      fields: FormField[]
      signIn?: string
    }
  }
  export function CmsComments(props: CmsCommentsProps): JSXOutput
  export interface CmsCommentsProps {
    comments: CmsCommentList
  }
  export function CmsForm(props: CmsFormProps): JSXOutput
  export interface CmsFormProps {
    form: string
    action?: string
    fields?: readonly FormField[]
  }
  type CommentNode =
    string | [tag: "p" | "strong" | "em" | "a" | "br", attributes: Record<string, string>, ...children: CommentNode[]]
  interface FormField {
    name: string
    label: string
    control: "text" | "textarea" | "number" | "date" | "checkbox" | "select" | "checkboxes"
    hint?: string
    required?: boolean
    options?: string[]
    min?: number
    max?: number
    step?: number | "any"
    minLength?: number
    maxLength?: number
  }
}

// @hamur/cms/angular
declare module "@hamur/cms/angular" {
  interface CmsComment {
    id: string
    name: string
    at: string
    body: CommentNode[]
    deleted?: true
    replies?: CmsComment[]
  }
  interface CmsCommentList {
    count: number
    items: CmsComment[]
    next?: string
    form?: {
      action: string
      fields: FormField[]
      signIn?: string
    }
  }
  export class CmsComments {
    readonly comments: import("@angular/core/types/core.js").InputSignal<CmsCommentList>
    private readonly host
    private readonly renderer
    constructor()
  }
  export interface CmsCommentsProps {
    comments: CmsCommentList
  }
  export class CmsForm {
    readonly form: import("@angular/core/types/core.js").InputSignal<string>
    readonly action: import("@angular/core/types/core.js").InputSignal<string | undefined>
    readonly fields: import("@angular/core/types/core.js").InputSignal<readonly FormField[] | undefined>
    private readonly host
    private readonly renderer
    constructor()
  }
  export interface CmsFormProps {
    form: string
    action?: string
    fields?: readonly FormField[]
  }
  type CommentNode =
    string | [tag: "p" | "strong" | "em" | "a" | "br", attributes: Record<string, string>, ...children: CommentNode[]]
  interface FormField {
    name: string
    label: string
    control: "text" | "textarea" | "number" | "date" | "checkbox" | "select" | "checkboxes"
    hint?: string
    required?: boolean
    options?: string[]
    min?: number
    max?: number
    step?: number | "any"
    minLength?: number
    maxLength?: number
  }
}
