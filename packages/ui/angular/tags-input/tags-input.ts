import { Component, Directive, computed, input } from '@angular/core'
import {
  TagsInputClear as TagsInputClearPrimitive,
  TagsInputInput as TagsInputInputPrimitive,
  TagsInputList as TagsInputListPrimitive,
  TagsInputRoot as TagsInputRootPrimitive,
  TagsInputTag as TagsInputTagPrimitive,
  TagsInputTagContent as TagsInputTagContentPrimitive,
  TagsInputTagEditInput as TagsInputTagEditInputPrimitive,
  TagsInputTagRemove as TagsInputTagRemovePrimitive,
  TagsInputTagText as TagsInputTagTextPrimitive,
} from '@hamur/ui-angular/tags-input'
import type { VariantProps } from 'class-variance-authority'
import {
  tagsInputClassName,
  tagsInputClearClassName,
  tagsInputInputClassName,
  tagsInputListClassName,
  tagsInputTagClassName,
  tagsInputTagContentClassName,
  tagsInputTagEditInputClassName,
  tagsInputTagRemoveClassName,
  tagsInputTagTextClassName,
} from '../../styles/tags-input.ts'
import { cn } from '../../styles/utils.ts'
import { buttonVariants } from '../button/button.ts'

type ButtonVariants = VariantProps<typeof buttonVariants>
type ClassValue = Parameters<typeof cn>[number]

// No shadcn item: one name per Base UI part (docs/design/log/tags-input.md, decision 51), over
// `@hamur/ui-angular/tags-input` with every input and output passed through. TagRemove and
// Clear take the `buttonVariants` the button item exports.

/**
 * `<div uiTagsInput [value]="topics" (valueChange)="topics = $event.value">` around the list and
 * the input.
 */
@Directive({
  selector: '[uiTagsInput]',
  hostDirectives: [
    {
      directive: TagsInputRootPrimitive,
      inputs: [
        'value',
        'defaultValue',
        'inputValue',
        'defaultInputValue',
        'delimiters',
        'addOnBlur',
        'allowDuplicates',
        'validateTag',
        'max',
        'editable',
        'allowMove',
        'canMove',
        'loopFocus',
        'disabled',
        'readOnly',
        'required',
        'name',
        'form',
        'actionsRef',
        'labels',
        'className',
        'styleFn',
        'valueChangeAction',
        'onActionError',
      ],
      outputs: ['valueChange', 'inputValueChange', 'tagReject'],
    },
  ],
  host: { 'data-slot': 'tags-input', '[class]': 'computedClass()' },
})
class TagsInput {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(tagsInputClassName, this.userClass()))
}

/**
 * `<div uiTagsInputList aria-label="Topics">` around one `uiTagsInputTag` per entry of the value.
 */
@Directive({
  selector: '[uiTagsInputList]',
  hostDirectives: [{ directive: TagsInputListPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'tags-input-list', '[class]': 'computedClass()' },
})
class TagsInputList {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(tagsInputListClassName, this.userClass()))
}

/** `<div uiTagsInputTag [value]="topic">` around one `uiTagsInputTagContent`. */
@Directive({
  selector: '[uiTagsInputTag]',
  hostDirectives: [
    {
      directive: TagsInputTagPrimitive,
      inputs: ['value', 'label', 'disabled', 'removable', 'id', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'tags-input-tag', '[class]': 'computedClass()' },
})
class TagsInputTag {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(tagsInputTagClassName, this.userClass()))
}

/** The chip: the tag's one cell, holding its text and its remove button. */
@Directive({
  selector: '[uiTagsInputTagContent]',
  hostDirectives: [{ directive: TagsInputTagContentPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'tags-input-tag-content', '[class]': 'computedClass()' },
})
class TagsInputTagContent {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(tagsInputTagContentClassName, this.userClass()),
  )
}

/** `<span uiTagsInputTagText>`: the tag's value unless it has content. */
@Directive({
  selector: '[uiTagsInputTagText]',
  hostDirectives: [
    { directive: TagsInputTagTextPrimitive, inputs: ['id', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'tags-input-tag-text', '[class]': 'computedClass()' },
})
class TagsInputTagText {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(tagsInputTagTextClassName, this.userClass()))
}

/**
 * `<button uiTagsInputTagRemove>`: a 24 by 24 ghost icon button with lucide's X unless it has
 * content.
 */
@Component({
  selector: '[uiTagsInputTagRemove]',
  hostDirectives: [
    {
      directive: TagsInputTagRemovePrimitive,
      inputs: ['id', 'nativeButton', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'tags-input-tag-remove', '[class]': 'computedClass()' },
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
class TagsInputTagRemove {
  readonly variant = input<ButtonVariants['variant']>('ghost')
  readonly size = input<ButtonVariants['size']>('icon-xs')
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(
      buttonVariants({ variant: this.variant(), size: this.size() }),
      tagsInputTagRemoveClassName,
      this.userClass(),
    ),
  )
}

/** `<input uiTagsInputTagEditInput>`, in the document only while its tag is edited. */
@Directive({
  selector: '[uiTagsInputTagEditInput]',
  hostDirectives: [{ directive: TagsInputTagEditInputPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'tags-input-tag-edit-input', '[class]': 'computedClass()' },
})
class TagsInputTagEditInput {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(tagsInputTagEditInputClassName, this.userClass()),
  )
}

/** `<input uiTagsInputInput placeholder="Add a topic">` after the list. */
@Directive({
  selector: '[uiTagsInputInput]',
  hostDirectives: [{ directive: TagsInputInputPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'tags-input-input', '[class]': 'computedClass()' },
})
class TagsInputInput {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(tagsInputInputClassName, this.userClass()))
}

/**
 * `<button uiTagsInputClear aria-label="Remove all topics">`: a ghost icon button with lucide's X
 * unless it has content.
 */
@Component({
  selector: '[uiTagsInputClear]',
  hostDirectives: [
    {
      directive: TagsInputClearPrimitive,
      inputs: ['nativeButton', 'keepMounted', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'tags-input-clear', '[class]': 'computedClass()' },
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
class TagsInputClear {
  readonly variant = input<ButtonVariants['variant']>('ghost')
  readonly size = input<ButtonVariants['size']>('icon-xs')
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(
      buttonVariants({ variant: this.variant(), size: this.size() }),
      tagsInputClearClassName,
      this.userClass(),
    ),
  )
}

export {
  TagsInput,
  TagsInputClear,
  TagsInputInput,
  TagsInputList,
  TagsInputTag,
  TagsInputTagContent,
  TagsInputTagEditInput,
  TagsInputTagRemove,
  TagsInputTagText,
}
