import { Button } from '@hamur/ui/react/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@hamur/ui/react/tooltip'

export default function TooltipDemo() {
  return (
    <Tooltip>
      <TooltipTrigger render={<Button variant="outline" />}>Hover</TooltipTrigger>
      <TooltipContent>
        <p>Add to library</p>
      </TooltipContent>
    </Tooltip>
  )
}
