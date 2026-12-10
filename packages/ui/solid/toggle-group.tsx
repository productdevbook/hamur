import { createContext, omit, useContext } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { Toggle as TogglePrimitive } from '@hamur/ui-solid/toggle'
import type { ToggleProps } from '@hamur/ui-solid/toggle'
import { ToggleGroup as ToggleGroupPrimitive } from '@hamur/ui-solid/toggle-group'
import type { ToggleGroupProps } from '@hamur/ui-solid/toggle-group'
import type { VariantProps } from 'class-variance-authority'
import { toggleGroupClassName, toggleGroupItemClassName } from '../styles/toggle-group.ts'
import { cn } from '../styles/utils.ts'
import { toggleVariants } from './toggle.tsx'

type ToggleGroupContextValue = VariantProps<typeof toggleVariants> & {
  spacing?: number
  orientation?: 'horizontal' | 'vertical'
}

// The group's variant, size and spacing reach its items for their classes (as in shadcn); the
// context holds the group's props only (getters), no state.
const ToggleGroupContext = createContext<ToggleGroupContextValue>({
  size: 'default',
  variant: 'default',
  spacing: 2,
  orientation: 'horizontal',
})

function ToggleGroup(
  props: Omit<ToggleGroupProps, 'children'> & { children?: JSX.Element } & VariantProps<
      typeof toggleVariants
    > & {
      spacing?: number
      orientation?: 'horizontal' | 'vertical'
    },
) {
  const rest = omit(props, 'class', 'variant', 'size', 'spacing', 'orientation', 'children')
  const spacing = () => props.spacing ?? 2
  const orientation = () => props.orientation ?? 'horizontal'
  return (
    <ToggleGroupPrimitive
      data-slot="toggle-group"
      data-variant={props.variant}
      data-size={props.size}
      data-spacing={spacing()}
      orientation={orientation()}
      style={{ '--gap': spacing() }}
      class={cn(toggleGroupClassName, props.class)}
      {...rest}
    >
      <ToggleGroupContext
        value={{
          get variant() {
            return props.variant
          },
          get size() {
            return props.size
          },
          get spacing() {
            return spacing()
          },
          get orientation() {
            return orientation()
          },
        }}
      >
        {props.children}
      </ToggleGroupContext>
    </ToggleGroupPrimitive>
  )
}

function ToggleGroupItem(props: ToggleProps & VariantProps<typeof toggleVariants>) {
  const context = useContext(ToggleGroupContext)
  const rest = omit(props, 'class', 'variant', 'size')
  const variant = () => context.variant || (props.variant ?? 'default')
  const size = () => context.size || (props.size ?? 'default')
  return (
    <TogglePrimitive
      data-slot="toggle-group-item"
      data-variant={variant()}
      data-size={size()}
      data-spacing={context.spacing}
      class={cn(
        toggleGroupItemClassName,
        toggleVariants({ variant: variant(), size: size() }),
        props.class,
      )}
      {...rest}
    />
  )
}

export { ToggleGroup, ToggleGroupItem }
