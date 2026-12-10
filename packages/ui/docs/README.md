# docs

The hand-written prose of each component's `/ui` page in `apps/ui`, one `<name>.md`
per `registry:ui` item, in our own words. Code blocks on the page come from the built registry
and the site's previews, never from here.

```md
# Button

One sentence: what it is.

## Usage

What to pass and what comes from the headless part. Inline `code`, **bold** and [links](/docs/button).

## Examples

| Example  | Shows                         |
| -------- | ----------------------------- |
| Default  | The first row is the default. |
| Variants | Each `variant`.               |

## Notes

Optional.
```

Any other heading fails the page. A row's preview is
`apps/ui/app/ui-previews/<name>.tsx` in React and `apps/ui/app/islands/<fw>/Ui<Name>.<ext>` in the
others for the first row, and `<name>-<slug of its title>` (`button-variants.tsx`,
`UiButtonVariants.vue`) for the others. A framework without that
file shows "No preview yet" and keeps its files.
