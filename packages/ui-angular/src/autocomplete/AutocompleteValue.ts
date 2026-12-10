import { Directive, ElementRef, inject, input } from '@angular/core'
import type { Signal } from '@angular/core'
import { useComboboxValue } from '../combobox/base'
import { isContainerHost } from '../internals/content'
import { ATTRS, useHostProps } from '../internals/hostProps'
import type { ClassNameInput, StyleInput } from '../internals/hostProps'

export interface AutocompleteValueState {
  value: string
}

/**
 * The text of the input, as text. Upstream renders the text without an element: apply it to an
 * `<ng-container>` for the same DOM (the text is rendered just before the container's comment), or
 * to a `span`.
 */
@Directive({ selector: '[hamurAutocompleteValue]', exportAs: 'hamurAutocompleteValue' })
export class AutocompleteValue {
  /** A function that returns content to format the value, or the content itself. */
  readonly children = input<unknown>(undefined)
  readonly className = input<ClassNameInput<AutocompleteValueState>>(undefined)
  readonly styleFn = input<StyleInput<AutocompleteValueState>>(undefined)
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  readonly state = useComboboxValue(this, this.host) as Signal<AutocompleteValueState>

  constructor() {
    // On an `<ng-container>` there is no element to write to, as upstream renders none.
    if (!isContainerHost(this.host)) {
      useHostProps({
        owner: this,
        selector: 'hamurAutocompleteValue',
        element: this.host,
        state: this.state,
        className: this.className,
        style: this.styleFn,
        props: () => [ATTRS],
      })
    }
  }
}
