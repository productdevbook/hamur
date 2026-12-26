import { Component, Directive, computed, input } from '@angular/core'
import {
  BreadcrumbCollection as BreadcrumbCollectionPrimitive,
  BreadcrumbEllipsis as BreadcrumbEllipsisPrimitive,
  BreadcrumbItem as BreadcrumbItemPrimitive,
  BreadcrumbLink as BreadcrumbLinkPrimitive,
  BreadcrumbList as BreadcrumbListPrimitive,
  BreadcrumbPage as BreadcrumbPagePrimitive,
  BreadcrumbRoot as BreadcrumbRootPrimitive,
  BreadcrumbSeparator as BreadcrumbSeparatorPrimitive,
} from '@hamur/ui-angular/breadcrumb'
import {
  breadcrumbEllipsisClassName,
  breadcrumbEllipsisLabelClassName,
  breadcrumbItemClassName,
  breadcrumbLinkClassName,
  breadcrumbListClassName,
  breadcrumbPageClassName,
  breadcrumbSeparatorClassName,
  breadcrumbSeparatorIconClassName,
} from '../../styles/breadcrumb.ts'
import { cn } from '../../styles/utils.ts'

type ClassValue = Parameters<typeof cn>[number]

/** `<nav uiBreadcrumb>`. */
@Directive({
  selector: '[uiBreadcrumb]',
  hostDirectives: [
    { directive: BreadcrumbRootPrimitive, inputs: ['labels', 'className', 'styleFn'] },
  ],
  host: { 'aria-label': 'breadcrumb', 'data-slot': 'breadcrumb', '[class]': 'computedClass()' },
})
class Breadcrumb {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(this.userClass()))
}

/** `<ol uiBreadcrumbList>`. */
@Directive({
  selector: '[uiBreadcrumbList]',
  hostDirectives: [{ directive: BreadcrumbListPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'breadcrumb-list', '[class]': 'computedClass()' },
})
class BreadcrumbList {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(breadcrumbListClassName, this.userClass()))
}

/** `<li uiBreadcrumbItem>`. */
@Directive({
  selector: '[uiBreadcrumbItem]',
  hostDirectives: [{ directive: BreadcrumbItemPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'breadcrumb-item', '[class]': 'computedClass()' },
})
class BreadcrumbItem {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(breadcrumbItemClassName, this.userClass()))
}

/**
 * `<a uiBreadcrumbLink href="/" [active]="true">`; React's `render={<button />}` is the element the
 * template writes: `<button uiBreadcrumbLink>`.
 */
@Directive({
  selector: '[uiBreadcrumbLink]',
  hostDirectives: [
    { directive: BreadcrumbLinkPrimitive, inputs: ['active', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'breadcrumb-link', '[class]': 'computedClass()' },
})
class BreadcrumbLink {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(breadcrumbLinkClassName, this.userClass()))
}

/** `<span uiBreadcrumbPage>`. */
@Directive({
  selector: '[uiBreadcrumbPage]',
  hostDirectives: [{ directive: BreadcrumbPagePrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'breadcrumb-page', '[class]': 'computedClass()' },
})
class BreadcrumbPage {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(breadcrumbPageClassName, this.userClass()))
}

/**
 * `<li uiBreadcrumbSeparator>`: shadcn's `IconPlaceholder` (lucide `ChevronRightIcon`) as an
 * inline SVG, so the item needs no icon library, unless the element has content of its own.
 */
@Component({
  selector: '[uiBreadcrumbSeparator]',
  hostDirectives: [{ directive: BreadcrumbSeparatorPrimitive, inputs: ['className', 'styleFn'] }],
  host: {
    'data-slot': 'breadcrumb-separator',
    role: 'presentation',
    '[class]': 'computedClass()',
  },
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
        [attr.class]="iconClassName"
      >
        <path d="m9 18 6-6-6-6" />
      </svg>
    </ng-content>
  `,
})
class BreadcrumbSeparator {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly iconClassName = breadcrumbSeparatorIconClassName
  protected readonly computedClass = computed(() =>
    cn(breadcrumbSeparatorClassName, this.userClass()),
  )
}

/** `<span uiBreadcrumbEllipsis>`: lucide `MoreHorizontalIcon` and a visually hidden "More". */
@Component({
  selector: '[uiBreadcrumbEllipsis]',
  hostDirectives: [{ directive: BreadcrumbEllipsisPrimitive, inputs: ['className', 'styleFn'] }],
  host: {
    'data-slot': 'breadcrumb-ellipsis',
    role: 'presentation',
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
    <span [attr.class]="labelClassName">More</span>
  `,
})
class BreadcrumbEllipsis {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly labelClassName = breadcrumbEllipsisLabelClassName
  protected readonly computedClass = computed(() =>
    cn(breadcrumbEllipsisClassName, this.userClass()),
  )
}

@Directive({ selector: 'ng-template[uiBreadcrumbCollection]' })
class BreadcrumbCollection<T> extends BreadcrumbCollectionPrimitive<T> {}

export {
  BreadcrumbCollection,
  Breadcrumb,
  BreadcrumbList,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbPage,
  BreadcrumbSeparator,
  BreadcrumbEllipsis,
}
