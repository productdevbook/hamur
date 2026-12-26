# Accordion

A stack of headings that each show or hide a section below them.

## Usage

`Accordion` holds an `AccordionItem` per section, each with an `AccordionTrigger` and an `AccordionContent`. Give each item a `value`; the root's `defaultValue` or `value` is the list of open items, and `multiple` lets more than one stay open. The content's height animates as it opens and closes. The keyboard and the heading and region roles come from the headless [Accordion](/docs/accordion).

Pass `headerRender` to `AccordionTrigger` to match the heading level to the page. In Angular, put `uiAccordionTrigger` on the heading itself.

## Examples

| Example | Shows                               |
| ------- | ----------------------------------- |
| Default | Three sections, the first one open. |
