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
} from "./angular-prose.ts"
import { assertInInjectionContext } from "@angular/core"
import { injectApp } from "@hamur/adapter-angular"
import { previewDraft } from "hamur/adapter"
import { editAttributes, type EditTarget } from "./edit.ts"

export { ContentRenderer } from "./angular-renderer.ts"
export { injectContentPage } from "./angular-page.ts"
export type { ContentPage } from "./angular-page.ts"
export { injectSearchCollection } from "./angular-search.ts"
export type {
  InjectSearchCollectionResult,
  SearchHit,
  SearchOptions,
  SearchStatus,
  UseSearchCollectionOptions,
} from "./angular-search.ts"

/** `{ "data-hamur-edit": "<collection>/<id>#<field>" }` under draft mode and `{}` otherwise, for a binding such as `[attr.data-hamur-edit]="edit['data-hamur-edit']"` on the element that renders an entry's `field`; needs an injection context. */
export function editAttrs(entry: EditTarget, field: string): Record<string, string> {
  assertInInjectionContext(editAttrs)
  return previewDraft(injectApp()) ? editAttributes(entry, field) : {}
}
