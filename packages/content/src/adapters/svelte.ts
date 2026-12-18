// First, so that an app's `Prose<Tag>` file that this module reaches can extend a default of it.
export {
  ProseA,
  ProseBlockquote,
  ProseCode,
  ProseEm,
  ProseH1,
  ProseH2,
  ProseH3,
  ProseH4,
  ProseH5,
  ProseH6,
  ProseHr,
  ProseImg,
  ProseLi,
  ProseOl,
  ProseP,
  ProsePre,
  ProseStrong,
  ProseTable,
  ProseUl,
} from "./svelte-prose.ts"
export { default as ContentRenderer } from "./ContentRenderer.svelte"
export { useSearchCollection } from "./svelte-search.ts"
export type {
  SearchHit,
  SearchOptions,
  SearchStatus,
  UseSearchCollectionOptions,
  UseSearchCollectionResult,
} from "./svelte-search.ts"
export { editAttrs } from "./svelte-edit.ts"
export { useContentPage } from "./svelte-page.ts"
export type { ContentPage, UseContentPageResult } from "./svelte-page.ts"
