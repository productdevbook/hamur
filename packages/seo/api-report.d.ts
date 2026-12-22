// Written by scripts/api-report.ts from the declarations tsc emits for each entry point; run bun run api-report after a change.

// @hamur/seo
declare module "@hamur/seo" {
  type IdentityNode = SchemaNode & {
    "@type": "Organization" | "Person" | "LocalBusiness"
    name: string
  }
  export interface LinkCheckerConfig {
    failOnError?: boolean
    external?: boolean
    report?: Array<"json" | "markdown" | "html">
    exclude?: string[]
    rules?: Partial<Record<LinkRuleId, "error" | "warning" | false>>
  }
  export type LinkRuleId =
    | "broken"
    | "missing-anchor"
    | "redirect"
    | "trailing-slash"
    | "absolute-site-url"
    | "javascript-href"
    | "empty-text"
    | "double-slash"
    | "uppercase"
    | "whitespace"
    | "external-broken"
    | "broken-asset"
  export interface LlmsConfig {
    title?: string
    description?: string
    exclude?: string[]
  }
  export interface RobotsConfig {
    groups?: RobotsGroup[]
    blockAiBots?: boolean
    fromRules?: boolean
  }
  export interface RobotsGroup {
    userAgent: string | string[]
    allow?: string[]
    disallow?: string[]
    crawlDelay?: number
  }
  type SchemaNode = {
    "@type": string | string[]
    "@id"?: string
    [key: string]: unknown
  }
  export interface SeoConfig {
    robots?: boolean | RobotsConfig
    sitemap?: boolean | SitemapConfig
    schemaOrg?:
      | boolean
      | {
          identity?: IdentityNode
        }
    linkChecker?: boolean | LinkCheckerConfig
    llms?: boolean | LlmsConfig
  }
  export type SitemapChangeFrequency = "always" | "hourly" | "daily" | "weekly" | "monthly" | "yearly" | "never"
  export interface SitemapConfig {
    sources?: string[]
    exclude?: string[]
    chunkSize?: number
  }
  export interface SitemapEntry {
    loc: string
    lastmod?: string | Date
    changefreq?: SitemapChangeFrequency
    priority?: number
    images?: Array<{
      loc: string
    }>
    videos?: SitemapVideo[]
    alternates?: Array<{
      hreflang: string
      href: string
    }>
  }
  export interface SitemapPage {
    total: number
    entries: SitemapEntry[]
  }
  export interface SitemapVideo {
    thumbnail_loc: string
    title: string
    description: string
    content_loc?: string
    player_loc?: string
    duration?: number
  }
  export function addSitemapSource(path: string): void
  const _default: import("hamur/kit").HamurModule<SeoConfig, SeoConfig>
  export { _default as default }
}

// @hamur/seo/server
declare module "@hamur/seo/server" {
  type SitemapChangeFrequency = "always" | "hourly" | "daily" | "weekly" | "monthly" | "yearly" | "never"
  interface SitemapEntry {
    loc: string
    lastmod?: string | Date
    changefreq?: SitemapChangeFrequency
    priority?: number
    images?: Array<{
      loc: string
    }>
    videos?: SitemapVideo[]
    alternates?: Array<{
      hreflang: string
      href: string
    }>
  }
  interface SitemapPage {
    total: number
    entries: SitemapEntry[]
  }
  export type SitemapSource = (event: HamurEvent, page: SitemapSourcePage) => Promise<SitemapEntry[] | SitemapPage>
  export interface SitemapSourcePage {
    offset: number
    limit: number
  }
  interface SitemapVideo {
    thumbnail_loc: string
    title: string
    description: string
    content_loc?: string
    player_loc?: string
    duration?: number
  }
  export function defineSitemapSource(source: SitemapSource): SitemapSource
}

