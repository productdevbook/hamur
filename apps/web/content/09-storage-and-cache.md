# Storage and cache

Storage keeps small values on the server, such as a counter or a cart, and the cache keeps slow results so they are not computed again. This handler counts its visits:

@include samples/data/storage-visits.ts

## Save and read values

`setItem` saves a value, `getItem` reads it and `removeItem` deletes it. `ttl` is the number of seconds until it expires:

@include samples/data/storage-cart.ts

Use `:` to group keys: `getKeys("cart")` lists every cart. Dates, maps and sets come back as they were saved.

## Choose where values are kept

`data` is a folder of files, `.data/kv`, on Bun and Node. Name your own storages in the config and pick a driver for each:

@include samples/storage-config.ts

Read one with `useStorage("sessions")`. There are [drivers](/api-reference/storage-details#drivers) for Redis, S3, Cloudflare, Vercel, Netlify and others.

> **Tip.** A storage you do not name in the config is kept in memory and is empty after a restart. On Cloudflare, Vercel and Netlify that includes `data`.

## Use another driver in development

`devStorage` replaces a storage of the same name under `hamur dev`, so you need no Redis on your machine:

@include samples/data/storage-dev-config.ts

`env("REDIS_URL")` reads the address from the environment; declare the name in `app/env.ts` ([Environment](/environment)).

## Encrypt what you save

`encrypt` seals every value before it leaves your server. The key has at least 32 characters:

@include samples/data/storage-encrypt-config.ts

> **Warning.** Keys, expiry times and metadata are not encrypted. Keep secrets in the value, and read [what `encrypt` does not protect](/api-reference/storage-details#secrets-and-encrypt).

## Cache a handler

`cache` on a `GET` handler keeps its answer. `maxAge` is the number of seconds it stays fresh:

@include samples/server/cached-route.ts

`varies` keeps one answer for each value of a request header, here the language.

> **Warning.** A cached answer is the same for everyone, and the handler does not run when it is used. Never cache what belongs to one visitor, and do not check access inside a cached handler.

## Cache a function

`defineCachedFunction` keeps what a function returns, one value for each set of arguments:

@include samples/server/cached-function.ts

After `maxAge` the next caller still gets the old value at once, while a new one is made in the background.

## Cache a page

A route rule keeps the HTML of a page. `swr: 600` renders `/blog/a` again at most every ten minutes:

@include samples/cache-rules-config.ts

A cached page is rendered without the visitor's cookies, so it never shows who is logged in. [Caching and ISR](/caching-and-isr) helps you choose between the kinds of cache.

## Refresh the cache when data changes

Put a tag on what you cache, and call `revalidateTag` when the data changes:

@include samples/caching/post-list.ts

The next call of `listPosts` reads the new list. [`revalidatePath`](/api-reference/server#revalidatepath) does the same for a page, and [an endpoint](/api-reference/storage-details#on-demand-revalidation) lets a CMS do it from outside.

## Read files that ship with the server

Put files that only the server reads in `server/assets/`. `useStorage("assets:server").getItem("data:a.json")` reads `server/assets/data/a.json`, already parsed. These files have no URL and cannot be changed at run time.

## Where to go next

- [Database](/database): data you search, sort and join.
- [File storage](/blob): uploads and large files.
- [Storage details](/api-reference/storage-details): every driver, option and limit.
