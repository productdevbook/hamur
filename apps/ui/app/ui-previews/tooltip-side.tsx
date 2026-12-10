import { Button } from '@hamur/ui/react/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@hamur/ui/react/tooltip'

const sides = ['left', 'top', 'bottom', 'right'] as const

export default function TooltipSide() {
  return (
    <div className="flex flex-wrap gap-2">
      {sides.map((side) => (
        <Tooltip key={side}>
          <TooltipTrigger render={<Button variant="outline" className="w-fit capitalize" />}>
            {side}
          </TooltipTrigger>
          <TooltipContent side={side}>
            <p>Add to library</p>
          </TooltipContent>
        </Tooltip>
      ))}
    </div>
  )
}
