import { Directive, booleanAttribute, input } from '@angular/core'
import type { OptionsOf, PrimitiveOptions, SlotStateOf } from '@hamur/ui-core/primitive/index'
import { searchFieldPrimitive } from '@hamur/ui-dom/search-field'
import type { ClassNameInput, StyleInput } from '../internals/hostProps'
import { provideScopedLabelable } from '../internals/labelable'
import { injectPart, providePrimitive } from '../internals/primitive'
import { injectSearchHighlightSearch } from './searchHighlightParts'

type Options = OptionsOf<PrimitiveOptions<typeof searchFieldPrimitive>>

export type SearchHighlightSearchState = SlotStateOf<typeof searchFieldPrimitive, 'root'>

/**
 * A Search Field whose value is the query: put its input, icon and clear inside. Enter goes to the
 * next match and Shift+Enter to the previous one.
 */
@Directive({
  selector: '[hamurSearchHighlightSearch]',
  exportAs: 'hamurSearchHighlightSearch',
  providers: [providePrimitive(searchFieldPrimitive), provideScopedLabelable],
  host: {
    '[attr.data-slot]': "part.attr('data-slot')",
    '[attr.data-filled]': "part.attr('data-filled')",
    '[attr.data-disabled]': "part.attr('data-disabled')",
    '[attr.data-loading]': "part.attr('data-loading')",
    '[attr.data-readonly]': "part.attr('data-readonly')",
  },
})
export class SearchHighlightSearch {
  /** Whether the input and the clear button should ignore user interaction. */
  readonly disabled = input<boolean, unknown>(false, { transform: booleanAttribute })
  /** Whether the user should be unable to change the value. */
  readonly readOnly = input<boolean, unknown>(false, { transform: booleanAttribute })
  /** Whether the application is loading results. */
  readonly loading = input<boolean, unknown>(false, { transform: booleanAttribute })
  /** The texts of the search field. */
  readonly labels = input<NonNullable<Options['labels']> | undefined>(undefined)
  readonly className = input<ClassNameInput<SearchHighlightSearchState>>(undefined)
  readonly styleFn = input<StyleInput<SearchHighlightSearchState>>(undefined)
  protected readonly part = injectPart(
    searchFieldPrimitive,
    'root',
    this,
    injectSearchHighlightSearch(),
  )
  readonly state = this.part.state
}
