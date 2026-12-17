import { Component, Directive, computed, input } from '@angular/core'
import type { VariantProps } from 'class-variance-authority'
import {
  EmojiPickerRoot as EmojiPickerRootPrimitive,
  EmojiPickerSearch as EmojiPickerSearchPrimitive,
  EmojiPickerSearchClear as EmojiPickerSearchClearPrimitive,
  EmojiPickerCategories as EmojiPickerCategoriesPrimitive,
  EmojiPickerCategory as EmojiPickerCategoryPrimitive,
  EmojiPickerViewport as EmojiPickerViewportPrimitive,
  EmojiPickerLoading as EmojiPickerLoadingPrimitive,
  EmojiPickerError as EmojiPickerErrorPrimitive,
  EmojiPickerEmpty as EmojiPickerEmptyPrimitive,
  EmojiPickerList as EmojiPickerListPrimitive,
  EmojiPickerGroup as EmojiPickerGroupPrimitive,
  EmojiPickerGroupLabel as EmojiPickerGroupLabelPrimitive,
  EmojiPickerRow as EmojiPickerRowPrimitive,
  EmojiPickerItem as EmojiPickerItemPrimitive,
  EmojiPickerActiveEmoji as EmojiPickerActiveEmojiPrimitive,
  EmojiPickerSkinTone as EmojiPickerSkinTonePrimitive,
  EmojiPickerSkinToneItem as EmojiPickerSkinToneItemPrimitive,
} from '@hamur/ui-angular/emoji-picker'
import {
  emojiPickerActiveEmojiClassName,
  emojiPickerCategoriesClassName,
  emojiPickerCategoryClassName,
  emojiPickerClassName,
  emojiPickerEmptyClassName,
  emojiPickerErrorClassName,
  emojiPickerGroupLabelClassName,
  emojiPickerItemClassName,
  emojiPickerListClassName,
  emojiPickerLoadingClassName,
  emojiPickerRowClassName,
  emojiPickerSearchClassName,
  emojiPickerSearchClearClassName,
  emojiPickerSkinToneClassName,
  emojiPickerSkinToneItemClassName,
  emojiPickerViewportClassName,
} from '../../styles/emoji-picker.ts'
import { cn } from '../../styles/utils.ts'
import { buttonVariants } from '../button/button.ts'

type ButtonVariants = VariantProps<typeof buttonVariants>
type ClassValue = Parameters<typeof cn>[number]

// No shadcn item: one name per Base UI part, over `@hamur/ui-angular/emoji-picker` with every input and output passed through. The grid's content is the headless `<ng-template hamurEmojiPickerListContent let-list>` inside `uiEmojiPickerList`, and each `uiEmojiPickerItem` holds the emoji it is given.

/** `<div uiEmojiPicker [data]="data" (emojiSelect)="...">`. */
@Directive({
  selector: '[uiEmojiPicker]',
  hostDirectives: [
    {
      directive: EmojiPickerRootPrimitive,
      inputs: [
        'data',
        'columns',
        'skinTone',
        'defaultSkinTone',
        'search',
        'defaultSearch',
        'selectable',
        'value',
        'defaultValue',
        'name',
        'form',
        'required',
        'disabled',
        'readOnly',
        'recent',
        'groups',
        'emojiVersion',
        'keepSearchFocus',
        'virtualized',
        'labels',
        'filter',
        'inputRef',
        'className',
        'styleFn',
      ],
      outputs: ['skinToneChange', 'searchChange', 'emojiSelect', 'valueChange'],
    },
  ],
  host: { 'data-slot': 'emoji-picker', '[class]': 'computedClass()' },
})
class EmojiPicker {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(emojiPickerClassName, this.userClass()))
}

/** `<input uiEmojiPickerSearch>`. */
@Directive({
  selector: '[uiEmojiPickerSearch]',
  hostDirectives: [{ directive: EmojiPickerSearchPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'emoji-picker-search', '[class]': 'computedClass()' },
})
class EmojiPickerSearch {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(emojiPickerSearchClassName, this.userClass()),
  )
}

