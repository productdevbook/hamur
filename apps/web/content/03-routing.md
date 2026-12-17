# Routing

Every file in `app/pages/` is a page, and the name of the file is its URL. Create `app/pages/about.tsx` and open `/about`:

@include samples/routing/about.tsx

The samples use React. [UI libraries](/adapters) shows the same names in Vue, Svelte, Solid, Preact, Angular and plain HTML.

## Choose the URL of a page

Folders become parts of the URL, and `index` is the page of its folder.

| File in `app/pages/` | URL             |
| -------------------- | --------------- |
| `index.tsx`          | `/`             |
| `about.tsx`          | `/about`        |
| `blog/index.tsx`     | `/blog`         |
| `blog/archive.tsx`   | `/blog/archive` |

## Read a value from the URL

Put a name in square brackets and the page answers every value there. `app/pages/blog/[slug].tsx` answers `/blog/hello` and `/blog/news`. Read the value with `useRoute()`:

@include samples/react/blog-post.tsx

A param can also be optional, or take the rest of the URL:

| File                        | Answers                           |
| --------------------------- | --------------------------------- |
| `blog/[slug].tsx`           | `/blog/hello`                     |
| `users/[[id]].tsx`          | `/users` and `/users/5`           |
| `docs/[...path].tsx`        | `/docs/install` and `/docs/a/b/c` |
| `[[lang=locale]]/about.tsx` | `/about` and `/tr/about`          |

`params.path` of the last one is a list, such as `["a", "b", "c"]`. A page with the exact name wins over a param: `blog/archive.tsx` answers `/blog/archive`. To let a param match only numbers, use a [param matcher](/api-reference/routing-details#param-matchers). The `locale` above is one: it accepts the languages of the app, so `/shop/about` is not the language `shop`.

## Read the query string

`useRoute().query` holds what comes after the `?`. On `/find?q=lamp` this page shows "Results for lamp":

@include samples/routing/find.tsx

To check the query and give it types, export a [`search` schema](/api-reference/routing-details#search-params) from the page.

## Link to a page

Use `Link` for links between your pages. The browser then changes the page without a full reload.

@include samples/navigation/menu.tsx

[Navigation](/navigation) shows the rest: going to a page from code, loading bars and transitions.

## Share a layout between pages

`app/layouts/default.tsx` wraps every page. The page is its `children`:

@include samples/routing/default-layout.tsx

Add another layout next to it, such as `app/layouts/admin.tsx`, and name it in a page's `meta`:

@include samples/routing/dashboard.tsx

`layout: false` gives a page no layout.

## Put a page inside another page

A page file next to a folder of the same name is the parent of the pages in that folder. This is `app/pages/account.tsx`:

@include samples/react/parent.tsx

`app/pages/account/orders.tsx` then answers `/account/orders` and shows where `Outlet` is. The heading stays on screen when you move between the pages of the folder.

## Wrap the whole app

`app/app.tsx` goes around every layout and page. It stays on screen when the layout changes, so use it for state that every page needs.

@include samples/react/app-root.tsx

[Root component](/api-reference/routing-details#root-component) shows it in the other libraries.

## Run code before a page opens

Route middleware runs before a page renders. This one, in `app/middleware/auth.ts`, sends visitors who are not logged in to the login page:

@include samples/auth-middleware.ts

Import it in the page:

@include samples/react/admin-page.tsx

For every page in a folder, put it in a `_meta.ts` file there, such as `app/pages/admin/_meta.ts`:

@include samples/routing/admin/_meta.ts

> **Warning.** Route middleware only steers the visitor. Check the user again in the [handler](/sessions-and-security#protecting-a-page-and-its-data) that returns the data.

[Forms and login](/forms-and-login#who-is-logged-in) shows where `user` comes from.

## Show a page for a missing URL

`app/pages/_not-found.tsx` answers with status 404 when no page matches the URL:

@include samples/routing/_not-found.tsx

## Show an error in place

`app/pages/dash.error.tsx` shows when `app/pages/dash.tsx` or a page under it fails. The layout around it stays on screen.

@include samples/routing/dash.error.tsx

[Errors](/errors) covers the error page of the whole app.

## Show that a page is loading

`app/pages/dash/_pending.tsx` shows when a link leads to a page in `dash/` and it takes longer than a second to load:

@include samples/routing/dash/_pending.tsx

## Redirect an old URL

@include samples/routing/old.tsx

Saved as `app/pages/old.tsx`, this sends `/old` to `/pricing`. [Page meta](/api-reference/routing-details#page-meta) lists everything else a page can set.

## Keep components next to a page

A folder whose name starts with `_` is never a page. Put the components of the blog in `app/pages/blog/_components/` and import them:

@include samples/routing/blog/index.tsx

## Where to go next

- [Navigation](/navigation): links, loading bars and transitions between pages.
- [Data](/data): load data before a page shows.
- [Slots](/api-reference/routing-details#slots) and [intercepting routes](/api-reference/routing-details#intercepting-routes): two pages at once, such as a photo over a feed.
- [Routes in code](/api-reference/routing-details#a-route-table-in-code): change the routes without files.
- [Routing details](/api-reference/routing-details): every rule, option and build error.
