import { Directive, computed, input } from '@angular/core'
import {
  AlphabetIndexRoot as AlphabetIndexRootPrimitive,
  AlphabetIndexSection as AlphabetIndexSectionPrimitive,
  AlphabetIndexList as AlphabetIndexListPrimitive,
  AlphabetIndexItem as AlphabetIndexItemPrimitive,
  AlphabetIndexBubble as AlphabetIndexBubblePrimitive,
} from '@hamur/ui-angular/alphabet-index'
import {
  alphabetIndexClassName,
  alphabetIndexSectionClassName,
  alphabetIndexListClassName,
  alphabetIndexItemClassName,
  alphabetIndexBubbleClassName,
} from '../../styles/alphabet-index.ts'
import { cn } from '../../styles/utils.ts'

type ClassValue = Parameters<typeof cn>[number]

@Directive({
  selector: '[uiAlphabetIndex]',
  hostDirectives: [
    {
      directive: AlphabetIndexRootPrimitive,
      inputs: ['value', 'defaultValue', 'actionsRef', 'labels', 'className', 'styleFn'],
      outputs: ['valueChange'],
    },
  ],
  host: { 'data-slot': 'alphabet-index', '[class]': 'computedClass()' },
})
class AlphabetIndex {
  readonly userClass = input<ClassValue>('', { alias: 'class' })
  protected readonly computedClass = computed(() => cn(alphabetIndexClassName, this.userClass()))
}

@Directive({
  selector: '[uiAlphabetIndexSection]',
  hostDirectives: [
    { directive: AlphabetIndexSectionPrimitive, inputs: ['value', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'alphabet-index-section', '[class]': 'computedClass()' },
})
class AlphabetIndexSection {
  readonly userClass = input<ClassValue>('', { alias: 'class' })
  protected readonly computedClass = computed(() =>
    cn(alphabetIndexSectionClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiAlphabetIndexList]',
  hostDirectives: [{ directive: AlphabetIndexListPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'alphabet-index-list', '[class]': 'computedClass()' },
})
class AlphabetIndexList {
  readonly userClass = input<ClassValue>('', { alias: 'class' })
  protected readonly computedClass = computed(() =>
    cn(alphabetIndexListClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiAlphabetIndexItem]',
  hostDirectives: [
    {
      directive: AlphabetIndexItemPrimitive,
      inputs: ['value', 'disabled', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'alphabet-index-item', '[class]': 'computedClass()' },
})
class AlphabetIndexItem {
  readonly userClass = input<ClassValue>('', { alias: 'class' })
  protected readonly computedClass = computed(() =>
    cn(alphabetIndexItemClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiAlphabetIndexBubble]',
  hostDirectives: [{ directive: AlphabetIndexBubblePrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'alphabet-index-bubble', '[class]': 'computedClass()' },
})
class AlphabetIndexBubble {
  readonly userClass = input<ClassValue>('', { alias: 'class' })
  protected readonly computedClass = computed(() =>
    cn(alphabetIndexBubbleClassName, this.userClass()),
  )
}

export {
  AlphabetIndex,
  AlphabetIndexSection,
  AlphabetIndexList,
  AlphabetIndexItem,
  AlphabetIndexBubble,
}
