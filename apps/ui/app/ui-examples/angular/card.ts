import { Component } from '@angular/core'
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card/card'
import { Button } from '@/components/ui/button/button'

@Component({
  selector: 'ui-card-demo',
  imports: [
    Button,
    Card,
    CardContent,
    CardDescription,
    CardFooter,
    CardHeader,
    CardTitle,
  ],
  template: `
    <div uiCard class="w-80">
      <div uiCardHeader>
        <div uiCardTitle>Weekly report</div>
        <div uiCardDescription>Sent every Monday at 9:00.</div>
      </div>
      <div uiCardContent>
        <p class="text-sm">12 issues closed, 3 opened.</p>
      </div>
      <div uiCardFooter>
        <button uiButton variant="outline" size="sm">Open report</button>
      </div>
    </div>
  `,
})
export class Example {}