// @hamur/seo/schema
declare module "@hamur/seo/schema" {
  type Address = string | PostalAddressInput | NodeRef
  export type AggregateRatingInput = {
    "@id"?: string
    ratingValue: number | `${number}`
    bestRating?: number | `${number}`
    worstRating?: number | `${number}`
    itemReviewed?: Link
  } & (
    | {
        ratingCount: number
        reviewCount?: number
      }
    | {
        reviewCount: number
        ratingCount?: number
      }
  )
  export type AnswerInput = {
    "@id"?: string
    text: string
    url?: string
    author?: Link
    datePublished?: DateLike
  }
  type ArticleFields = Base & {
    headline: string
    author?: Link
    publisher?: Link
    datePublished?: DateLike
    dateModified?: DateLike
    articleSection?: string
    articleBody?: string
    wordCount?: number
    inLanguage?: string
    keywords?: Many<string>
    mainEntityOfPage?: string | NodeRef
    isAccessibleForFree?: boolean
  }
  export type ArticleInput = ArticleFields
  type Base = {
    "@id"?: string
    name?: string
    alternateName?: string
    description?: string
    url?: string
    image?: Link
    sameAs?: Many<string>
    identifier?: string
  }
  export type BlogPostingInput = ArticleFields
  export type BookInput = Base & {
    name: string
    author: string | NodeRef | (string | NodeRef)[]
    isbn?: string
    numberOfPages?: number
    bookFormat?: string
    datePublished?: DateLike
    publisher?: Link
    inLanguage?: string
    workExample?: Many<NodeRef>
    aggregateRating?: AggregateRatingInput | NodeRef
    review?: Many<ReviewInput | NodeRef>
  }
  export type BreadcrumbListInput = {
    "@id"?: string
    itemListElement: (ListItemInput | NodeRef)[]
  }
  export type ContactPointInput = {
    "@id"?: string
    contactType?: string
    telephone?: string
    email?: string
    areaServed?: Many<string>
    availableLanguage?: Many<string>
  }
  export type CourseInput = Base & {
    name: string
    description: string
    provider?: Link
    courseCode?: string
    hasCourseInstance?: Many<NodeRef>
    inLanguage?: string
    offers?: Many<OfferInput | NodeRef>
  }
  export type DateLike = string | Date
  export type EventInput = Base & {
    name: string
    startDate: DateLike
    location:
      | string
      | NodeRef
      | {
          "@type"?: "Place" | "VirtualLocation"
          name?: string
          address?: Address
          url?: string
        }
    endDate?: DateLike
    eventStatus?: string
    eventAttendanceMode?: string
    organizer?: Link
    performer?: Link
    offers?: Many<OfferInput | NodeRef>
    previousStartDate?: DateLike
  }
  export type FaqPageInput = Base & {
    mainEntity: Many<QuestionInput | NodeRef>
    datePublished?: DateLike
    dateModified?: DateLike
    inLanguage?: string
  }
  export type HowToInput = Base & {
    name: string
    step: Many<HowToStepInput | NodeRef | string>
    totalTime?: string
    estimatedCost?: string | NodeRef
    supply?: Many<string | NodeRef>
    tool?: Many<string | NodeRef>
  }
  export type HowToStepInput = {
    "@id"?: string
    name?: string
    text?: string
    url?: string
    image?: Link
  }
  export type IdentityNode = SchemaNode & {
    "@type": "Organization" | "Person" | "LocalBusiness"
    name: string
  }
  export type ImageObjectInput = Base & {
    contentUrl: string
    width?: number | string
    height?: number | string
    caption?: string
    creator?: Link
    creditText?: string
    copyrightNotice?: string
    license?: string
    acquireLicensePage?: string
  }
  export type JobPostingInput = Base & {
    title: string
    description: string
    datePosted: DateLike
    hiringOrganization: string | NodeRef
    validThrough?: DateLike
    employmentType?: Many<string>
    jobLocation?: Many<
      | NodeRef
      | {
          "@type": "Place"
          address: Address
        }
    >
    jobLocationType?: string
    baseSalary?: NodeRef
    directApply?: boolean
    applicantLocationRequirements?: Many<NodeRef>
    identifier?: string | NodeRef
  }
  type Link = Many<string | NodeRef>
  export type ListItemInput = {
    "@type"?: "ListItem"
    "@id"?: string
    position?: number
    name?: string
    item?: string | NodeRef
  }
  export type LocalBusinessInput = Base & {
    name: string
    address: Address
    telephone?: string
    email?: string
    priceRange?: string
    logo?: string | NodeRef
    geo?:
      | NodeRef
      | {
          "@type": "GeoCoordinates"
          latitude: number
          longitude: number
        }
    openingHours?: Many<string>
    openingHoursSpecification?: Many<NodeRef>
    servesCuisine?: Many<string>
    areaServed?: Many<string | NodeRef>
    aggregateRating?: AggregateRatingInput | NodeRef
    review?: Many<ReviewInput | NodeRef>
  }
  type Many<T> = T | T[]
  export type NodeRef =
    | SchemaNode
    | {
        "@id": string
      }
  export type OfferInput = {
    "@id"?: string
    price: Price
    priceCurrency: string
    availability?: string
    itemCondition?: string
    priceValidUntil?: DateLike
    validFrom?: DateLike
    url?: string
    seller?: Link
    name?: string
    sku?: string
  }
  export type OrganizationInput = Base & {
    name: string
    legalName?: string
    logo?: string | NodeRef
    email?: string
    telephone?: string
    address?: Address
    contactPoint?: Many<ContactPointInput | NodeRef>
    foundingDate?: DateLike
    founder?: Link
    parentOrganization?: Link
    taxID?: string
    vatID?: string
  }
  export type PersonInput = Base & {
    name: string
    givenName?: string
    familyName?: string
    email?: string
    telephone?: string
    jobTitle?: string
    worksFor?: Link
    birthDate?: DateLike
    address?: Address
    nationality?: string
  }
  export type PostalAddressInput = {
    "@id"?: string
    streetAddress?: string
    addressLocality?: string
    addressRegion?: string
    postalCode?: string
    addressCountry?: string
  }
  type Price = number | `${number}`
  export type ProductInput = Base & {
    name: string
    offers?: Many<OfferInput | NodeRef>
    aggregateRating?: AggregateRatingInput | NodeRef
    review?: Many<ReviewInput | NodeRef>
    brand?: string | NodeRef
    sku?: string
    gtin?: string
    gtin13?: string
    mpn?: string
    color?: string
    category?: string
  }
  export type QuestionInput = {
    "@id"?: string
    name: string
    acceptedAnswer: AnswerInput | NodeRef
    text?: string
    answerCount?: number
    author?: Link
    datePublished?: DateLike
  }
  export type RatingInput = {
    "@id"?: string
    ratingValue: number | `${number}`
    bestRating?: number | `${number}`
    worstRating?: number | `${number}`
  }
  export type RecipeInput = Base & {
    name: string
    image: Link
    author?: Link
    datePublished?: DateLike
    prepTime?: string
    cookTime?: string
    totalTime?: string
    recipeYield?: Many<string | number>
    recipeCategory?: string
    recipeCuisine?: string
    recipeIngredient?: string[]
    recipeInstructions?: Many<string | NodeRef>
    keywords?: Many<string>
    aggregateRating?: AggregateRatingInput | NodeRef
  }
  export type ReviewInput = Base & {
    reviewRating: RatingInput | NodeRef
    author: string | NodeRef
    reviewBody?: string
    datePublished?: DateLike
    itemReviewed?: Link
    publisher?: Link
  }
  export type SchemaNode = {
    "@type": string | string[]
    "@id"?: string
    [key: string]: unknown
  }
  export type SoftwareAppInput = Base & {
    name: string
    applicationCategory?: string
    operatingSystem?: string
    offers?: Many<OfferInput | NodeRef>
    aggregateRating?: AggregateRatingInput | NodeRef
    review?: Many<ReviewInput | NodeRef>
    softwareVersion?: string
    downloadUrl?: string
  }
  type Typed<Type extends string, Input> = Omit<Input, "@type"> & {
    "@type": Type
  }
  export type VideoObjectInput = Base & {
    name: string
    thumbnailUrl: Many<string>
    uploadDate: DateLike
    contentUrl?: string
    embedUrl?: string
    duration?: string
    expires?: DateLike
    interactionStatistic?: Many<NodeRef>
  }
  export type WebPageInput = Base & {
    "@type"?: WebPageType
    isPartOf?: Link
    breadcrumb?: Link
    datePublished?: DateLike
    dateModified?: DateLike
    inLanguage?: string
    primaryImageOfPage?: Link
    mainEntity?: Link
    about?: Link
    lastReviewed?: DateLike
  }
  export type WebPageType =
    | "WebPage"
    | "AboutPage"
    | "CheckoutPage"
    | "CollectionPage"
    | "ContactPage"
    | "FAQPage"
    | "ItemPage"
    | "MedicalWebPage"
    | "ProfilePage"
    | "QAPage"
    | "RealEstateListing"
    | "SearchResultsPage"
  export type WebSiteInput = Base & {
    publisher?: Link
    inLanguage?: string
    potentialAction?: Link
  }
  export const defineAggregateRating: (input: AggregateRatingInput) => Typed<"AggregateRating", AggregateRatingInput>
  export const defineArticle: (input: ArticleInput) => Typed<"Article", ArticleFields>
  export const defineBlogPosting: (input: BlogPostingInput) => Typed<"BlogPosting", ArticleFields>
  export const defineBook: (input: BookInput) => Typed<"Book", BookInput>
  export const defineBreadcrumbList: (input: BreadcrumbListInput) => Typed<"BreadcrumbList", BreadcrumbListInput>
  export const defineCourse: (input: CourseInput) => Typed<"Course", CourseInput>
  export const defineEvent: (input: EventInput) => Typed<"Event", EventInput>
  export const defineFaqPage: (input: FaqPageInput) => Typed<
    "FAQPage",
    {
      "@id"?: string
      name?: string
      alternateName?: string
      description?: string
      url?: string
      image?: Link
      sameAs?: Many<string>
      identifier?: string
      datePublished?: DateLike
      dateModified?: DateLike
      inLanguage?: string
      mainEntity: FaqPageInput["mainEntity"]
    }
  >
  export const defineHowTo: (input: HowToInput) => Typed<"HowTo", HowToInput>
  export const defineImageObject: (input: ImageObjectInput) => Typed<"ImageObject", ImageObjectInput>
  export const defineJobPosting: (input: JobPostingInput) => Typed<"JobPosting", JobPostingInput>
  export const defineLocalBusiness: (input: LocalBusinessInput) => Typed<"LocalBusiness", LocalBusinessInput>
  export const defineOffer: (input: OfferInput) => Typed<"Offer", OfferInput>
  export const defineOrganization: (input: OrganizationInput) => Typed<"Organization", OrganizationInput>
  export const definePerson: (input: PersonInput) => Typed<"Person", PersonInput>
  export const defineProduct: (input: ProductInput) => Typed<"Product", ProductInput>
  export const defineQuestion: (input: QuestionInput) => Typed<"Question", QuestionInput>
  export const defineRecipe: (input: RecipeInput) => Typed<"Recipe", RecipeInput>
  export const defineReview: (input: ReviewInput) => Typed<"Review", ReviewInput>
  export const defineSoftwareApp: (input: SoftwareAppInput) => Typed<"SoftwareApplication", SoftwareAppInput>
  export const defineVideoObject: (input: VideoObjectInput) => Typed<"VideoObject", VideoObjectInput>
  export const defineWebPage: <Input extends WebPageInput>(
    input?: Input,
  ) => Typed<Input["@type"] extends string ? Input["@type"] : "WebPage", Input>
  export const defineWebSite: (input?: WebSiteInput) => Typed<"WebSite", WebSiteInput>
}

