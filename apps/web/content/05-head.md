# Head

`useHead` sets the title of a page and the other tags in `<head>`.

@include samples/react/head-title.tsx

The tags are in the HTML the server sends, and they change when the visitor goes to another page. The samples use React; [UI libraries](/adapters) shows the same names elsewhere.

## Set a title for the whole site

`%s` is the title of the page. With this config the page above becomes "Contact · My app":

@include samples/head-config.ts

`app.head` takes everything `useHead` takes. A page that sets the same tag wins.

## Describe a page for search and social media

`useSeoMeta` writes the meta tags from short names:

@include samples/react/seo-page.tsx

For a post, `articleAuthor` and `articleTag` each take a string or a list. A list writes one `<meta>` per value in order. The [full list of keys](/api-reference/app#seometainput-ogimage) includes publication, modification and expiration times.

`hamur dev` warns once per unknown key, including keys from a spread. For example, put the width in `ogImage: { url, width }` instead of `ogImageWidth`. Production ignores unknown keys.

## Use the data of the page

`useHead` and `useSeoMeta` take the values of the page's [reads](/data). `jsonLd` holds the structured data:

@include samples/react/head-from-data.tsx

## Add an icon

Save `favicon.ico`, `icon.png` or `apple-icon.png` in `app/`. Every page links to it, and there is nothing to configure. [Icons](/api-reference/head-details#icons) lists the file names.

## Add an image for shared links

Save `opengraph-image.png` in `app/`, and links to your site show it. An image in a folder of `app/pages/` is for the pages of that folder. Set [`site.url`](/seo#site-config) so that the image has a full URL.

## Add a script or a stylesheet

@include samples/react/head-script.tsx

The tags are only on this page. [Position and priority](/api-reference/head-details#position-and-priority) puts a script at the end of `<body>` or first in the head.

## A script of your own

A copy button needs a few lines of browser code, not a hydrated component. Write them in a file beside the component and import it with `?script`:

@include samples/react/copy.ts

Name the import in the head of the component that renders the markup:

@include samples/react/copy-button.tsx

This works on every page, also on an [island page](/rendering-modes#island-pages) and on a [script-free page](/rendering-modes#script-free-pages), which loads this file and no other script. Ten copy buttons on a page load the file once. The component passes values in `data-*` attributes: a page script takes no props and cannot import Hamur. In a layout or `app/app.tsx` the script is on every page it wraps. [Import queries](/directory-structure#import-queries-raw-url-and-inline) lists what the file may import.

- **Top-level code** runs once per document. **The default export** runs for every page shown: when the document loads, after a client navigation to another path or query, and after a [swap](/islands-and-streaming#swaps-and-partials). It does not run again for a hash, a shallow navigation or `refresh()`.
- **Whoever names it, and whenever:** a component that mounts after the page was shown, such as a dialog, starts its script then, at most once for that page, and the script runs until the visitor goes to the next page, also when the component leaves earlier.
- **The cleanup** it returns runs when the visitor goes to the next page, after the new page is in the document, so it must not look up the old elements. A script of a layout ends and starts again too.
- **On a page that hydrates** the script starts after hydration. The library may render its elements again, so listen on `document` and change only attributes the component does not set. On an island page leave the elements inside an island alone.
- **An error** in a page script is reported like any other client error, and the other scripts run.

A module runs after the HTML was parsed, which is too late for a theme class on `<html>`. Give `useHead` a script whose `innerHTML` is [a function](/api-reference/app#headinput) for that: it runs before the first paint, on a script-free page too.

## Set the language of a page

`htmlAttrs` sets attributes of `<html>` and `bodyAttrs` those of `<body>`:

@include samples/react/head-page.tsx

## Add structured data

`jsonLd` describes the page to search engines:

@include samples/react/head-json-ld.tsx

## Set tags from what a user wrote

`useHeadSafe` drops everything that could run code, such as scripts and `javascript:` links:

@include samples/react/head-safe.tsx

## Put a tag in your markup

The same tags exist as components, which is handy inside a condition. The html adapter does not have them.

@include samples/react/head-components.tsx

## What the head changes after the entries merge

Once every entry has merged, the head applies a few rules to the final tags, on the server and after a client navigation:

- a page with no `twitter:card` and an `og:image` gets `twitter:card` `summary_large_image`;
- a relative `og:image`, `twitter:image`, `og:url`, canonical or alternate URL becomes absolute against `site.url` and `app.baseURL`;
- a noindex page has no `<link rel="alternate" hreflang="…">` and no `og:locale:alternate`. A page is noindex when a `robots` or `googlebot` meta holds `noindex` or `none` (from any entry, `useSeoMeta` included), when `site.indexable` is `false`, or when its route rule has `noindex: true` or an `X-Robots-Tag` header with one of them. The canonical link, `og:locale`, `lang` and `dir` stay, and so does a `rel="alternate"` link with no `hreflang`, such as a feed.

## Where to go next

- [SEO](/seo): the site's name and URL, robots and the sitemap.
- [OG images](/og-image): draw the share image of each page.
- [Head details](/api-reference/head-details): which tag wins, the order of tags and every option.
