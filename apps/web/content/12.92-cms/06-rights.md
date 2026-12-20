# Rights

A member of the site has one of four roles:

| Role          | May                                                                                           |
| ------------- | --------------------------------------------------------------------------------------------- |
| `admin`       | everything, with the members and the settings                                                 |
| `editor`      | write and publish every entry; media, menus, redirects and collections                        |
| `author`      | write and publish their own entries; media                                                    |
| `contributor` | write their own drafts, upload media and [ask for a review](/cms/publishing#ask-for-a-review) |

An account alone gives nothing. Anyone may sign up on your app, and only a member opens the admin. The whole table is in [Roles and policies](/api-reference/cms#roles-and-policies).

## Invite someone

An admin invites an address with a role on the page "Users". The person gets a mail with a link that works for 7 days. This needs:

1. [`@hamur/mail`](/mail) in `use`.
2. `site.url` in the config, or `app.origin`, since the mail holds a link to the site.
3. `cms.users`, a file that gives the name and address of your accounts:

@include samples/cms/server/cms-users.ts

Set `emailVerified` to `true` only for an address the account has proved, for example with a mailed link. The starter sends no mail, so its file says `false` and an invite there cannot be accepted until you add that.

## Change what a role may do

The rights are [Cedar policies](/authorization). Add a file to `server/policies/` and it joins the ones of the module. A `forbid` always wins. Here the posts of an author wait for an editor:

@include samples/cms/server/policies/posts.cedar

The second policy is needed because saving a published entry changes the live page at once. With both, an author writes drafts and can take a published post of their own off the site, but an editor publishes it and makes every change to it after that.

Here only admins see the collection `hr`:

@include samples/cms/server/policies/hr.cedar

To edit the shipped policies themselves, run `bunx hamur cms init`. It copies them to `server/policies/cms.cedar`, and the app reads that copy from then on.

## Keep a collection private

**Policies rule the admin and drafts, not the live site.** A published entry of `hr` is public until you close it. `expose: false` closes the content API only: an entry of a page collection keeps its page, its `<path>.md` when `content.raw` is on, and its line in the sitemap. There are two ways to close all of it, and a third for entries that are files.

**For a collection of files or of a loader**, set [`read`](/content#who-may-read-a-collection). `"signedIn"` is for anyone with an account, who need not be a member of the site; `"policy"` is for its members, whom the shipped policies all allow `Cms::view`. This policy of the app leaves `guides` to the admins and the editors:

@include samples/cms/server/policies/guides.cedar

A collection with `store: "db"` takes no `read`, and the two ways below are for it.

**For text that some signed-in people may read**, make it a data collection that is not exposed:

@include samples/cms/private/content.config.ts

Its entries have no page, so they are in no `<path>.md`, sitemap, feed, `llms.txt` or search index, and the content API answers none of them. Only your server code reads them, with `queryCollection`. Check the user there before you return one.

**For pages that one network or one shared password may open**, put an `ipRestriction` or `basicAuth` [route rule](/route-rules) on their address:

@include samples/cms/private-config.ts

The rule covers the page and its `<path>.md`. The sitemap, the feeds, `llms.txt` and the search index leave the entry out, and the content API answers it only to a request that passes the rule. It goes by the address and not by the collection, so an entry of `hr` with a path outside `/hr` is public.

Neither of these two covers:

- A list, a navigation or a menu that your own server code makes holds every entry the code reads.
- A file of "Media" is open to anyone who has its URL.

A collection [made in the admin](/cms/collections#collections-made-in-the-admin) has no `expose: false`, so the content API answers its published entries unless a rule covers their address. Declare a private one in `content.config.ts`.