// @hamur/seo/share
declare module "@hamur/seo/share" {
  export interface ShareLinks {
    x: string
    facebook: string
    linkedin: string
    bluesky: string
    email: string
    whatsapp: string
    reddit: string
    telegram: string
    mastodon?: string
  }
  export interface ShareLinksInput {
    url: string
    title: string
    text?: string
    mastodon?: string
  }
  export function shareLinks(input: ShareLinksInput): ShareLinks
}

// @hamur/seo/react
declare module "@hamur/seo/react" {
  export interface BreadcrumbItem {
    label: string
    to: string | undefined
    current: boolean
  }
  export interface BreadcrumbOptions {
    hideRoot?: boolean
    overrides?: (Partial<BreadcrumbItem> | false | undefined)[]
    schemaOrg?: boolean
  }
  export type SchemaNode = {
    "@type": string | string[]
    "@id"?: string
    [key: string]: unknown
  }
  export function useBreadcrumbItems(options?: BreadcrumbOptions): BreadcrumbItem[]
  export function useSchemaOrg(nodes: SchemaNode | SchemaNode[]): void
}

// @hamur/seo/vue
declare module "@hamur/seo/vue" {
  export interface BreadcrumbItem {
    label: string
    to: string | undefined
    current: boolean
  }
  export interface BreadcrumbOptions {
    hideRoot?: boolean
    overrides?: (Partial<BreadcrumbItem> | false | undefined)[]
    schemaOrg?: boolean
  }
  type MaybeRefOrGetterDeep<T> = MaybeRefOrGetter<
    T extends (...args: never[]) => unknown
      ? T
      : T extends readonly (infer U)[]
        ? MaybeRefOrGetterDeep<U>[]
        : T extends object
          ? {
              [K in keyof T]: MaybeRefOrGetterDeep<T[K]>
            }
          : T
  >
  export type SchemaNode = {
    "@type": string | string[]
    "@id"?: string
    [key: string]: unknown
  }
  export function useBreadcrumbItems(options?: BreadcrumbOptions): ComputedRef<BreadcrumbItem[]>
  export function useSchemaOrg(nodes: MaybeRefOrGetterDeep<SchemaNode | SchemaNode[]>): void
}

