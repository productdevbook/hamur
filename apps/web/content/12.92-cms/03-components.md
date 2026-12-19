# Components in text

An editor can put a component of your app into a text: a callout, a price table, a video. You write the component and a schema of its props, and the admin makes the form.

## Write the component

Put it in `app/components/content/`:

@include samples/cms/app/components/content/Note.ts

Write the schema of its props in a file beside it, `Note.props.ts`:

@include samples/cms/app/components/content/Note.props.ts

Keep the two apart with every UI library: the component goes to the browser, and `std` comes from `hamur/server`, which browser code may not import.

It is now in the list of blocks of the editor. Adding one opens a form with a select for `type` and an input for `title`, and its text is written inside the block. A save with a prop the schema refuses is not stored, and the message is shown at the field.

The page needs nothing more. `ContentRenderer` finds the component by its name and loads it only on pages that use it.

- **The html adapter does not escape for you.** Escape each prop, as the sample does: a prop is text someone typed. The components of the other adapters escape on their own.
- **In a Markdown file** the same component is `::note{type="tip"}`, so it works in [file collections](/cms/collections) too ([Markdown components](/markdown#markdown-components)).

A component without a `propsSchema` is not offered in the editor. One that a text holds already is kept and shown as JSON.

## Change a component later

Every text is checked against the schema again when it is read. If you remove a prop, the pages leave it out. If an old text no longer passes, its block renders nothing and the server log names the entry. So add new props as optional, and keep an old value in an enum until no entry uses it.

A `propsSchema` may come from any library that makes a [Standard Schema](https://standardschema.dev) with a JSON Schema. Another export fails the build with [HAMUR_E7127](/errors/HAMUR_E7127).
