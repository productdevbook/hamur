import { Component } from '@angular/core'
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@hamur/ui/angular/accordion/accordion'

@Component({
  selector: 'ui-accordion-demo',
  imports: [Accordion, AccordionContent, AccordionItem, AccordionTrigger],
  template: `
    <div uiAccordion class="w-md max-w-full" [defaultValue]="['item-1']">
      <div uiAccordionItem value="item-1">
        <h3 uiAccordionTrigger>Product Information</h3>
        <div uiAccordionContent class="flex flex-col gap-4 text-balance">
          <p>
            Our flagship product combines cutting-edge technology with sleek design. Built with
            premium materials, it offers unparalleled performance and reliability.
          </p>
          <p>
            Key features include advanced processing capabilities, and an intuitive user interface
            designed for both beginners and experts.
          </p>
        </div>
      </div>
      <div uiAccordionItem value="item-2">
        <h3 uiAccordionTrigger>Shipping Details</h3>
        <div uiAccordionContent class="flex flex-col gap-4 text-balance">
          <p>
            We offer worldwide shipping through trusted courier partners. Standard delivery takes
            3-5 business days, while express shipping ensures delivery within 1-2 business days.
          </p>
          <p>
            All orders are carefully packaged and fully insured. Track your shipment in real-time
            through our dedicated tracking portal.
          </p>
        </div>
      </div>
      <div uiAccordionItem value="item-3">
        <h3 uiAccordionTrigger>Return Policy</h3>
        <div uiAccordionContent class="flex flex-col gap-4 text-balance">
          <p>
            We stand behind our products with a comprehensive 30-day return policy. If you're not
            completely satisfied, simply return the item in its original condition.
          </p>
          <p>
            Our hassle-free return process includes free return shipping and full refunds processed
            within 48 hours of receiving the returned item.
          </p>
        </div>
      </div>
    </div>
  `,
})
export default class Example {}