// @hamur/seo/preact
declare module "@hamur/seo/preact" {
  export interface BreadcrumbItem {
    label: string
    to: string | undefined
    current: boolean
  }
  export interface BreadcrumbOptions {
    hideRoot?: boolean
    overrides?: (Partial<BreadcrumbItem> | false | undefined)[]
    schemaOrg?: boolean
  }
  export type SchemaNode = {
    "@type": string | string[]
    "@id"?: string
    [key: string]: unknown
  }
  export function useBreadcrumbItems(options?: BreadcrumbOptions): BreadcrumbItem[]
  export function useSchemaOrg(nodes: SchemaNode | SchemaNode[]): void
}

// @hamur/seo/svelte
declare module "@hamur/seo/svelte" {
  export interface BreadcrumbItem {
    label: string
    to: string | undefined
    current: boolean
  }
  export interface BreadcrumbOptions {
    hideRoot?: boolean
    overrides?: (Partial<BreadcrumbItem> | false | undefined)[]
    schemaOrg?: boolean
  }
  export type SchemaNode = {
    "@type": string | string[]
    "@id"?: string
    [key: string]: unknown
  }
  export function useBreadcrumbItems(options?: BreadcrumbOptions): BreadcrumbItem[]
  export function useSchemaOrg(nodes: SchemaNode | SchemaNode[] | (() => SchemaNode | SchemaNode[])): void
}

