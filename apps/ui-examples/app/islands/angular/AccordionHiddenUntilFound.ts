import { Component } from '@angular/core'
import { Accordion } from '@hamur/ui-angular/accordion'

@Component({
  selector: 'accordion-hidden-until-found-example',
  imports: [Accordion],
  template: `
    <div hamurAccordionRoot class="accordion" [hiddenUntilFound]="true">
      @for (item of items; track item.question) {
        <div hamurAccordionItem class="accordion-item">
          <h3 hamurAccordionHeader class="accordion-header">
            <button hamurAccordionTrigger class="accordion-trigger">{{ item.question }}</button>
          </h3>
          <div hamurAccordionPanel class="accordion-panel">
            <div class="accordion-content">{{ item.answer }}</div>
          </div>
        </div>
      }
    </div>
  `,
})
export default class Example {
  items = [
    {
      question: 'How long does shipping take?',
      answer:
        'Standard shipping takes 3–5 business days. Express delivery arrives in 1–2 business days.',
    },
    {
      question: 'What is your return policy?',
      answer:
        'You can return any item within 30 days of delivery. Opened items may be subject to a 10% restocking fee.',
    },
    {
      question: 'Do you ship internationally?',
      answer:
        'Yes, we ship to over 40 countries. International orders typically arrive within 7–14 business days.',
    },
    {
      question: 'How can I track my order?',
      answer:
        'Once your order ships, you’ll receive a tracking link by email. Tracking updates can take up to 24 hours to appear.',
    },
  ]
}
