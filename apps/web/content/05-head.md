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

## Use the data of the page

Export `head` next to `load`, in the page's `.load.ts` file. It gets the data that `load` returned:

@include samples/seo/blog-post.load.ts

## Add an icon

Save `favicon.ico`, `icon.png` or `apple-icon.png` in `app/`. Every page links to it, and there is nothing to configure. [Icons](/api-reference/head-details#icons) lists the file names.

## Add an image for shared links

Save `opengraph-image.png` in `app/`, and links to your site show it. An image in a folder of `app/pages/` is for the pages of that folder. Set [`site.url`](/seo#site-config) so that the image has a full URL.

## Add a script or a stylesheet

@include samples/react/head-script.tsx

The tags are only on this page. [Position and priority](/api-reference/head-details#position-and-priority) puts a script at the end of `<body>` or first in the head.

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