// @hamur/seo/solid
declare module "@hamur/seo/solid" {
  export interface BreadcrumbItem {
    label: string
    to: string | undefined
    current: boolean
  }
  export interface BreadcrumbOptions {
    hideRoot?: boolean
    overrides?: (Partial<BreadcrumbItem> | false | undefined)[]
    schemaOrg?: boolean
  }
  export type SchemaNode = {
    "@type": string | string[]
    "@id"?: string
    [key: string]: unknown
  }
  export function useBreadcrumbItems(options?: BreadcrumbOptions): Accessor<BreadcrumbItem[]>
  export function useSchemaOrg(nodes: SchemaNode | SchemaNode[] | (() => SchemaNode | SchemaNode[])): void
}

// @hamur/seo/html
declare module "@hamur/seo/html" {
  export interface BreadcrumbItem {
    label: string
    to: string | undefined
    current: boolean
  }
  export interface BreadcrumbOptions {
    hideRoot?: boolean
    overrides?: (Partial<BreadcrumbItem> | false | undefined)[]
    schemaOrg?: boolean
  }
  export type SchemaNode = {
    "@type": string | string[]
    "@id"?: string
    [key: string]: unknown
  }
  export function useBreadcrumbItems(options?: BreadcrumbOptions): BreadcrumbItem[]
  export function useSchemaOrg(nodes: SchemaNode | SchemaNode[]): void
}

