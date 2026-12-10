import { Component, computed, input } from '@angular/core'
import { spinnerClassName } from '../../styles/spinner.ts'
import { cn } from '../../styles/utils.ts'

type ClassValue = Parameters<typeof cn>[number]

/**
 * `<svg uiSpinner>`: shadcn's `IconPlaceholder` (lucide `Loader2Icon`) drawn into the `svg` the
 * template writes, so the item needs no icon library. The SVG is the status itself, so it keeps
 * its role and label and is not aria-hidden; `aria-label="Saving"` on the element replaces the
 * label.
 */
@Component({
  selector: 'svg[uiSpinner]',
  host: {
    xmlns: 'http://www.w3.org/2000/svg',
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    'stroke-width': '2',
    'stroke-linecap': 'round',
    'stroke-linejoin': 'round',
    'data-slot': 'spinner',
    role: 'status',
    'aria-label': 'Loading',
    '[class]': 'computedClass()',
  },
  template: `<svg:path d="M21 12a9 9 0 1 1-6.219-8.56" />`,
})
class Spinner {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(spinnerClassName, this.userClass()))
}

export { Spinner }
