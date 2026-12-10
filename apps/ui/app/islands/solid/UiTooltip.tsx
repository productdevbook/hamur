import { Button } from '@hamur/ui/solid/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@hamur/ui/solid/tooltip'

export default function TooltipDemo() {
  return (
    <Tooltip>
      <TooltipTrigger render={(props) => <Button variant="outline" {...props} />}>
        Hover
      </TooltipTrigger>
      <TooltipContent>
        <p>Add to library</p>
      </TooltipContent>
    </Tooltip>
  )
}
