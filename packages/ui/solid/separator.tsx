import { omit } from 'solid-js'
import { Separator as SeparatorPrimitive } from '@hamur/ui-solid/separator'
import { separatorClassName } from '../styles/separator.ts'
import { cn } from '../styles/utils.ts'

function Separator(props: SeparatorPrimitive.Props) {
  const rest = omit(props, 'class', 'orientation')
  return (
    <SeparatorPrimitive
      data-slot="separator"
      orientation={props.orientation ?? 'horizontal'}
      class={cn(separatorClassName, props.class)}
      {...rest}
    />
  )
}

export { Separator }
