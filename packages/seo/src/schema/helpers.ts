import type { SchemaNode } from "../schema.ts"

export type DateLike = string | Date
export type NodeRef = SchemaNode | { "@id": string }
type Many<T> = T | T[]
type Link = Many<string | NodeRef>
type Price = number | `${number}`
type Typed<Type extends string, Input> = Omit<Input, "@type"> & { "@type": Type }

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

const withType = <Type extends string>(type: Type, value: unknown): unknown => {
  if (Array.isArray(value)) return value.map((item) => withType(type, item))
  if (typeof value !== "object" || value === null || value instanceof Date || "@type" in value) return value
  return { "@type": type, ...value }
}

const define = <Type extends string, Input extends object>(
  type: Type,
  input: Input,
  nested: Record<string, string> = {},
): Typed<Type, Input> => {
  const node: Record<string, unknown> = { "@type": type, ...input }
  for (const [key, nestedType] of Object.entries(nested)) if (key in node) node[key] = withType(nestedType, node[key])
  return node as Typed<Type, Input>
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

export type WebSiteInput = Base & { publisher?: Link; inLanguage?: string; potentialAction?: Link }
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

export type PostalAddressInput = {
  "@id"?: string
  streetAddress?: string
  addressLocality?: string
  addressRegion?: string
  postalCode?: string
  addressCountry?: string
}
export type ContactPointInput = {
  "@id"?: string
  contactType?: string
  telephone?: string
  email?: string
  areaServed?: Many<string>
  availableLanguage?: Many<string>
}
type Address = string | PostalAddressInput | NodeRef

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
export type LocalBusinessInput = Base & {
  name: string
  address: Address
  telephone?: string
  email?: string
  priceRange?: string
  logo?: string | NodeRef
  geo?: NodeRef | { "@type": "GeoCoordinates"; latitude: number; longitude: number }
  openingHours?: Many<string>
  openingHoursSpecification?: Many<NodeRef>
  servesCuisine?: Many<string>
  areaServed?: Many<string | NodeRef>
  aggregateRating?: AggregateRatingInput | NodeRef
  review?: Many<ReviewInput | NodeRef>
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
export type BlogPostingInput = ArticleFields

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
export type AggregateRatingInput = {
  "@id"?: string
  ratingValue: number | `${number}`
  bestRating?: number | `${number}`
  worstRating?: number | `${number}`
  itemReviewed?: Link
} & ({ ratingCount: number; reviewCount?: number } | { reviewCount: number; ratingCount?: number })
export type RatingInput = {
  "@id"?: string
  ratingValue: number | `${number}`
  bestRating?: number | `${number}`
  worstRating?: number | `${number}`
}
export type ReviewInput = Base & {
  reviewRating: RatingInput | NodeRef
  author: string | NodeRef
  reviewBody?: string
  datePublished?: DateLike
  itemReviewed?: Link
  publisher?: Link
}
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

export type ListItemInput = {
  "@type"?: "ListItem"
  "@id"?: string
  position?: number
  name?: string
  item?: string | NodeRef
}
export type BreadcrumbListInput = { "@id"?: string; itemListElement: (ListItemInput | NodeRef)[] }
export type AnswerInput = { "@id"?: string; text: string; url?: string; author?: Link; datePublished?: DateLike }
export type QuestionInput = {
  "@id"?: string
  name: string
  acceptedAnswer: AnswerInput | NodeRef
  text?: string
  answerCount?: number
  author?: Link
  datePublished?: DateLike
}
export type FaqPageInput = Base & {
  mainEntity: Many<QuestionInput | NodeRef>
  datePublished?: DateLike
  dateModified?: DateLike
  inLanguage?: string
}

export type HowToStepInput = { "@id"?: string; name?: string; text?: string; url?: string; image?: Link }
export type HowToInput = Base & {
  name: string
  step: Many<HowToStepInput | NodeRef | string>
  totalTime?: string
  estimatedCost?: string | NodeRef
  supply?: Many<string | NodeRef>
  tool?: Many<string | NodeRef>
}
export type EventInput = Base & {
  name: string
  startDate: DateLike
  location: string | NodeRef | { "@type"?: "Place" | "VirtualLocation"; name?: string; address?: Address; url?: string }
  endDate?: DateLike
  eventStatus?: string
  eventAttendanceMode?: string
  organizer?: Link
  performer?: Link
  offers?: Many<OfferInput | NodeRef>
  previousStartDate?: DateLike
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
export type CourseInput = Base & {
  name: string
  description: string
  provider?: Link
  courseCode?: string
  hasCourseInstance?: Many<NodeRef>
  inLanguage?: string
  offers?: Many<OfferInput | NodeRef>
}
export type JobPostingInput = Base & {
  title: string
  description: string
  datePosted: DateLike
  hiringOrganization: string | NodeRef
  validThrough?: DateLike
  employmentType?: Many<string>
  jobLocation?: Many<NodeRef | { "@type": "Place"; address: Address }>
  jobLocationType?: string
  baseSalary?: NodeRef
  directApply?: boolean
  applicantLocationRequirements?: Many<NodeRef>
  identifier?: string | NodeRef
}

const nestedTypes = {
  reviewRating: "Rating",
  aggregateRating: "AggregateRating",
  review: "Review",
  offers: "Offer",
  address: "PostalAddress",
  contactPoint: "ContactPoint",
}

export const defineWebSite = (input: WebSiteInput = {}): Typed<"WebSite", WebSiteInput> => define("WebSite", input)
export const defineWebPage = <Input extends WebPageInput>(
  input: Input = {} as Input,
): Typed<Input["@type"] extends string ? Input["@type"] : "WebPage", Input> => define("WebPage", input) as never
export const defineOrganization = (input: OrganizationInput) => define("Organization", input, nestedTypes)
export const definePerson = (input: PersonInput) => define("Person", input, nestedTypes)
export const defineLocalBusiness = (input: LocalBusinessInput) => define("LocalBusiness", input, nestedTypes)
export const defineArticle = (input: ArticleInput) => define("Article", input)
export const defineBlogPosting = (input: BlogPostingInput) => define("BlogPosting", input)
export const defineProduct = (input: ProductInput) => define("Product", input, nestedTypes)
export const defineOffer = (input: OfferInput) => define("Offer", input)
export const defineAggregateRating = (input: AggregateRatingInput) => define("AggregateRating", input)
export const defineReview = (input: ReviewInput) => define("Review", input, nestedTypes)
export const defineQuestion = (input: QuestionInput) => define("Question", input, { acceptedAnswer: "Answer" })
const questions = (value: unknown): unknown => {
  if (Array.isArray(value)) return value.map(questions)
  if (typeof value !== "object" || value === null || "@type" in value || !("acceptedAnswer" in value)) return value
  return defineQuestion(value as QuestionInput)
}
export const defineFaqPage = (input: FaqPageInput) =>
  define(
    "FAQPage",
    { ...input, mainEntity: questions(input.mainEntity) as FaqPageInput["mainEntity"] },
    { mainEntity: "Question" },
  )
export const defineHowTo = (input: HowToInput) => define("HowTo", input, { step: "HowToStep" })
export const defineEvent = (input: EventInput) => define("Event", input, { offers: "Offer", location: "Place" })
export const defineRecipe = (input: RecipeInput) => define("Recipe", input, nestedTypes)
export const defineVideoObject = (input: VideoObjectInput) => define("VideoObject", input)
export const defineImageObject = (input: ImageObjectInput) => define("ImageObject", input)
export const defineSoftwareApp = (input: SoftwareAppInput) => define("SoftwareApplication", input, nestedTypes)
export const defineBook = (input: BookInput) => define("Book", input, nestedTypes)
export const defineCourse = (input: CourseInput) => define("Course", input, { offers: "Offer" })
export const defineJobPosting = (input: JobPostingInput) => define("JobPosting", input)

export const defineBreadcrumbList = (input: BreadcrumbListInput): Typed<"BreadcrumbList", BreadcrumbListInput> => {
  const items = input.itemListElement.map((item, index) => {
    const entry = item as Record<string, unknown>
    return "@type" in entry || !("name" in entry || "item" in entry || "position" in entry)
      ? item
      : { "@type": "ListItem", position: index + 1, ...entry }
  })
  return { "@type": "BreadcrumbList", ...input, itemListElement: items as BreadcrumbListInput["itemListElement"] }
}
