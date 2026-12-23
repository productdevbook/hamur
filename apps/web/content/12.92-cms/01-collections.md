# Collections and stores

A collection is a list of entries with the same fields: pages, posts, events. You declare it in `content.config.ts`, and its `store` says where the entries live. One app can use all three kinds side by side:

In the CMS starter keep the `pages` and `posts` collections in `content.config.ts`. Add `changelog` and `docs` from this example alongside them. The starter’s pages depend on the original fields.

@include samples/cms/stores/content.config.ts

| Kind     | Config                   | Written by                          | Choose it for                                |
| -------- | ------------------------ | ----------------------------------- | -------------------------------------------- |
| Files    | `source`                 | you, in git                         | text that changes with the code              |
| Database | `store: "db"`            | people, in the admin                | posts, pages, anything edited every week     |
| Mixed    | `source` + `store: "db"` | you in git, and people in the admin | docs that start as files and get small fixes |

`hamur dev` restarts when `content.config.ts` changes.

## Show the entries

A page reads every kind in the same way, with `useContentPage` for the entry at the page's address and `queryCollection` for a list. So you can move a collection from files to the database and keep its pages:

@include samples/cms/post-page.ts

More on queries and rendering is in [Content](/content).

A page that reads the database cannot be prerendered on a server preset, since the file would never show a publish: the build fails and names the page. Use `swr`, as in [Publishing and caching](/cms/publishing#caching).

## How a mixed collection works

The files are the base. When someone edits an entry of a file in the admin, only the fields they changed go to the database, and visitors read the file with those fields replaced once the edit is published. The file itself is never written.

- The editor has "Show the difference with the file" and "Drop the edit", which goes back to the file.
- A deploy with a new version of the file changes every field nobody edited.
- The trash hides an entry of a file from the site. The file stays where it is.
- A new entry made in the admin has no file, as in a database collection.

One site can edit at most 5000 entries of a mixed collection, `cms.mixed.maxRows`. The rules in full are in [Collections of files and rows](/api-reference/cms#collections-of-files-and-rows).

## Fields and their forms

The `schema` of a collection checks each save, and the admin builds the form from it: a short string is an input, one that may pass 200 characters a textarea, an enum a select, a boolean a switch, an object a group. The [table of fields](/api-reference/cms#the-admin) has every kind.

## Collections made in the admin

An editor can make a collection without you, on the page "Collections": a name, its fields, "One entry" for something the site has once, such as a header, and [who may read it](/cms/rights#keep-a-collection-private). Your server code reads it by name, with the `event`:

@include samples/cms/events.ts

`hamur cms pull` writes the types of these collections, so the query knows their fields. On an app with many sites each site has its own, and there is nothing to pull ([Collections made in the admin](/api-reference/cms#collections-made-in-the-admin)).
