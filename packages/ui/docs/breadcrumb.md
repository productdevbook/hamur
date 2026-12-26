# Breadcrumb

The path from the top of the site to the current page.

## Usage

`BreadcrumbList` holds `BreadcrumbItem`s with a `BreadcrumbLink` or, for the current page, `BreadcrumbPage`; put a `BreadcrumbSeparator` between items and `BreadcrumbEllipsis` where levels are left out.

Inside `BreadcrumbList`, give `BreadcrumbCollection` the route `items` and `maxItems`. Render each entry in a `BreadcrumbItem`, using `BreadcrumbEllipsis` for `type === "ellipsis"` and the route link or current page otherwise.

## Examples

| Example | Shows                              |
| ------- | ---------------------------------- |
| Default | Three levels and the current page. |

## Notes

The item is the headless [Breadcrumb](/docs/breadcrumb) under shadcn's names, so it differs from shadcn's in these places:

- `BreadcrumbPage` is a `span` with `aria-current="page"` and no `role="link"` or `aria-disabled`: a link role on text that is not focusable is skipped by TalkBack and rejected by accessibility linters.
- `BreadcrumbLink` takes `active`, which sets `aria-current="page"` and keeps the link's `href` and focus; `render` still replaces the `<a>`.
- The nav is named "breadcrumb", as in shadcn, unless it is given `aria-label` or `aria-labelledby`.
- The headless `Breadcrumb.Collection` is not part of the item; use it with `BreadcrumbList` to collapse a long trail.
