# Breadcrumb

## Intro

The trail of pages from the site's root to the one the reader is on: a navigation landmark named "Breadcrumb" around an ordered list, root first. Each level is an `Item` that holds a `Link`, or the current page. Mark the current page yourself: `Page` for text that is not a link, or a `Link` with `active`, which keeps its `href` and gets `aria-current="page"`. Nothing is inferred from position, so a trail whose last level is not the page, or a menu of links inside an Item, is never marked by accident.

A `Separator` goes between two Items, as a list item of its own hidden from assistive technology, `/` unless you give it children such as an icon. With the levels as data, `Collection` calls its child once per entry: each visible level, with `first` and `last` by rendered position, and with `maxItems` one ellipsis entry for the levels in the middle. `itemsBeforeCollapse` and `itemsAfterCollapse` keep levels on each side; one hidden level is never collapsed and the last level always shows. The ellipsis entry carries the hidden levels and a `label` ("Show hidden levels") that names the button around `Ellipsis`, which opens a menu of them. `render` hands a `Link` to your router's link component; in Angular the directive goes on the app's own `a`.

## Pattern

Breadcrumb (the APG pattern)

## Keyboard

| Keys    | Does                                                                             | Part       | Test                                                                                                                                                         |
| ------- | -------------------------------------------------------------------------------- | ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `Tab`   | Moves to the next link, in DOM order; the trail adds no keys of its own          | Link       | `../behavior-tests/src/breadcrumb/BreadcrumbLink.test.tsx` "is a Tab stop in DOM order"                                                                      |
| `Tab`   | Leaves the trail after the last link: the current page as text is not a Tab stop | Page       | `../behavior-tests/src/breadcrumb/BreadcrumbLink.test.tsx` "is not a Tab stop: Tab from the last Link leaves the Root"                                       |
| `Enter` | On the ellipsis button: opens the menu of the hidden levels, each a link         | Collection | `../behavior-tests/src/breadcrumb/BreadcrumbCollection.test.tsx` "names the trigger with the entry’s label and lists the hidden levels as links when opened" |

## Accessibility

| Part       | Sets                                                                                                        | So that                                                                                           |
| ---------- | ----------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| Root       | a `nav` named "Breadcrumb" (`labels`, or your `aria-label` or `aria-labelledby`, with no default beside it) | the trail is a landmark a screen reader lists and jumps to; name each one when a page has two     |
| List       | an `ol` with no role and no ARIA                                                                            | the levels are read as an ordered list, root first                                                |
| Link       | with `active`, `aria-current="page"` and `data-active`, keeping its `href`; an `aria-current` you give wins | the current page is read as "current page, link" and still opens in a new tab                     |
| Page       | a `span` with `aria-current="page"`, no role, no `aria-disabled`, no `tabindex`                             | the current page is not announced as a link no one can follow, and Tab skips it                   |
| Separator  | an `li` with `aria-hidden="true"`                                                                           | the marks are not read between the levels nor counted as list items, and never join a link's name |
| Ellipsis   | `aria-hidden="true"`, `…` unless it has children                                                            | the glyph is not read; the button around it carries the entry's `label` as its name               |
| Collection | no element; the ellipsis entry's `label` with `{count}` replaced                                            | the button for the hidden levels has a name in words                                              |

- Current page: the examples mark it with `Page` (text) or with an `active` `Link` (the router example). A trail without the current page is allowed (WCAG G65).
- Separators: each `Separator` is a list item hidden from assistive technology; a separator drawn in a link's `::before` or `::after` would be read as part of its name.
- Target size: the examples give each link and the ellipsis button a height of 24 CSS px, the minimum of WCAG 2.5.8.
- Right to left: the DOM order stays root first. A `/` reads the same both ways; Unicode mirrors `›`, `»` and `❯`; an SVG chevron needs a flip under `:dir(rtl)`, as the icon of the custom separator example has.
- Reflow: the list wraps (`flex-wrap`), and `maxItems` shortens a long trail, so it fits at 320 px (WCAG 1.4.10).
- Server rendering: every part is a pure function of its props, with no ids and no measurement, so the server renders the final trail, a collapsed one included, and the first client render equals it.
- Screen readers: how VoiceOver, NVDA, JAWS and TalkBack read `aria-current="page"` on the `Page` span and count the list with hidden separators has not been tested by hand.

## Focus order

1. Each link is a Tab stop in DOM order, root first; the ellipsis button sits in its level's place. Nothing takes focus on mount.
2. The current page as `Page` is not a Tab stop; as an `active` `Link` it is.
3. The menu of hidden levels moves focus into its popup when opened with the keyboard, and back to the ellipsis button when closed.

## Or something else

| Component                          | Pick it when                                                 |
| ---------------------------------- | ------------------------------------------------------------ |
| [Navigation Menu](navigation-menu) | the links are the site's sections, not the path to this page |
| [Pagination](pagination)           | the links are numbered pages of one list                     |
| [Tabs](tabs)                       | the reader switches between panels of the same page          |

## Examples

| Example            | How                                                                                                                                                                                         |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `hero`             | Four levels written by hand: three `Link` parts with a `Separator` between each, and the current page as `Page`.                                                                            |
| `collapsed`        | Six levels through `Collection` with `maxItems` 4 and `itemsAfterCollapse` 2: the three in the middle go behind the ellipsis, whose button opens a menu of them as links.                   |
| `custom-separator` | A chevron icon as the children of each `Separator`, flipped in a right-to-left page.                                                                                                        |
| `router`           | Each `Link` renders through `render` as the app's link component, which stands in for a router: a click changes the route without loading a page, and the last level is an `active` `Link`. |

## Animation

Breadcrumb has nothing to animate; the menu of hidden levels animates as any Menu popup, with `data-starting-style` and `data-ending-style` on its popup.