/** `<button uiEmojiPickerSearchClear>`: a ghost icon button with lucide's X unless it has content. */
@Component({
  selector: '[uiEmojiPickerSearchClear]',
  hostDirectives: [
    { directive: EmojiPickerSearchClearPrimitive, inputs: ['className', 'styleFn'] },
  ],
  host: { 'data-slot': 'emoji-picker-search-clear', '[class]': 'computedClass()' },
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
class EmojiPickerSearchClear {
  readonly variant = input<ButtonVariants['variant']>('ghost')
  readonly size = input<ButtonVariants['size']>('icon-xs')
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(
      buttonVariants({ variant: this.variant(), size: this.size() }),
      emojiPickerSearchClearClassName,
      this.userClass(),
    ),
  )
}

@Directive({
  selector: '[uiEmojiPickerCategories]',
  hostDirectives: [{ directive: EmojiPickerCategoriesPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'emoji-picker-categories', '[class]': 'computedClass()' },
})
class EmojiPickerCategories {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(emojiPickerCategoriesClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiEmojiPickerCategory]',
  hostDirectives: [
    { directive: EmojiPickerCategoryPrimitive, inputs: ['value', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'emoji-picker-category', '[class]': 'computedClass()' },
})
class EmojiPickerCategory {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(emojiPickerCategoryClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiEmojiPickerViewport]',
  hostDirectives: [{ directive: EmojiPickerViewportPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'emoji-picker-viewport', '[class]': 'computedClass()' },
})
class EmojiPickerViewport {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(emojiPickerViewportClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiEmojiPickerLoading]',
  hostDirectives: [{ directive: EmojiPickerLoadingPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'emoji-picker-loading', '[class]': 'computedClass()' },
})
class EmojiPickerLoading {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(emojiPickerLoadingClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiEmojiPickerError]',
  hostDirectives: [{ directive: EmojiPickerErrorPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'emoji-picker-error', '[class]': 'computedClass()' },
})
class EmojiPickerError {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(emojiPickerErrorClassName, this.userClass()))
}

@Directive({
  selector: '[uiEmojiPickerEmpty]',
  hostDirectives: [{ directive: EmojiPickerEmptyPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'emoji-picker-empty', '[class]': 'computedClass()' },
})
class EmojiPickerEmpty {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(emojiPickerEmptyClassName, this.userClass()))
}

@Directive({
  selector: '[uiEmojiPickerList]',
  hostDirectives: [{ directive: EmojiPickerListPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'emoji-picker-list', '[class]': 'computedClass()' },
})
class EmojiPickerList {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(emojiPickerListClassName, this.userClass()))
}

@Directive({
  selector: '[uiEmojiPickerGroup]',
  hostDirectives: [
    { directive: EmojiPickerGroupPrimitive, inputs: ['group', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'emoji-picker-group', '[class]': 'computedClass()' },
})
class EmojiPickerGroup {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(this.userClass()))
}

@Directive({
  selector: '[uiEmojiPickerGroupLabel]',
  hostDirectives: [
    { directive: EmojiPickerGroupLabelPrimitive, inputs: ['group', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'emoji-picker-group-label', '[class]': 'computedClass()' },
})
class EmojiPickerGroupLabel {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(emojiPickerGroupLabelClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiEmojiPickerRow]',
  hostDirectives: [{ directive: EmojiPickerRowPrimitive, inputs: ['row', 'className', 'styleFn'] }],
  host: { 'data-slot': 'emoji-picker-row', '[class]': 'computedClass()' },
})
class EmojiPickerRow {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(emojiPickerRowClassName, this.userClass()))
}

@Directive({
  selector: '[uiEmojiPickerItem]',
  hostDirectives: [
    { directive: EmojiPickerItemPrimitive, inputs: ['cell', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'emoji-picker-item', '[class]': 'computedClass()' },
})
class EmojiPickerItem {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(emojiPickerItemClassName, this.userClass()))
}

@Directive({
  selector: '[uiEmojiPickerActiveEmoji]',
  hostDirectives: [
    { directive: EmojiPickerActiveEmojiPrimitive, inputs: ['className', 'styleFn'] },
  ],
  host: { 'data-slot': 'emoji-picker-active-emoji', '[class]': 'computedClass()' },
})
class EmojiPickerActiveEmoji {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(emojiPickerActiveEmojiClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiEmojiPickerSkinTone]',
  hostDirectives: [{ directive: EmojiPickerSkinTonePrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'emoji-picker-skin-tone', '[class]': 'computedClass()' },
})
class EmojiPickerSkinTone {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(emojiPickerSkinToneClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiEmojiPickerSkinToneItem]',
  hostDirectives: [
    { directive: EmojiPickerSkinToneItemPrimitive, inputs: ['value', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'emoji-picker-skin-tone-item', '[class]': 'computedClass()' },
})
class EmojiPickerSkinToneItem {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(emojiPickerSkinToneItemClassName, this.userClass()),
  )
}

export {
  EmojiPicker,
  EmojiPickerActiveEmoji,
  EmojiPickerCategories,
  EmojiPickerCategory,
  EmojiPickerEmpty,
  EmojiPickerError,
  EmojiPickerGroup,
  EmojiPickerGroupLabel,
  EmojiPickerItem,
  EmojiPickerList,
  EmojiPickerLoading,
  EmojiPickerRow,
  EmojiPickerSearch,
  EmojiPickerSearchClear,
  EmojiPickerSkinTone,
  EmojiPickerSkinToneItem,
  EmojiPickerViewport,
}
