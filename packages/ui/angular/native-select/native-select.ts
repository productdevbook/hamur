import { Component, Directive, booleanAttribute, computed, input } from '@angular/core'
import {
  nativeSelectClassName,
  nativeSelectIconClassName,
  nativeSelectOptGroupClassName,
  nativeSelectOptionClassName,
  nativeSelectWrapperClassName,
} from '../../styles/native-select.ts'
import { cn } from '../../styles/utils.ts'

type ClassValue = Parameters<typeof cn>[number]

/**
 * `<div uiNativeSelect size="sm" name="status" value="done">` with `uiNativeSelectOption`s: the
 * host is the wrapper (`data-slot="native-select-wrapper"`, where `class` goes, as in React), and
 * the template renders the `<select>` around the content and lucide's chevron. A directive cannot
 * wrap its host, so the select's attributes are inputs (`id`, `name`, `value`, `disabled`,
 * `required`); other attributes stay on the wrapper. Bind `[id]`: a static `id` would stay on the
 * wrapper too. The select's `change` event bubbles to the host.
 */
@Component({
  selector: '[uiNativeSelect]',
  host: {
    'data-slot': 'native-select-wrapper',
    '[attr.data-size]': 'size()',
    '[class]': 'computedClass()',
  },
  template: `
    <select
      #select
      data-slot="native-select"
      [attr.data-size]="size()"
      [attr.id]="id()"
      [attr.name]="name()"
      [disabled]="disabled()"
      [required]="required()"
      [value]="value() ?? select.value"
      [class]="selectClassName"
    >
      <ng-content />
    </select>
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      data-slot="native-select-icon"
      [class]="iconClassName"
    >
      <path d="m6 9 6 6 6-6" />
    </svg>
  `,
})
class NativeSelect {
  readonly size = input<'sm' | 'default'>('default')
  readonly id = input<string | undefined>(undefined)
  readonly name = input<string | undefined>(undefined)
  /** The selected option's value; the browser's first option when not given. */
  readonly value = input<string | undefined>(undefined)
  readonly disabled = input(false, { transform: booleanAttribute })
  readonly required = input(false, { transform: booleanAttribute })
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly selectClassName = nativeSelectClassName
  protected readonly iconClassName = nativeSelectIconClassName
  protected readonly computedClass = computed(() =>
    cn(nativeSelectWrapperClassName, this.userClass()),
  )
}

/** `<option uiNativeSelectOption value="todo">`. */
@Directive({
  selector: '[uiNativeSelectOption]',
  host: { 'data-slot': 'native-select-option', '[class]': 'computedClass()' },
})
class NativeSelectOption {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(nativeSelectOptionClassName, this.userClass()),
  )
}

/** `<optgroup uiNativeSelectOptGroup label="Fruits">`. */
@Directive({
  selector: '[uiNativeSelectOptGroup]',
  host: { 'data-slot': 'native-select-optgroup', '[class]': 'computedClass()' },
})
class NativeSelectOptGroup {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(nativeSelectOptGroupClassName, this.userClass()),
  )
}

export { NativeSelect, NativeSelectOptGroup, NativeSelectOption }