// @hamur/seo/diagnostics
declare module "@hamur/seo/diagnostics" {
  export const DIAGNOSTICS: {
    readonly HAMUR_E6401: {
      readonly title: "A seo.linkChecker option has an invalid value"
      readonly message: "{subject} must be {expected} (got {shown})"
      readonly cause: "A `seo.linkChecker` option has a value the module does not accept. The message names the option."
      readonly fix: "Fix the option as the message says."
    }
    readonly HAMUR_E6402: {
      readonly title: "A seo.sitemap option has an invalid value"
      readonly message: "{subject} must be {expected} (got {shown})"
      readonly cause: "A `seo.sitemap` option has a value the module does not accept. The message names the option."
      readonly fix: "Fix the option as the message says."
    }
    readonly HAMUR_E6403: {
      readonly title: "A seo.robots option has an invalid value"
      readonly message: "{subject} must be {expected} (got {shown})"
      readonly cause: "A `seo.robots` option has a value the module does not accept. The message names the option."
      readonly fix: "Fix the option as the message says."
    }
    readonly HAMUR_E6404: {
      readonly title: "A seo.llms option has an invalid value"
      readonly message: "{subject} must be {expected} (got {shown})"
      readonly cause: "A `seo.llms` option has a value the module does not accept. The message names the option."
      readonly fix: "Fix the option as the message says."
    }
    readonly HAMUR_E6405: {
      readonly title: "A seo.schemaOrg option has an invalid value"
      readonly message: "seo.schemaOrg{field} must be {shape} (got {shown})"
      readonly cause: "`seo.schemaOrg` is not a boolean or an object, or has an `identity` that is not an object with `@type` `Organization`, `Person` or `LocalBusiness` and a name."
      readonly fix: "Fix the option as the message says."
    }
    readonly HAMUR_E6406: {
      readonly title: "seo.schemaOrg.identity sets @id"
      readonly message: "seo.schemaOrg.identity.@id is set by @hamur/seo; remove it"
      readonly cause: "`seo.schemaOrg.identity` sets `@id`. The module sets it."
      readonly fix: "Remove `@id`."
    }
    readonly HAMUR_E6407: {
      readonly title: "The link checker found errors under failOnError"
      readonly message: "[seo] link checker found {errors} error{plural} (seo.linkChecker.failOnError)"
      readonly cause: "The link checker found errors and `seo.linkChecker.failOnError` is on."
      readonly fix: "Fix the links the checker reports, or turn `failOnError` off."
    }
    readonly HAMUR_E6408: {
      readonly title: "A seo.sitemap source is not the route of a GET handler"
      readonly message: "seo.sitemap.sources[{index}] {source} is not the route of a GET handler"
      readonly cause: "An entry of `seo.sitemap.sources` is not the route of a GET handler."
      readonly fix: "Fix the route, or write a handler for it."
    }
    readonly HAMUR_W6409: {
      readonly title: "robots.txt is not at the origin's root"
      readonly message: 'app.baseURL is "{baseURL}": crawlers read robots.txt only at the origin\'s root, so {baseURL}robots.txt is not read'
      readonly cause: "`app.baseURL` is not `/`. Crawlers read `robots.txt` at the root of the origin only."
      readonly fix: "Serve `robots.txt` at the origin's root, outside the app."
    }
    readonly HAMUR_W6410: {
      readonly title: "The SEO link checker finds problems"
      readonly message: "link checker: {summary}\n{report}"
      readonly cause: "The link checker found problems in the links of the pages, and `failOnError` is off."
      readonly fix: "Fix the links the message lists."
    }
    readonly HAMUR_W6411: {
      readonly title: "site.url is not set for the sitemap"
      readonly message: "site.url is not set; {path} needs HAMUR_SITE_URL at run time"
      readonly cause: "`site.url` is not set, so the sitemap needs `HAMUR_SITE_URL` at run time."
      readonly fix: "Set `site.url`, or `HAMUR_SITE_URL`."
    }
    readonly HAMUR_W6412: {
      readonly title: "/llms.txt renders many pages per refresh"
      readonly message: "/llms.txt renders {pages} pages per refresh; seo.llms.exclude narrows the list"
      readonly cause: "`/llms.txt` renders many pages each time it refreshes."
      readonly fix: "Narrow the list with `seo.llms.exclude`."
    }
    readonly HAMUR_E6413: {
      readonly title: "A seo.schemaOrg key is not an option"
      readonly message: "seo.schemaOrg.{key} is not an option"
      readonly cause: "`seo.schemaOrg` has a key other than `identity`."
      readonly fix: "Remove the key, or use `identity`."
    }
    readonly HAMUR_E6414: {
      readonly title: "useSchemaOrg runs without @hamur/seo"
      readonly message: "useSchemaOrg() needs seo() in use"
      readonly cause: "`useSchemaOrg` is called in an app where `seo()` is not in `use`."
      readonly fix: "Add `seo()` to `use`."
    }
    readonly HAMUR_E6415: {
      readonly title: "useSchemaOrg is called outside an app"
      readonly message: "useSchemaOrg() must be called inside a Hamur app"
      readonly cause: "`useSchemaOrg` is called where no app is running."
      readonly fix: "Call it in a page, a layout or a plugin."
    }
    readonly HAMUR_E6416: {
      readonly title: "A shareLinks url is not absolute"
      readonly message: "shareLinks: url must be absolute (got {shown})"
      readonly cause: "The `url` given to `shareLinks` is not an `http:` or `https:` URL."
      readonly fix: "Pass an absolute URL."
    }
    readonly HAMUR_E6417: {
      readonly title: "A shareLinks mastodon is not a host name"
      readonly message: 'shareLinks: mastodon must be a host name such as "mastodon.social" (got {shown})'
      readonly cause: "The `mastodon` given to `shareLinks` is not a host name."
      readonly fix: "Pass the host of your instance."
    }
    readonly HAMUR_E6418: {
      readonly title: "A sitemap source did not answer an array of entries"
      readonly message: "sitemap source {path} answered a value that is not an array of entries"
      readonly cause: "A route in `seo.sitemap.sources` answered something that is not an array of sitemap entries."
      readonly fix: "Return an array of entries."
    }
    readonly HAMUR_E6419: {
      readonly title: "A seo.linkChecker option has an invalid value (unknown option without a list)"
      readonly message: "{subject} is not an option"
      readonly cause: "A `seo.linkChecker` option has a value the module does not accept. The message names the option."
      readonly fix: "Fix the option as the message says."
    }
    readonly HAMUR_E6420: {
      readonly title: "A seo.linkChecker option has an invalid value (wrong value without the value)"
      readonly message: "{subject} must be {expected}"
      readonly cause: "A `seo.linkChecker` option has a value the module does not accept. The message names the option."
      readonly fix: "Fix the option as the message says."
    }
    readonly HAMUR_E6421: {
      readonly title: "A seo.linkChecker option has an invalid value (seo.linkChecker.rules.… is not a link rule (have: …))"
      readonly message: "seo.linkChecker.rules.{id} is not a link rule (have: {LINK_RULES})"
      readonly cause: "A `seo.linkChecker` option has a value the module does not accept. The message names the option."
      readonly fix: "Fix the option as the message says."
    }
    readonly HAMUR_E6422: {
      readonly title: "A seo.llms option has an invalid value (unknown option without a list)"
      readonly message: "{subject} is not an option"
      readonly cause: "A `seo.llms` option has a value the module does not accept. The message names the option."
      readonly fix: "Fix the option as the message says."
    }
    readonly HAMUR_E6423: {
      readonly title: "A seo.llms option has an invalid value (wrong value without the value)"
      readonly message: "{subject} must be {expected}"
      readonly cause: "A `seo.llms` option has a value the module does not accept. The message names the option."
      readonly fix: "Fix the option as the message says."
    }
    readonly HAMUR_E6424: {
      readonly title: "A seo.llms option has an invalid value (seo.llms and content.llms both serve /llms.txt; set one)"
      readonly message: "seo.llms and content.llms both serve /llms.txt; set one"
      readonly cause: "A `seo.llms` option has a value the module does not accept. The message names the option."
      readonly fix: "Fix the option as the message says."
    }
    readonly HAMUR_E6425: {
      readonly title: "A seo.robots option has an invalid value (unknown option without a list)"
      readonly message: "{subject} is not an option"
      readonly cause: "A `seo.robots` option has a value the module does not accept. The message names the option."
      readonly fix: "Fix the option as the message says."
    }
    readonly HAMUR_E6426: {
      readonly title: "A seo.robots option has an invalid value (… cannot contain a line break)"
      readonly message: "{path} cannot contain a line break"
      readonly cause: "A `seo.robots` option has a value the module does not accept. The message names the option."
      readonly fix: "Fix the option as the message says."
    }
    readonly HAMUR_E6427: {
      readonly title: "A seo.robots option has an invalid value (value breaks a rule)"
      readonly message: "{subject} {value} must be {expected}"
      readonly cause: "A `seo.robots` option has a value the module does not accept. The message names the option."
      readonly fix: "Fix the option as the message says."
    }
    readonly HAMUR_E6428: {
      readonly title: "A seo.sitemap option has an invalid value (value breaks a rule)"
      readonly message: "{subject} {value} must be {expected}"
      readonly cause: "A `seo.sitemap` option has a value the module does not accept. The message names the option."
      readonly fix: "Fix the option as the message says."
    }
    readonly HAMUR_E6429: {
      readonly title: "A seo.sitemap option has an invalid value (unknown option without a list)"
      readonly message: "{subject} is not an option"
      readonly cause: "A `seo.sitemap` option has a value the module does not accept. The message names the option."
      readonly fix: "Fix the option as the message says."
    }
    readonly HAMUR_E6430: {
      readonly title: "A seo.sitemap option has an invalid value (seo.sitemap.sources[…] … is a route of the sitemap itself)"
      readonly message: "seo.sitemap.sources[{index}] {source} is a route of the sitemap itself"
      readonly cause: "A `seo.sitemap` option has a value the module does not accept. The message names the option."
      readonly fix: "Fix the option as the message says."
    }
    readonly HAMUR_E6431: {
      readonly title: "A seo.sitemap option has an invalid value (wrong value without the value)"
      readonly message: "{subject} must be {expected}"
      readonly cause: "A `seo.sitemap` option has a value the module does not accept. The message names the option."
      readonly fix: "Fix the option as the message says."
    }
    readonly HAMUR_E6432: {
      readonly title: "addSitemapSource takes a file path"
      readonly message: "addSitemapSource takes an absolute .ts, .js or .mjs path (got {shown})"
      readonly cause: "`addSitemapSource` was called with something other than the absolute path of a `.ts`, `.js` or `.mjs` file."
      readonly fix: 'Pass the absolute path of the file that default-exports `defineSitemapSource(…)`, for example `createResolver(import.meta.url).resolve("./sitemap.ts")`.'
    }
  }
}
