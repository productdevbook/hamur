import { Directive, ElementRef, inject, input } from '@angular/core'
import { isContainerHost } from '../internals/content'
import { ATTRS, useHostProps } from '../internals/hostProps'
import type { ClassNameInput, StyleInput } from '../internals/hostProps'
import { useComboboxValue } from './comboboxParts'

export interface ComboboxValueState {
  value: unknown
}

/**
 * The selected value, as text. Upstream renders the text without an element: apply it to an
 * `<ng-container>` for the same DOM, the text then rendered just before the container's comment
 * (`children` replaces the label; template content inside the container is not used). On a `span`,
 * content written inside it in the template, or `children`, replaces the label.
 */
@Directive({ selector: '[hamurComboboxValue]', exportAs: 'hamurComboboxValue' })
export class ComboboxValue {
  /** A function that returns content to format the selected value, or the content itself. */
  readonly children = input<unknown>(undefined)
  /** The placeholder to display when no value is selected. */
  readonly placeholder = input<unknown>(undefined)
  readonly className = input<ClassNameInput<ComboboxValueState>>(undefined)
  readonly styleFn = input<StyleInput<ComboboxValueState>>(undefined)
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  readonly state = useComboboxValue(this, this.host)

  constructor() {
    // On an `<ng-container>` there is no element to write to, as upstream renders none.
    if (!isContainerHost(this.host)) {
      useHostProps({
        owner: this,
        selector: 'hamurComboboxValue',
        element: this.host,
        state: this.state,
        className: this.className,
        style: this.styleFn,
        props: () => [ATTRS],
      })
    }
  }
}
