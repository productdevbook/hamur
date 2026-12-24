/** The pages of one function, whose text is cut from the page of the API reference that holds the whole of it. */
export const FUNCTION_PAGES: Record<string, { page: string; body: (section: string) => string }> = {
  "/api-reference/app/read": { page: "/api-reference/app", body: readPage },
}

/** The text of the section below the first heading that names `name`. */
function sectionOf(markdown: string, name: string): string {
  const start = markdown.search(new RegExp(`^### \`${name}\``, "m"))
  if (start < 0) throw new Error(`The API reference has no heading \`${name}\``)
  const text = markdown.slice(start + "###".length)
  const end = text.search(/^#{2,3} /m)
  return end < 0 ? text : text.slice(0, end)
}

function readPage(section: string): string {
  const cut = (from: string, to?: string): string => {
    const start = section.indexOf(from)
    const end = to === undefined ? section.length : section.indexOf(to, start)
    if (start < 0 || end < 0)
      throw new Error(`The page of read finds no "${start < 0 ? from : to}" in the API reference`)
    // The reference page has the headings that these links point at.
    return section.slice(start, end).trim().replaceAll("](#", "](/api-reference/app#")
  }
  return `# read

Declares that a page needs what a function gives for an input. It calls nothing itself.

## Signature

${cut("```ts\n", "\n`param(name)` and")}

## Example

@include samples/forms/app/pages/forecast/[city].tsx

## Input

${cut("`param(name)` and", "The build reads `export const reads")}

## What the build reads

${cut("The build reads `export const reads", "- `hamur routes`")}

## A lazy read

${cut("A lazy read, ", "- Leaving the page")}

## A function of \`app/\`

${cut("A function of `app/` gets", "- `refresh(fetchStock)")}

## In the page

${cut("`useData(reads)` gives")}

Order, caching, prefetch and refresh of reads are in [the whole reference of \`hamur/app\`](/api-reference/app#read-param-searchparam-read-reads-readsource-readinput-readcontext-dataof).
`
}

/** The Markdown of a page of one function, from that of the page with the whole section. */
export const functionPage = (path: string, reference: string): string => {
  const { body } = FUNCTION_PAGES[path]!
  return body(sectionOf(reference, path.split("/").at(-1)!))
}
