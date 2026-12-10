import { Component } from '@angular/core'
import { Accordion } from '@hamur/ui-angular/accordion'

@Component({
  selector: 'accordion-example',
  imports: [Accordion],
  template: `
    <div hamurAccordionRoot class="accordion" [defaultValue]="['what']">
      @for (item of questions; track item.value) {
        <div hamurAccordionItem class="accordion-item" [value]="item.value">
          <h3 hamurAccordionHeader class="accordion-header">
            <button hamurAccordionTrigger class="accordion-trigger">{{ item.question }}</button>
          </h3>
          <div hamurAccordionPanel class="accordion-panel">
            <p class="accordion-content">{{ item.answer }}</p>
          </div>
        </div>
      }
    </div>
  `,
})
export default class Example {
  questions = [
    {
      value: 'what',
      question: 'What is Base UI?',
      answer: 'A library of unstyled components for design systems and web apps.',
    },
    {
      value: 'start',
      question: 'How do I get started?',
      answer: 'Install the package for your framework and import the parts you need.',
    },
    {
      value: 'use',
      question: 'Can I use it for my project?',
      answer: 'Of course. It is free and open source.',
    },
  ]
}
