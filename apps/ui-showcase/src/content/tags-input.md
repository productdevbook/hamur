# TagsInput

## Intro

A text field whose value is a list of tags. `Root` holds the value, an array of strings; `List` renders the tags, one `Tag` per value, each holding a `TagContent` with a `TagText`, an optional `TagRemove` and, with `editable`, a `TagEditInput`; `Input` is where the text is typed, and `Clear` removes every tag at once.

Enter, or one of the `delimiters` (a comma by default), adds the typed text; a paste or a drop with delimiters or line breaks adds every segment in one change, and with `addOnBlur` the text is added when focus leaves the Root. Each segment is trimmed and checked: a duplicate (unless `allowDuplicates`), an entry `validateTag` refuses and one past `max` are not added, keep their text in the Input with `data-rejected`, and are passed to `onTagReject`. `actionsRef.add` runs a text through the same rules, for a suggestion picked from a list.

With a `name`, one hidden input per tag submits the value, and `required` refuses an empty submit and focuses the Input. With `allowMove`, Ctrl+X and Ctrl+V reorder the tags. The Root and its parts carry `data-empty`, `data-filled`, `data-full`, `data-focused` and the Field states; a tag carries `data-highlighted`, `data-disabled`, `data-removable` and `data-editing`.

A field that saves to a server takes `valueChangeAction`: an async function called after `onValueChange` with the new tags and the same details, plus a `signal`. It runs once per change, so a paste of several tags is one run, and never for the Input's text or a refused tag. While its promise is pending, the parts get `data-pending` and the form submits the new tags. When it resolves, the tags are kept; when it rejects or throws, the value is the last confirmed tags again and `onActionError` is called with the reason (without it, the browser's reportError gets it). Your app renders the `Tag`s, so keep the list it renders in `onValueChange` and put the saved one back in `onActionError`. The text that made a failed tag returns to the Input if the Input is empty and its text is not controlled, and focus on a tag that disappears moves as after a removal: to the next tag, the one before it, or the Input. A change made while one is pending waits for it, and a later change replaces the waiting one with every tag shown. `details.cancel()` in `onValueChange` stops the action. A controlled field has its `value` prop again once nothing is pending. In React the action runs inside a Transition (startTransition).

```tsx
const saved = React.useRef(initialTags)
const [tags, setTags] = React.useState(initialTags)

<TagsInput.Root
  defaultValue={initialTags}
  onValueChange={setTags}
  valueChangeAction={async (next, { signal }) => {
    const response = await fetch('/api/tags', { method: 'PUT', body: JSON.stringify({ tags: next }), signal })
    if (!response.ok) throw new Error('Could not save.')
    saved.current = next
  }}
  onActionError={() => {
    setTags(saved.current)
    setError('Could not save. The tags are back to the last saved ones.')
  }}
>
  <TagsInput.List>
    {tags.map((tag) => (
      <TagsInput.Tag key={tag} value={tag}>
        <TagsInput.TagContent>
          <TagsInput.TagText />
          <TagsInput.TagRemove>×</TagsInput.TagRemove>
        </TagsInput.TagContent>
      </TagsInput.Tag>
    ))}
  </TagsInput.List>
  <TagsInput.Input />
</TagsInput.Root>
```

## Pattern

A grid of tags with a text field

## Keyboard

| Keys                          | Does                                                                          | Part         | Test                                                                                                                                 |
| ----------------------------- | ----------------------------------------------------------------------------- | ------------ | ------------------------------------------------------------------------------------------------------------------------------------ |
| `Enter`                       | Adds the typed text and empties the Input; in an empty Input submits the form | Input        | `../behavior-tests/src/tags-input/TagsInput.test.tsx` "Enter adds the text, empties the Input and does not submit the form"          |
| `,`                           | Adds the text before it and keeps the rest in the Input                       | Input        | `../behavior-tests/src/tags-input/TagsInput.test.tsx` "a typed comma adds the text before it and keeps the rest in the Input"        |
| `Backspace`                   | In an empty Input, focuses the last tag and removes nothing                   | Input        | `../behavior-tests/src/tags-input/TagsInput.test.tsx` "Backspace in an empty Input focuses the last tag and removes nothing"         |
| `ArrowLeft`                   | With the caret at the start and no selection, focuses the last tag            | Input        | `../behavior-tests/src/tags-input/TagsInput.test.tsx` "Left with the caret at 0 and no selection focuses the last tag"               |
| `ArrowRight`, `ArrowLeft`     | Moves to the next or previous tag, swapped in right-to-left text              | Tag          | `../behavior-tests/src/tags-input/TagsInput.test.tsx` "Right and Left move through the tags in reading order"                        |
| `ArrowRight`                  | On the last tag, focuses the Input                                            | Tag          | `../behavior-tests/src/tags-input/TagsInput.test.tsx` "Right on the last tag focuses the Input"                                      |
| `Control+Home`, `Control+End` | Moves to the first or last tag                                                | Tag          | `../behavior-tests/src/tags-input/TagsInput.test.tsx` "Ctrl+Home and Ctrl+End go to the first and the last tag"                      |
| `Delete`, `Backspace`         | Removes the focused tag and focuses the next one                              | Tag          | `../behavior-tests/src/tags-input/TagsInput.test.tsx` "$key on a tag removes it, reason keyboard, and focuses the next tag"          |
| `Escape`                      | Focuses the Input                                                             | Tag          | `../behavior-tests/src/tags-input/TagsInput.test.tsx` "Escape on a tag focuses the Input"                                            |
| `Enter`                       | With `editable`, opens the tag's text for editing, selected                   | Tag          | `../behavior-tests/src/tags-input/TagsInput.test.tsx` "Enter opens TagEditInput in place of TagText, focused with its text selected" |
| `Enter`                       | Saves the edited text and focuses the tag                                     | TagEditInput | `../behavior-tests/src/tags-input/TagsInput.test.tsx` "Enter saves the new text, reason keyboard, and focuses the row"               |
| `Escape`                      | Cancels the edit, restores the text and focuses the tag                       | TagEditInput | `../behavior-tests/src/tags-input/TagsInput.test.tsx` "Escape cancels, restores the text and focuses the row"                        |
| `Tab`                         | From a tag, reaches its remove button, then the Input                         | Tag          | `../behavior-tests/src/tags-input/TagsInput.test.tsx` "Tab from a tag reaches its TagRemove, then the Input"                         |
| `Enter`, `Space`              | Removes the tag and focuses the Input                                         | TagRemove    | `../behavior-tests/src/tags-input/TagsInput.test.tsx` "a TagRemove pressed with $key while focused moves focus to the Input"         |
| `Control+X`, `Control+V`      | With `allowMove`, picks up the focused tag and puts it at another             | Tag          | `../behavior-tests/src/tags-input/TagsInput.test.tsx` "Ctrl+X then Ctrl+V on a target reorders the value, reason keyboard"           |

