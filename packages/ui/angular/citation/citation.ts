import { Directive, computed, input } from '@angular/core'
import type { VariantProps } from 'class-variance-authority'
import {
  CitationRoot as CitationRootPrimitive,
  CitationTrigger as CitationTriggerPrimitive,
  CitationNoteRef as CitationNoteRefPrimitive,
  CitationPortal as CitationPortalPrimitive,
  CitationPositioner as CitationPositionerPrimitive,
  CitationPopup as CitationPopupPrimitive,
  CitationArrow as CitationArrowPrimitive,
  CitationViewport as CitationViewportPrimitive,
  CitationClose as CitationClosePrimitive,
  CitationTitle as CitationTitlePrimitive,
  CitationPage as CitationPagePrimitive,
  CitationPrevious as CitationPreviousPrimitive,
  CitationNext as CitationNextPrimitive,
  CitationStatus as CitationStatusPrimitive,
  CitationListLink as CitationListLinkPrimitive,
  CitationList as CitationListPrimitive,
  CitationListItem as CitationListItemPrimitive,
  CitationBackLink as CitationBackLinkPrimitive,
} from '@hamur/ui-angular/citation'
import {
  citationArrowClassName,
  citationBackLinkClassName,
  citationCloseClassName,
  citationListClassName,
  citationListItemClassName,
  citationListLinkClassName,
  citationNextClassName,
  citationNoteRefClassName,
  citationPageClassName,
  citationPopupClassName,
  citationPortalClassName,
  citationPositionerClassName,
  citationPreviousClassName,
  citationStatusClassName,
  citationTitleClassName,
  citationTriggerClassName,
  citationViewportClassName,
} from '../../styles/citation.ts'
import { cn } from '../../styles/utils.ts'
import { buttonVariants } from '../button/button.ts'

type ButtonVariants = VariantProps<typeof buttonVariants>
type ClassValue = Parameters<typeof cn>[number]

@Directive({
  selector: '[uiCitation]',
  hostDirectives: [
    {
      directive: CitationRootPrimitive,
      inputs: [
        'sources',
        'references',
        'labels',
        'open',
        'defaultOpen',
        'actionsRef',
        'triggerId',
        'defaultTriggerId',
      ],
      outputs: ['navigate', 'openChange', 'openChangeComplete'],
    },
  ],
  host: { 'data-slot': 'citation' },
})
class Citation {}

@Directive({
  selector: '[uiCitationTrigger]',
  hostDirectives: [
    {
      directive: CitationTriggerPrimitive,
      inputs: [
        'disabled',
        'nativeButton',
        'openOnHover',
        'delay',
        'closeDelay',
        'occurrence',
        'sources',
        'id',
        'className',
        'styleFn',
      ],
    },
  ],
  host: { 'data-slot': 'citation-trigger', '[class]': 'computedClass()' },
})
class CitationTrigger {
  readonly userClass = input<ClassValue>('', { alias: 'class' })
  readonly variant = input<ButtonVariants['variant']>('secondary')
  readonly size = input<ButtonVariants['size']>('xs')

  protected readonly computedClass = computed(() =>
    cn(
      buttonVariants({ variant: this.variant(), size: this.size() }),
      citationTriggerClassName,
      this.userClass(),
    ),
  )
}

