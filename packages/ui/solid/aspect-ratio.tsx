import { omit } from 'solid-js'
import type { ComponentProps } from '@solidjs/web'
import { aspectRatioClassName } from '../styles/aspect-ratio.ts'
import { cn } from '../styles/utils.ts'

function AspectRatio(props: ComponentProps<'div'> & { ratio: number }) {
  const rest = omit(props, 'class', 'ratio')
  return (
    <div
      data-slot="aspect-ratio"
      style={{ '--ratio': props.ratio }}
      class={cn(aspectRatioClassName, props.class)}
      {...rest}
    />
  )
}

export { AspectRatio }
