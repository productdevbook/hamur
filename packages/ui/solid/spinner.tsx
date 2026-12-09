import { omit } from 'solid-js'
import type { ComponentProps } from '@solidjs/web'
import { spinnerClassName } from '../styles/spinner.ts'
import { cn } from '../styles/utils.ts'

// shadcn's `IconPlaceholder` (lucide `Loader2Icon`) as an inline SVG, so the item needs no icon
// library. The SVG is the status itself, so it keeps its role and label and is not aria-hidden.
function Spinner(props: ComponentProps<'svg'>) {
  const rest = omit(props, 'class')
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      data-slot="spinner"
      role="status"
      aria-label="Loading"
      class={cn(spinnerClassName, props.class)}
      {...rest}
    >
      <path d="M21 12a9 9 0 1 1-6.219-8.56" />
    </svg>
  )
}

export { Spinner }
