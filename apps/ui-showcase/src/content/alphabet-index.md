# Alphabet Index

## Intro

The strip of letters beside a long list sorted into lettered sections. It marks the section being read, jumps to a section by press, key or a finger sliding over the letters, shows the letter under the pointer in a bubble, and is one tab stop.

You may not need it. A short list that nobody scrubs is a `nav` of fragment links to headings with an `id`, which the browser follows with no script. Headings that stay at the top while their section is read are `position: sticky` in CSS, with or without this component. Use Alphabet Index when the list is long enough to slide through, when the current letter has to be marked, or when the rows are windowed and most sections are not in the page.

The letters and their order are the Items you render: no alphabet and no locale table ships, and a value such as `#` or a row of kana is just a value. Put each group in a Section whose `value` is the Item's, and pass `disabled` to an Item with nothing under it. Development warns about an enabled Item with no Section.

The letter of a name is your data. Group on the server, or from a sort key you store. Deriving it from the text with `Intl.Collator` works for many Latin alphabets and Hangul, and is wrong for names that need a reading, such as kanji or hanzi, and for a script other than the one of your letters, which needs a bucket of its own:

```ts
const collator = new Intl.Collator(locale, { sensitivity: 'base' })
const letterOf = (name: string) => letters.findLast((letter) => collator.compare(letter, name) <= 0)
```

The Root's `value` is the active section. It follows the scroll of the nearest scroll container of the Sections, or of the page, and a controlled `value` only marks: `actionsRef.current.scrollToSection(value)` is what scrolls. A jump is instant, moves no outer scroller, and lands under the container's `scroll-padding-top` and the Section's `scroll-margin-top`. The pressed letter stays active until the next scroll, so a short last section can be marked.

For windowed rows, put a [Virtualizer](virtualizer) with grouped `items` inside the Root, whose `getGroupKey` returns the letter, and leave the Sections out.



## Pattern

The WAI-ARIA `toolbar` of buttons, vertical, with a roving tab stop

## Keyboard

| Keys                   | Does                                                             | Part | Test |
| ---------------------- | ---------------------------------------------------------------- | ---- | ---- |
| `Tab`, `Shift+Tab`     | Reaches and leaves the strip in one stop                         | List | `../../ui/src/alphabet-index/AlphabetIndex.test.tsx` "is left with one Tab" |
| `ArrowUp`, `ArrowDown` | Moves to the previous or next letter with names, without a jump  | Item | `../../ui/src/alphabet-index/AlphabetIndex.test.tsx` "moves over the enabled letters without wrapping or scrolling" |
| `Home`, `End`          | Moves to the first or last letter with names                     | Item | `../../ui/src/alphabet-index/AlphabetIndex.test.tsx` "moves over the enabled letters without wrapping or scrolling" |
| A typed letter         | Moves to that letter                                             | Item | `../../ui/src/alphabet-index/AlphabetIndex.test.tsx` "moves to a typed letter of another script" |
| `Enter`, `Space`       | Jumps to the section and moves focus to it                       | Item | `../../ui/src/alphabet-index/AlphabetIndex.test.tsx` "jumps with $name and moves focus to the Section" |
| `Escape`               | Ends a slide over the letters and goes back to where it started  | List | `../../ui/src/alphabet-index/AlphabetIndex.test.tsx` "goes back to where it started on $name" |

## Accessibility

| Part    | Sets                                                                                                        | So that                                              |
| ------- | ----------------------------------------------------------------------------------------------------------- | ---------------------------------------------------- |
| List    | `role="toolbar"`, `aria-orientation="vertical"`, an `aria-label` from `labels` unless you name it            | the strip is one named control                       |
| Item    | a `button`, `aria-current="true"` on the active one, `aria-disabled="true"` while empty                       | the reader hears where they are and what is empty    |
| Section | a temporary `tabindex="-1"` while a keyboard jump has put focus on it                                        | the next Tab goes into the section                   |
| Bubble  | `aria-hidden="true"`                                                                                         | the letter is not read a second time                 |

- Render real headings in the Sections, and set `lang` on the Root when the letters are not in the page's language (WCAG 3.1.2).
- A letter that reads badly alone, such as `#`, takes an `aria-label` on its Item.
- Target size (WCAG 2.5.8): 26 letters of 24px need 624px. The examples use smaller ones; give each letter 24px where the screen allows it, or offer a search field as well.
- Where the strip does not fit, hide it with a height media query; the list stays scrollable.
- Scrubbing is never the only way: every letter is a button that a tap, a key or a screen reader activates.
- There is no live region. Scrolling announces nothing.
- Screen readers: how VoiceOver, NVDA, JAWS and TalkBack read the strip, the empty letters and the focus move has not been tested by hand.

## Focus order

1. Nothing takes focus on mount.
2. The List is one tab stop: the letter last focused, else the active one.
3. A jump by key or by assistive technology moves focus to the Section, or to the Virtualizer's group. A pointer moves no focus.

## Or something else

| Component                   | Pick it when                                                  |
| --------------------------- | ------------------------------------------------------------- |
| [Virtualizer](virtualizer)  | a long list needs windowing and no index                      |
| [Toolbar](toolbar)          | the buttons run commands                                      |
| [Sticky](sticky)            | a heading has to show that it is stuck                        |

## Examples

| Example       | How                                                                                                                   |
| ------------- | --------------------------------------------------------------------------------------------------------------------- |
| `hero`        | Contacts in lettered sections with sticky headings, empty letters unavailable and a bubble beside the strip.           |
| `sticky`      | A sticky bar above sticky headings: `scroll-padding-top` on the scroller makes a jump land under the bar.              |
| `virtualized` | 1,040 contacts in a grouped Virtualizer, with no Sections.                                                              |
| `greek`       | A Greek alphabet, with `lang` and the name of the strip in Greek.                                                       |

## Animation

The component animates nothing and jumps at once. The Bubble is present while a pointer is down on the List: it carries `data-starting-style` as it enters and `data-ending-style` as it leaves, and `--alphabet-index-item-center`, the px from the top of the List to the middle of the letter. The List needs `touch-action: none`, so a finger on it does not pan the page, and `user-select: none`.

```css
.List {
  touch-action: none;
  user-select: none;
  -webkit-user-select: none;
}
.Bubble {
  position: absolute;
  top: var(--alphabet-index-item-center);
  transform: translateY(-50%);
}
@media (prefers-reduced-motion: no-preference) {
  .Bubble {
    transition: opacity 0.12s;
  }
}
.Bubble[data-starting-style],
.Bubble[data-ending-style] {
  opacity: 0;
}
```
