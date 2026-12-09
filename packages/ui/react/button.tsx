import { Button as ButtonPrimitive } from '@hamur/ui-react/button'
import type { VariantProps } from 'class-variance-authority'
import { buttonVariants } from '../styles/button.ts'
import { cn } from '../styles/utils.ts'

function Button({
  className,
  variant = 'default',
  size = 'default',
  ...props
}: ButtonPrimitive.Props & VariantProps<typeof buttonVariants>) {
  return (
    <ButtonPrimitive
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Button, buttonVariants }
