# Bring content in

`hamur cms import` writes content you have to a running site: a WordPress export, a folder of Markdown files, or an archive of another site of the CMS. It makes the writes an editor makes, so every entry passes the same checks.

It needs the address of the site and an [access token](/cms/write-api#make-a-token) with the scope `cms:import`. Use an account that may publish there, and for an archive an admin's. Try it with `--dry-run` first: it needs no token and writes nothing.

## From WordPress

Choose "Tools → Export" in WordPress, all content, and give the file to the command:

@include samples/cms/import-wordpress.sh

Posts and pages keep their dates, pictures and links, and old addresses redirect to the new ones, but for one with a query, such as `/?p=12`, and one the new site answers already. The report counts or names those. Keep the old site up until the import is done, since the pictures are fetched from it. Comments, menus and custom fields do not come along.

## From Markdown files

@include samples/cms/import-markdown.sh

`posts/hello.md` becomes `/posts/hello` in the collection `posts`. The frontmatter is the fields. `draft: true` keeps a file a draft, and a `date` in the future schedules it. A date that cannot be read makes a draft. Pictures beside the files go to the media library.

## From another site

An [export](/cms/service#export-a-site) of one site goes into another, such as a new and empty one:

@include samples/cms/import-archive.sh

Entries, media, menus, redirects and the collections made in the admin, forms among them, come back. The history, the messages of forms, members, domains and webhooks do not: invite people and set those up again. A collection that not everyone may read comes back closed, and the import stops before it writes when the new site shows a collection, also one of `content.config.ts`, to more readers than the archive. An archive made by a development version may not say who reads the collections of `content.config.ts`; the report then names them, so check their `read` yourself. The redirects from old addresses of its entries stay out, since everyone could follow them. The report counts what was left out.

## Read the report

The command names what it could not import and why, and ends with a line that sums it up:

```
imported 412 posts, 23 pages, 1 210 media; skipped 3 (exists)
```

Nothing on the site is written over. If the run stops, or you fixed what was refused, run the same command again: it adds only what is missing, also the pictures that earlier entries lack. What becomes of each part is in the reference: [WordPress](/api-reference/cms#import-from-wordpress), [Markdown](/api-reference/cms#import-a-folder-of-markdown), [an archive](/api-reference/cms#import-an-archive).
