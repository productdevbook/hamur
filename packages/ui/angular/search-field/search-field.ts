import { Component, Directive, computed, input } from '@angular/core'
import {
  SearchFieldClear as SearchFieldClearPrimitive,
  SearchFieldIcon as SearchFieldIconPrimitive,
  SearchFieldInput as SearchFieldInputPrimitive,
  SearchFieldRoot as SearchFieldRootPrimitive,
} from '@hamur/ui-angular/search-field'
import type { VariantProps } from 'class-variance-authority'
import {
  searchFieldClassName,
  searchFieldClearClassName,
  searchFieldIconClassName,
  searchFieldIconSvgClassName,
  searchFieldInputClassName,
} from '../../styles/search-field.ts'
import { cn } from '../../styles/utils.ts'
import { buttonVariants } from '../button/button.ts'

type ButtonVariants = VariantProps<typeof buttonVariants>
type ClassValue = Parameters<typeof cn>[number]

// No shadcn item: one name per Base UI part (docs/design/log/search-field.md, decision 41), over
// `@hamur/ui-angular/search-field`. `onSearch` is a function input there, not an output.

/** `<div uiSearchField [onSearch]="search">` around the parts. */
@Directive({
  selector: '[uiSearchField]',
  hostDirectives: [
    {
      directive: SearchFieldRootPrimitive,
      inputs: [
        'value',
        'defaultValue',
        'onSearch',
        'disabled',
        'readOnly',
        'loading',
        'labels',
        'className',
        'styleFn',
      ],
      outputs: ['valueChange'],
    },
  ],
  host: { 'data-slot': 'search-field', '[class]': 'computedClass()' },
})
class SearchField {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(searchFieldClassName, this.userClass()))
}

/** `<input uiSearchFieldInput>`, whose value is the Root's. */
@Directive({
  selector: '[uiSearchFieldInput]',
  hostDirectives: [
    {
      directive: SearchFieldInputPrimitive,
      inputs: ['type', 'id', 'name', 'autoFocus', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'search-field-input', '[class]': 'computedClass()' },
})
class SearchFieldInput {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(searchFieldInputClassName, this.userClass()))
}

/** `<span uiSearchFieldIcon>`, lucide's Search unless it has content. */
@Component({
  selector: '[uiSearchFieldIcon]',
  hostDirectives: [{ directive: SearchFieldIconPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'search-field-icon', '[class]': 'computedClass()' },
  template: `
    <ng-content>
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
        [attr.class]="svgClassName"
      >
        <circle cx="11" cy="11" r="8" />
        <path d="m21 21-4.3-4.3" />
      </svg>
    </ng-content>
  `,
})
class SearchFieldIcon {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly svgClassName = searchFieldIconSvgClassName
  protected readonly computedClass = computed(() => cn(searchFieldIconClassName, this.userClass()))
}

/** `<button uiSearchFieldClear>`: a ghost icon button with lucide's X unless it has content. */
@Component({
  selector: '[uiSearchFieldClear]',
  hostDirectives: [
    {
      directive: SearchFieldClearPrimitive,
      inputs: ['nativeButton', 'keepMounted', 'disabled', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'search-field-clear', '[class]': 'computedClass()' },
  template: `
    <ng-content>
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        <path d="M18 6 6 18" />
        <path d="m6 6 12 12" />
      </svg>
    </ng-content>
  `,
})
class SearchFieldClear {
  readonly variant = input<ButtonVariants['variant']>('ghost')
  readonly size = input<ButtonVariants['size']>('icon-xs')
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(
      buttonVariants({ variant: this.variant(), size: this.size() }),
      searchFieldClearClassName,
      this.userClass(),
    ),
  )
}

export { SearchField, SearchFieldClear, SearchFieldIcon, SearchFieldInput }
