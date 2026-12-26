import { Component, Directive, booleanAttribute, computed, input } from '@angular/core'
import { Button as ButtonPrimitive } from '@hamur/ui-angular/button'
import type { VariantProps } from 'class-variance-authority'
import {
  paginationClassName,
  paginationContentClassName,
  paginationEllipsisClassName,
  paginationEllipsisLabelClassName,
  paginationIconClassName,
  paginationLabelClassName,
  paginationNextClassName,
  paginationPreviousClassName,
} from '../../styles/pagination.ts'
import { cn } from '../../styles/utils.ts'
import { buttonVariants } from '../button/button.ts'

type ButtonSize = VariantProps<typeof buttonVariants>['size']
type ClassValue = Parameters<typeof cn>[number]

/** `<nav uiPagination>`. */
@Directive({
  selector: '[uiPagination]',
  host: {
    role: 'navigation',
    'aria-label': 'pagination',
    'data-slot': 'pagination',
    '[class]': 'computedClass()',
  },
})
class Pagination {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(paginationClassName, this.userClass()))
}

/** `<ul uiPaginationContent>`. */
@Directive({
  selector: '[uiPaginationContent]',
  host: { 'data-slot': 'pagination-content', '[class]': 'computedClass()' },
})
class PaginationContent {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(paginationContentClassName, this.userClass()),
  )
}

/** `<li uiPaginationItem>`. */
@Directive({ selector: '[uiPaginationItem]', host: { 'data-slot': 'pagination-item' } })
class PaginationItem {}

/**
 * `<a uiPaginationLink href="#2" [isActive]="true">`: a Base UI button on an `<a>`
 * (`nativeButton` is false), styled as Button's ghost variant, or outline while active.
 * `PaginationPrevious` and `PaginationNext` extend it.
 */
@Directive({
  selector: '[uiPaginationLink]',
  host: {
    'data-slot': 'pagination-link',
    '[attr.aria-current]': "isActive() ? 'page' : null",
    '[attr.data-active]': 'isActive() ?? null',
    '[class]': 'computedClass()',
  },
})
class PaginationLink extends ButtonPrimitive {
  override readonly nativeButton = input(false, { transform: booleanAttribute })
  readonly isActive = input<boolean | undefined, unknown>(undefined, {
    transform: (value: unknown) => (value === undefined ? undefined : booleanAttribute(value)),
  })
  readonly size = input<ButtonSize>('icon')
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  /** The classes of a part that extends this one, between the button's and `class`. */
  protected readonly partClass: ClassValue = undefined
  protected readonly computedClass = computed(() =>
    cn(
      buttonVariants({ variant: this.isActive() ? 'outline' : 'ghost', size: this.size() }),
      this.partClass,
      this.userClass(),
    ),
  )
}

/** `<a uiPaginationPrevious href="#">`: a default-size link with a chevron and its `text`. */
@Component({
  selector: '[uiPaginationPrevious]',
  host: { 'aria-label': 'Go to previous page' },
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
      data-icon="inline-start"
      [attr.class]="iconClassName"
    >
      <path d="m15 18-6-6 6-6" />
    </svg>
    <span [attr.class]="labelClassName">{{ text() }}</span>
  `,
})
class PaginationPrevious extends PaginationLink {
  override readonly size = input<ButtonSize>('default')
  readonly text = input('Previous')

  protected override readonly partClass = paginationPreviousClassName
  protected readonly iconClassName = paginationIconClassName
  protected readonly labelClassName = paginationLabelClassName
}

/** `<a uiPaginationNext href="#">`: a default-size link with its `text` and a chevron. */
@Component({
  selector: '[uiPaginationNext]',
  host: { 'aria-label': 'Go to next page' },
  template: `
    <span [attr.class]="labelClassName">{{ text() }}</span>
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      data-icon="inline-end"
      [attr.class]="iconClassName"
    >
      <path d="m9 18 6-6-6-6" />
    </svg>
  `,
})
class PaginationNext extends PaginationLink {
  override readonly size = input<ButtonSize>('default')
  readonly text = input('Next')

  protected override readonly partClass = paginationNextClassName
  protected readonly iconClassName = paginationIconClassName
  protected readonly labelClassName = paginationLabelClassName
}

/** `<span uiPaginationEllipsis>`: lucide `MoreHorizontalIcon` and a visually hidden "More pages". */
@Component({
  selector: '[uiPaginationEllipsis]',
  host: {
    'aria-hidden': 'true',
    'data-slot': 'pagination-ellipsis',
    '[class]': 'computedClass()',
  },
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
    >
      <circle cx="12" cy="12" r="1" />
      <circle cx="19" cy="12" r="1" />
      <circle cx="5" cy="12" r="1" />
    </svg>
    <span [attr.class]="labelClassName">More pages</span>
  `,
})
class PaginationEllipsis {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly labelClassName = paginationEllipsisLabelClassName
  protected readonly computedClass = computed(() =>
    cn(paginationEllipsisClassName, this.userClass()),
  )
}

export {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
}

export { Pagination as PaginationController } from '@hamur/ui-angular/pagination'