@Directive({
  selector: '[uiCitationNoteRef]',
  hostDirectives: [
    {
      directive: CitationNoteRefPrimitive,
      inputs: ['occurrence', 'source', 'id', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'citation-note-ref', '[class]': 'computedClass()' },
})
class CitationNoteRef {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(citationNoteRefClassName, this.userClass()))
}

@Directive({
  selector: '[uiCitationPortal]',
  hostDirectives: [
    {
      directive: CitationPortalPrimitive,
      inputs: ['keepMounted', 'container', 'attrs', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'citation-portal', '[class]': 'computedClass()' },
})
class CitationPortal {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(citationPortalClassName, this.userClass()))
}

@Directive({
  selector: '[uiCitationPositioner]',
  hostDirectives: [
    {
      directive: CitationPositionerPrimitive,
      inputs: [
        'anchor',
        'positionMethod',
        'side',
        'sideOffset',
        'align',
        'alignOffset',
        'collisionBoundary',
        'collisionPadding',
        'sticky',
        'arrowPadding',
        'disableAnchorTracking',
        'collisionAvoidance',
        'className',
        'styleFn',
      ],
    },
  ],
  host: { 'data-slot': 'citation-positioner', '[class]': 'computedClass()' },
})
class CitationPositioner {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(citationPositionerClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiCitationPopup]',
  hostDirectives: [
    {
      directive: CitationPopupPrimitive,
      inputs: ['initialFocus', 'finalFocus', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'citation-popup', '[class]': 'computedClass()' },
})
class CitationPopup {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(citationPopupClassName, this.userClass()))
}

@Directive({
  selector: '[uiCitationArrow]',
  hostDirectives: [{ directive: CitationArrowPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'citation-arrow', '[class]': 'computedClass()' },
})
class CitationArrow {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(citationArrowClassName, this.userClass()))
}

@Directive({
  selector: '[uiCitationViewport]',
  hostDirectives: [{ directive: CitationViewportPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'citation-viewport', '[class]': 'computedClass()' },
})
class CitationViewport {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(citationViewportClassName, this.userClass()))
}

@Directive({
  selector: '[uiCitationClose]',
  hostDirectives: [
    {
      directive: CitationClosePrimitive,
      inputs: ['disabled', 'nativeButton', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'citation-close', '[class]': 'computedClass()' },
})
class CitationClose {
  readonly userClass = input<ClassValue>('', { alias: 'class' })
  readonly variant = input<ButtonVariants['variant']>('ghost')
  readonly size = input<ButtonVariants['size']>('sm')

  protected readonly computedClass = computed(() =>
    cn(
      buttonVariants({ variant: this.variant(), size: this.size() }),
      citationCloseClassName,
      this.userClass(),
    ),
  )
}

@Directive({
  selector: '[uiCitationTitle]',
  hostDirectives: [{ directive: CitationTitlePrimitive, inputs: ['id', 'className', 'styleFn'] }],
  host: { 'data-slot': 'citation-title', '[class]': 'computedClass()' },
})
class CitationTitle {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(citationTitleClassName, this.userClass()))
}

@Directive({
  selector: '[uiCitationPage]',
  hostDirectives: [
    { directive: CitationPagePrimitive, inputs: ['source', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'citation-page', '[class]': 'computedClass()' },
})
class CitationPage {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(citationPageClassName, this.userClass()))
}

@Directive({
  selector: '[uiCitationPrevious]',
  hostDirectives: [
    { directive: CitationPreviousPrimitive, inputs: ['nativeButton', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'citation-previous', '[class]': 'computedClass()' },
})
class CitationPrevious {
  readonly userClass = input<ClassValue>('', { alias: 'class' })
  readonly variant = input<ButtonVariants['variant']>('outline')
  readonly size = input<ButtonVariants['size']>('sm')

  protected readonly computedClass = computed(() =>
    cn(
      buttonVariants({ variant: this.variant(), size: this.size() }),
      citationPreviousClassName,
      this.userClass(),
    ),
  )
}

@Directive({
  selector: '[uiCitationNext]',
  hostDirectives: [
    { directive: CitationNextPrimitive, inputs: ['nativeButton', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'citation-next', '[class]': 'computedClass()' },
})
class CitationNext {
  readonly userClass = input<ClassValue>('', { alias: 'class' })
  readonly variant = input<ButtonVariants['variant']>('outline')
  readonly size = input<ButtonVariants['size']>('sm')

  protected readonly computedClass = computed(() =>
    cn(
      buttonVariants({ variant: this.variant(), size: this.size() }),
      citationNextClassName,
      this.userClass(),
    ),
  )
}

@Directive({
  selector: '[uiCitationStatus]',
  hostDirectives: [{ directive: CitationStatusPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'citation-status', '[class]': 'computedClass()' },
})
class CitationStatus {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(citationStatusClassName, this.userClass()))
}

@Directive({
  selector: '[uiCitationListLink]',
  hostDirectives: [{ directive: CitationListLinkPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'citation-list-link', '[class]': 'computedClass()' },
})
class CitationListLink {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(citationListLinkClassName, this.userClass()))
}

@Directive({
  selector: '[uiCitationList]',
  hostDirectives: [{ directive: CitationListPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'citation-list', '[class]': 'computedClass()' },
})
class CitationList {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(citationListClassName, this.userClass()))
}

@Directive({
  selector: '[uiCitationListItem]',
  hostDirectives: [
    { directive: CitationListItemPrimitive, inputs: ['source', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'citation-list-item', '[class]': 'computedClass()' },
})
class CitationListItem {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(citationListItemClassName, this.userClass()))
}

@Directive({
  selector: '[uiCitationBackLink]',
  hostDirectives: [
    { directive: CitationBackLinkPrimitive, inputs: ['reference', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'citation-back-link', '[class]': 'computedClass()' },
})
class CitationBackLink {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(citationBackLinkClassName, this.userClass()))
}

export {
  Citation,
  CitationArrow,
  CitationBackLink,
  CitationClose,
  CitationList,
  CitationListItem,
  CitationListLink,
  CitationNext,
  CitationNoteRef,
  CitationPage,
  CitationPopup,
  CitationPortal,
  CitationPositioner,
  CitationPrevious,
  CitationStatus,
  CitationTitle,
  CitationTrigger,
  CitationViewport,
}