## Accessibility

| Part         | Sets                                                                                                                         | So that                                                                                       |
| ------------ | ---------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| List         | `role="grid"` while there are tags, `role="group"` with `data-empty` while there are none; named by the Field label          | the tags are one composite with a single Tab stop, and the empty list is still named          |
| Tag          | `role="row"`, one tab stop on the first tag; `aria-disabled` on a disabled tag, which arrow keys still reach                 | a reader moves through the tags with the arrow keys and hears which cannot be changed         |
| TagContent   | `role="gridcell"`, the row's only element child                                                                              | each row has exactly one cell, as the grid pattern needs                                      |
| TagText      | the row's name, the value when it has no children                                                                            | a tag is read by its text, not by its remove button                                           |
| TagRemove    | a `button` named "Remove {tag}", reached by Tab from its own tag only; a mousedown on it is prevented                        | the button says what it removes, and a press does not move focus                              |
| TagEditInput | a text field holding the tag's text while it is edited                                                                       | an edit is typed in place and read as a field                                                 |
| Input        | a text field with `autocomplete="off"`, named by the Field label and described by the count ("2 tags"), then the description | the count is heard on entering the field, and a refused entry sets `aria-invalid`             |
| Clear        | a `button` after the Input, rendered only while there is something to clear unless `keepMounted`                             | one press removes every tag and returns focus to the Input                                    |
| Root         | one polite `role="status"` region after the Root                                                                             | an add, a removal, a refusal, an edit and a move are announced ("react added", "vue removed") |

- Labels: the count, the remove button's name and the announcements come from `labels`, so a translated app passes its own.
- Focus: removing a tag focuses the next tag, the previous one after the last, or the Input after the only one; focus that has left the Root is not taken back.
- Target size: the examples draw each remove button 24 by 24 CSS px, the minimum of WCAG 2.5.8, and a disabled tag dashed and unfilled, so it differs by more than its color.
- Screen readers: the roles are those of the WAI-ARIA grid pattern; how VoiceOver, NVDA, JAWS and TalkBack read the rows, the count and the announcements has not been tested by hand.
- Server rendering: the tags, the first tag's tab stop and the empty status region are rendered on the server.
- Pending sets no `aria-busy` and announces nothing, and a pending field stays focusable and operable.
- A rejected action rolls the tags back, which a screen reader is not told about: the status region says nothing of it. Describe the failure in text (WCAG 3.3.1) that assistive technology reads without moving focus (WCAG 4.1.3): render it in the Field's error, or call `announce(text, 'assertive')` from [Live Announcer](live-announcer) in `onActionError`. A visible "Saving…" or "Saved" is yours to announce politely.

## Focus order

1. The List is one Tab stop, on the first tag; the arrow keys move between tags, and Tab from a tag reaches its remove button.
2. Then the Input, where Left at the start or Backspace in an empty field moves back to the last tag.
3. Then Clear, while there is something to clear.

## Or something else

| Component                        | Pick it when                                                  |
| -------------------------------- | ------------------------------------------------------------- |
| [Tag Group](tag-group)           | the tags are shown, removed or selected, and nothing is typed |
| [Combobox](combobox)             | several values are picked from a known list, not typed freely |
| [Autocomplete](autocomplete)     | one text is typed with suggestions, and it stays text         |
| [Checkbox Group](checkbox-group) | the choices are few and all of them fit on the page           |

## Examples

| Example       | How                                                                                                                                                                              |
| ------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `hero`        | Topics in a field with a label and a description: Enter or a comma adds one, each tag has a remove button, and Clear removes them all.                                           |
| `form`        | Skills in a form: `validateTag` refuses anything but lowercase letters, digits and hyphens, `max` stops at four, `onTagReject` says why, and `required` refuses an empty submit. |
| `editable`    | Recipients with `editable`: Enter or a double-click on a tag opens a `TagEditInput`; Enter saves and Escape cancels.                                                             |
| `suggestions` | Frameworks typed into an input that is also an autocomplete's; a picked suggestion is added through `actionsRef`.                                                                |

## Animation

```css
@media (prefers-reduced-motion: no-preference) {
  .TagsInputClear {
    transition: opacity 150ms;
  }
}

.TagsInputClear[data-starting-style],
.TagsInputClear[data-ending-style] {
  opacity: 0;
}
```

Clear fades in with the first tag and out with the last; Base UI keeps it mounted until its transition ends, and with reduced motion it shows and hides at once. A tag added or removed changes the value and needs no animation.
