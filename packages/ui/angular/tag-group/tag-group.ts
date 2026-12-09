import { Component, Directive, computed, input } from '@angular/core'
import {
  TagGroupEmpty as TagGroupEmptyPrimitive,
  TagGroupRoot as TagGroupRootPrimitive,
  TagGroupTag as TagGroupTagPrimitive,
  TagGroupTagContent as TagGroupTagContentPrimitive,
  TagGroupTagRemove as TagGroupTagRemovePrimitive,
  TagGroupTagText as TagGroupTagTextPrimitive,
} from '@hamur/ui-angular/tag-group'
import type { VariantProps } from 'class-variance-authority'
import {
  tagGroupClassName,
  tagGroupEmptyClassName,
  tagGroupTagCheckClassName,
  tagGroupTagClassName,
  tagGroupTagContentClassName,
  tagGroupTagRemoveClassName,
  tagGroupTagTextClassName,
} from '../../styles/tag-group.ts'
import { cn } from '../../styles/utils.ts'
import { buttonVariants } from '../button/button.ts'

type ButtonVariants = VariantProps<typeof buttonVariants>
type ClassValue = Parameters<typeof cn>[number]

// No shadcn item: one name per Base UI part (docs/design/log/tags-input.md, decision 51), over
// `@hamur/ui-angular/tag-group` with every input and output passed through. TagRemove takes
// the `buttonVariants` the button item exports.

/** `<div uiTagGroup aria-label="Filters" selectable multiple>` around the `uiTagGroupTag`s. */
@Directive({
  selector: '[uiTagGroup]',
  hostDirectives: [
    {
      directive: TagGroupRootPrimitive,
      inputs: [
        'value',
        'defaultValue',
        'selectable',
        'multiple',
        'disallowEmptySelection',
        'selectOnPress',
        'isItemEqualToValue',
        'onRemove',
        'allowMove',
        'canMove',
        'loopFocus',
        'disabled',
        'labels',
        'className',
        'styleFn',
      ],
      outputs: ['valueChange', 'itemMove'],
    },
  ],
  host: { 'data-slot': 'tag-group', '[class]': 'computedClass()' },
})
class TagGroup {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(tagGroupClassName, this.userClass()))
}

/** `<div uiTagGroupTag value="open">` around one `uiTagGroupTagContent`. */
@Directive({
  selector: '[uiTagGroupTag]',
  hostDirectives: [
    {
      directive: TagGroupTagPrimitive,
      inputs: [
        'value',
        'label',
        'disabled',
        'removable',
        'selectable',
        'onAction',
        'id',
        'className',
        'styleFn',
      ],
    },
  ],
  host: { 'data-slot': 'tag-group-tag', '[class]': 'computedClass()' },
})
class TagGroupTag {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(tagGroupTagClassName, this.userClass()))
}

/** The chip, with lucide's Check before its content while the tag is selected. */
@Component({
  selector: '[uiTagGroupTagContent]',
  hostDirectives: [{ directive: TagGroupTagContentPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'tag-group-tag-content', '[class]': 'computedClass()' },
  template: `
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      [attr.class]="checkClassName"
    >
      <path d="M20 6 9 17l-5-5" />
    </svg>
    <ng-content />
  `,
})
class TagGroupTagContent {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly checkClassName = tagGroupTagCheckClassName
  protected readonly computedClass = computed(() =>
    cn(tagGroupTagContentClassName, this.userClass()),
  )
}

/** `<span uiTagGroupTagText>`: the tag's value unless it has content. */
@Directive({
  selector: '[uiTagGroupTagText]',
  hostDirectives: [{ directive: TagGroupTagTextPrimitive, inputs: ['id', 'className', 'styleFn'] }],
  host: { 'data-slot': 'tag-group-tag-text', '[class]': 'computedClass()' },
})
class TagGroupTagText {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(tagGroupTagTextClassName, this.userClass()))
}

/**
 * `<button uiTagGroupTagRemove>`: a 24 by 24 ghost icon button with lucide's X unless it has
 * content.
 */
@Component({
  selector: '[uiTagGroupTagRemove]',
  hostDirectives: [
    {
      directive: TagGroupTagRemovePrimitive,
      inputs: ['id', 'nativeButton', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'tag-group-tag-remove', '[class]': 'computedClass()' },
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
class TagGroupTagRemove {
  readonly variant = input<ButtonVariants['variant']>('ghost')
  readonly size = input<ButtonVariants['size']>('icon-xs')
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(
      buttonVariants({ variant: this.variant(), size: this.size() }),
      tagGroupTagRemoveClassName,
      this.userClass(),
    ),
  )
}

/** `<div uiTagGroupEmpty>`, in the document only while the group has no tags. */
@Directive({
  selector: '[uiTagGroupEmpty]',
  hostDirectives: [{ directive: TagGroupEmptyPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'tag-group-empty', '[class]': 'computedClass()' },
})
class TagGroupEmpty {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(tagGroupEmptyClassName, this.userClass()))
}

export {
  TagGroup,
  TagGroupEmpty,
  TagGroupTag,
  TagGroupTagContent,
  TagGroupTagRemove,
  TagGroupTagText,
}
