# Pagination

Links to the pages of a long list.

## Usage

`PaginationContent` holds `PaginationItem`s; each has a `PaginationLink` (set `isActive` on the current page), `PaginationPrevious`, `PaginationNext` or `PaginationEllipsis`. The links are Buttons, so they take its sizes.

For a counted list, use `PaginationController.Root` with `itemCount` and `pageSize`. Render the entries from `PaginationController.Collection` with its `Item` and `Ellipsis`. Give the page controls the same `outline` Button style and `size-8` classes as the table footer. In Angular, import `PaginationController` and use `hamurPaginationRoot` with `ng-template[hamurPaginationCollection]`.

## API

`Pagination` is a navigation element. Its links use `href` and `isActive`. Only `PaginationController` provides the [counted pagination API](/docs/pagination), including page changes, page size and keyboard controls.

## Examples

| Example | Shows                                        |
| ------- | -------------------------------------------- |
| Default | Previous, three pages, an ellipsis and next. |
