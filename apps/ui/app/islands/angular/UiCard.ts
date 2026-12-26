import { Component } from '@angular/core'
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@hamur/ui/angular/card/card'
import { Button } from '@hamur/ui/angular/button/button'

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
    <div uiCard class="w-80 max-w-full">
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
export default class Example {}
