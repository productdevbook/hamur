import { Directive, computed, input } from '@angular/core'
import {
  SearchHighlightRoot as SearchHighlightRootPrimitive,
  SearchHighlightSearch as SearchHighlightSearchPrimitive,
  SearchHighlightContent as SearchHighlightContentPrimitive,
  SearchHighlightCount as SearchHighlightCountPrimitive,
  SearchHighlightPrevious as SearchHighlightPreviousPrimitive,
  SearchHighlightNext as SearchHighlightNextPrimitive,
} from '@hamur/ui-angular/search-highlight'
import {
  searchHighlightClassName,
  searchHighlightSearchClassName,
  searchHighlightContentClassName,
  searchHighlightCountClassName,
  searchHighlightPreviousClassName,
  searchHighlightNextClassName,
} from '../../styles/search-highlight.ts'
import { cn } from '../../styles/utils.ts'
import type { VariantProps } from 'class-variance-authority'
import { buttonVariants } from '../button/button.ts'

type ClassValue = Parameters<typeof cn>[number]

type ButtonVariants = VariantProps<typeof buttonVariants>

@Directive({
  selector: '[uiSearchHighlight]',
  hostDirectives: [
    {
      directive: SearchHighlightRootPrimitive,
      inputs: [
        'query',
        'defaultQuery',
        'index',
        'defaultIndex',
        'caseSensitive',
        'accentSensitive',
        'wholeWord',
        'locale',
        'minLength',
        'maxMatches',
        'loop',
        'scrollInsetBlock',
        'source',
        'highlightName',
        'labels',
        'actionsRef',
        'className',
        'styleFn',
      ],
      outputs: ['queryChange', 'indexChange', 'countChange', 'reveal'],
    },
  ],
  host: { 'data-slot': 'search-highlight', '[class]': 'computedClass()' },
})
class SearchHighlight {
  readonly userClass = input<ClassValue>('', { alias: 'class' })
  protected readonly computedClass = computed(() => cn(searchHighlightClassName, this.userClass()))
}

@Directive({
  selector: '[uiSearchHighlightSearch]',
  hostDirectives: [
    {
      directive: SearchHighlightSearchPrimitive,
      inputs: ['disabled', 'readOnly', 'loading', 'labels', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'search-highlight-search', '[class]': 'computedClass()' },
})
class SearchHighlightSearch {
  readonly userClass = input<ClassValue>('', { alias: 'class' })
  protected readonly computedClass = computed(() =>
    cn(searchHighlightSearchClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiSearchHighlightContent]',
  hostDirectives: [
    { directive: SearchHighlightContentPrimitive, inputs: ['className', 'styleFn'] },
  ],
  host: { 'data-slot': 'search-highlight-content', '[class]': 'computedClass()' },
})
class SearchHighlightContent {
  readonly userClass = input<ClassValue>('', { alias: 'class' })
  protected readonly computedClass = computed(() =>
    cn(searchHighlightContentClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiSearchHighlightCount]',
  hostDirectives: [
    { directive: SearchHighlightCountPrimitive, inputs: ['children', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'search-highlight-count', '[class]': 'computedClass()' },
})
class SearchHighlightCount {
  readonly userClass = input<ClassValue>('', { alias: 'class' })
  protected readonly computedClass = computed(() =>
    cn(searchHighlightCountClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiSearchHighlightPrevious]',
  hostDirectives: [
    {
      directive: SearchHighlightPreviousPrimitive,
      inputs: ['nativeButton', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'search-highlight-previous', '[class]': 'computedClass()' },
})
class SearchHighlightPrevious {
  readonly variant = input<ButtonVariants['variant']>('outline')
  readonly size = input<ButtonVariants['size']>('icon-sm')
  readonly userClass = input<ClassValue>('', { alias: 'class' })
  protected readonly computedClass = computed(() =>
    cn(
      buttonVariants({ variant: this.variant(), size: this.size() }),
      searchHighlightPreviousClassName,
      this.userClass(),
    ),
  )
}

@Directive({
  selector: '[uiSearchHighlightNext]',
  hostDirectives: [
    { directive: SearchHighlightNextPrimitive, inputs: ['nativeButton', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'search-highlight-next', '[class]': 'computedClass()' },
})
class SearchHighlightNext {
  readonly variant = input<ButtonVariants['variant']>('outline')
  readonly size = input<ButtonVariants['size']>('icon-sm')
  readonly userClass = input<ClassValue>('', { alias: 'class' })
  protected readonly computedClass = computed(() =>
    cn(
      buttonVariants({ variant: this.variant(), size: this.size() }),
      searchHighlightNextClassName,
      this.userClass(),
    ),
  )
}

export {
  SearchHighlight,
  SearchHighlightContent,
  SearchHighlightCount,
  SearchHighlightNext,
  SearchHighlightPrevious,
  SearchHighlightSearch,
}
