# Repeater

## Intro

The part of a form where the user adds, removes and moves rows of the same fields: invoice lines, contacts, phone numbers. `Root` holds the value, one item for each row in the order shown, and `List` renders one `Item` for each from a function child, which also gets the row: its `key`, its `index` and `name(field)`. The fields of a row are ordinary Fields; Repeater keeps no field values of its own, so what is typed stays in its field while the row moves.

The platform is enough for a form with a fixed number of rows: a `fieldset` with a `legend` for each. A page that may reload on every change can also add and remove rows with submit buttons and no script. Use Repeater when rows are added, removed or moved in the page and what was typed, the errors and the focus must stay with their row.

`Add` appends what `createItem` returns, which needs a key of its own: the item itself when it is a string or a number, else its `id`, or what `getItemKey` returns. `Remove` takes its row away, and while `Undo` is there the last removed row can be brought back with what was typed in it, until the next add, move, submit or reset. `Handle` and `MoveButton` move rows as in [SortableList](sortable-list). `min` and `max` stop Remove and Add in the page only, so validate the count on the server too.

With `name="lines"`, `row.name('price')` is `lines.0.price`, and `row.name()` is `lines.0` for a row of one control; without a `name` it is `0.price`. A nested Repeater takes `name={row.name('taxes')}`. Inside a [Form](form), the `errors` of a row follow it when rows move or are removed; a removed row's error is dropped, and Undo does not bring it back. The errors `submitAction` returns go to the rows that were sent, wherever they are by then.

```tsx
<Repeater.Root name="lines" defaultValue={[{ id: 'a' }]} createItem={createLine} min={1} max={20}>
  <Repeater.List>
    {(line, row) => (
      <Repeater.Item key={row.key} value={line}>
        <Fieldset.Root>
          <Fieldset.Legend>Line {row.index + 1}</Fieldset.Legend>
          <Field.Root name={row.name('price')}>
            <Field.Label>Price</Field.Label>
            <Field.Control />
          </Field.Root>
        </Fieldset.Root>
        <Repeater.Handle />
        <Repeater.Remove>Remove</Repeater.Remove>
      </Repeater.Item>
    )}
  </Repeater.List>
  <Repeater.Add>Add line</Repeater.Add>
  <Repeater.Undo>Undo remove</Repeater.Undo>
</Repeater.Root>
```



## Pattern

A list of field groups with buttons to add, remove and move them; the Authoring Practices have no pattern for it

## Keyboard

| Keys                           | Does                                                                              | Part       | Test                                                                                           |
| ------------------------------ | --------------------------------------------------------------------------------- | ---------- | ---------------------------------------------------------------------------------------------- |
| `Enter`, `Space`               | Adds a row and moves focus to its first field                                     | Add        | `../../ui/src/repeater/Repeater.test.tsx` "appends a new item, reports it and focuses its first field" |
| `Enter`, `Space`               | Removes the row and moves focus to the first field of the next or previous one    | Remove     | `../../ui/src/repeater/Repeater.test.tsx` "focuses the first field of $name" |
| `Enter`, `Space`               | Brings the removed row back and moves focus to its first field                    | Undo       | `../../ui/src/repeater/Repeater.test.tsx` "brings the row back with what was typed, focused and announced" |
| `Enter`, `Space`               | Moves the row at once; focus stays on the button                                  | MoveButton | `../../ui/src/repeater/Repeater.test.tsx` "moves a row with a MoveButton, keeps its value and renames the fields" |
| `Alt+ArrowUp`, `Alt+ArrowDown` | Moves the row one place; the other keys of a picked up row are SortableList's     | Handle     | `../../ui/src/repeater/Repeater.test.tsx` "moves a row with Alt and an arrow on the Handle and keeps focus there" |

`Enter` in a field submits the form as it always does; it does not add a row. No key removes a row from inside its fields.

## Accessibility

| Part                       | Sets                                                                                                  | So that                                                                |
| -------------------------- | ----------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| Root                       | a `role="status"` region, polite and atomic                                                           | a removal, an undo and a move are said once                            |
| List                       | a `ul` with `role="list"`                                                                              | the number of rows and each row's place are said                       |
| Item                       | an `li` with `role="listitem"`; a removed one is `hidden` and `inert`, its fields disabled and unnamed | a removed row is neither read, sent nor validated                      |
| Add, Remove                | `aria-disabled`, not `disabled`, at `max` and `min`, described by "Limit of {max} reached"            | the button keeps focus and says why nothing happens                    |
| Remove, Handle, MoveButton | a name with the row in it, "Remove item 2", from `itemToStringLabel`                                  | five buttons called "Remove" can be told apart                         |

- Put a `Fieldset` with a numbered `Legend` in every row. VoiceOver on iOS and TalkBack may not read the group name, so keep each field's label clear on its own.
- A row added by `Add` is not announced, because focus moves to it. A row added through `actionsRef` is.
- Show the limit as text near the button when users should know it before they reach it.
- A Handle with an icon takes its name from `labels`; one that shows text needs an `aria-label` that contains it (WCAG 2.5.3). Keep the buttons at least 24 by 24 px (WCAG 2.5.8).
- For legal or financial data, Undo does not replace a step where the user reviews before sending (WCAG 3.3.4).
- Screen readers: how VoiceOver, NVDA and JAWS say a message that follows a focus move has not been tested by hand.
- Server rendering: rows, names and buttons come from `value` or `defaultValue`, so the form submits without script; adding, removing and moving need it. A `defaultValue` shorter than `min` is not filled up.

## Focus order

1. Every control of every row, then `Add` and `Undo`, is a tab stop in DOM order. Nothing takes focus on mount or on a reset.
2. After `Add`, the first field of the new row has focus, or the row itself when it has none.
3. After `Remove`, the first field of the next row, else of the previous one, else `Add`, else the `Root`. A remove button never gets focus this way, so a second press cannot remove another row.
4. After `Undo`, the first field of the restored row.
5. A change of a controlled `value` or through `actionsRef` moves focus only when the focused row is gone.

## Or something else

| Component                     | Pick it when                                              |
| ----------------------------- | --------------------------------------------------------- |
| [SortableList](sortable-list) | the items are only put in order and hold no fields        |
| [TagsInput](tags-input)       | each entry is one short text typed into a single field    |
| [Fieldset](fieldset)          | the number of fields is fixed                             |
| [Popconfirm](popconfirm)      | a removal cannot be undone and should be asked about first |

## Examples

| Example   | How                                                                                                                  |
| --------- | -------------------------------------------------------------------------------------------------------------------- |
| `hero`    | Contacts with a name and an email in a Fieldset, a Handle to move them, Remove, Add and Undo.                        |
| `invoice` | Invoice lines in a CSS grid with MoveButtons, a controlled value, between one and five rows, the limit in text.      |
| `form`    | Phone numbers in a Form: a required field, errors that follow their row, the entries. |
| `nested`  | Teams with a Repeater of members in each, the inner names composed with `row.name('members')`.                       |

## Animation

```css
.Item {
  transform: translate(var(--sortable-item-translate-x, 0), var(--sortable-item-translate-y, 0));
  transition: opacity 150ms;
}
.Item[data-starting-style] {
  opacity: 0;
}
.Item[hidden] {
  display: none;
}
```

A new row has `data-starting-style` for one frame. A removed row is hidden at once, with no exit transition; if your style gives `Item` a `display`, keep the `[hidden]` rule. Moving rows use the data attributes and variables of [SortableList](sortable-list).
