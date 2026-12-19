# Live editing

Press "Live preview" in the editor. The page that shows the entry opens beside the form and follows every key you press. Nothing is stored until you press "Save".

## Work on the page itself

- **Click a text** on the page, and the form goes to its field.
- **Turn on "Edit in place"**, and you type on the page. It works for text fields and for the paragraphs and headings of the body. Enter or Escape ends the edit. Lists, tables and components are edited in the form.
- **"Close preview"** ends it. Until then you see drafts on the whole site, in this browser only.

## Make your fields clickable

The body works with no code, because `ContentRenderer` marks it. Mark any other field you render with [`editAttrs`](/api-reference/content#editattrs):

@include samples/content/react/edit-attrs.tsx

A visitor's page has none of these marks and no script of the CMS.

## Entries without a page

An entry of a data collection, such as an author, has no address. Write the page that shows it in "Page that shows this entry", for example `/about`.

## Show a draft to someone else

"Share preview" makes a link to the saved draft. It works for 24 hours, for anyone who has it, without an account. It shows that one entry as a draft and everything else as visitors see it ([Preview links](/api-reference/cms#preview-links)).

## When the preview stays empty

The page is shown in a frame. A site that sends `x-frame-options: DENY` or `frame-ancestors 'none'` refuses that: allow `'self'` in its place. A page on another domain, such as a language with its own domain, opens with "Share preview".

The rest is in [Live preview](/api-reference/cms#live-preview).
