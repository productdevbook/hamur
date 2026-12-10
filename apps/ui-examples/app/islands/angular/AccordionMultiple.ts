import { Component } from '@angular/core'
import { Accordion } from '@hamur/ui-angular/accordion'

@Component({
  selector: 'accordion-multiple-example',
  imports: [Accordion],
  template: `
    <div hamurAccordionRoot class="accordion" [multiple]="true">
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
      question: 'What is Base UI?',
      answer:
        'Base UI is a library of high-quality unstyled React components for design systems and web apps.',
    },
    {
      question: 'How do I get started?',
      answer:
        'Head to the “Quick start” guide in the docs. If you’ve used unstyled libraries before, you’ll feel at home.',
    },
    {
      question: 'Can I use it for my project?',
      answer: 'Of course! Base UI is free and open source.',
    },
  ]
}
