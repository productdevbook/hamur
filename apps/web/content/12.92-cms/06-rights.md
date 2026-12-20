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

**Policies rule the admin and drafts, not the live site.** A published entry of `hr` is public until you close it. `expose: false` closes the content API only: an entry of a page collection keeps its page, its `<path>.md` when `content.raw` is on, and its line in the sitemap. `read` closes all of it, and two more ways fit other needs.

**For text that people with an account, or the members of the site, may read**, set [`read`](/content#who-may-read-a-collection) of the collection in `content.config.ts`, or "Who may read" of one made in the admin. "Signed-in users" (`"signedIn"`) are all people with an account on the site's address, who need not be members of it. "Whom the policies allow" (`"policy"`) are its members, whom the shipped policies all allow `Cms::view`. This policy of the app leaves `guides` to the admins and the editors:

@include samples/cms/server/policies/guides.cedar

**A policy reaches members only.** Every right of the CMS is asked for a member of the site, so no policy, and no role or link your own app gives, opens a collection to a customer who is none. For those, make the text a collection your own code reads, as below.

A reader who may not read the collection gets what a collection without entries gives: no list, no page, no redirect from an old path. Nor does that reader see the comments on its entries or how many there are, or leave one. A page with `useContentPage` sends one who is signed out to the sign-in page. The sitemap, the feeds, `llms.txt`, the `<path>.md` files and the menus, which are one answer for everyone, leave the entries out for members too; a feed or a menu may still name them, and shows them again once the collection is open. The admin shows its entries to every member who may read there, whatever `read` says.

A change in the admin holds for the next request: it drops what the caches of the server hold of the collection and has the CDN drop its copies. `cms:due` tries again until both worked. A [preview link](/cms/publishing) opens its one entry to whoever holds it, also of a closed collection.

**For text that only some customers may read**, make it a data collection that is not exposed:

@include samples/cms/private/content.config.ts

Its entries have no page, so they are in no `<path>.md`, sitemap, feed, `llms.txt` or search index, and the content API answers none of them. Only your server code reads them, with `queryCollection`. Check the user there before you return one.

**For pages that one network or one shared password may open**, put an `ipRestriction` or `basicAuth` [route rule](/route-rules) on their address:

@include samples/cms/private-config.ts

The rule covers the page and its `<path>.md`. The sitemap, the feeds, `llms.txt` and the search index leave the entry out, and the content API answers it only to a request that passes the rule. It goes by the address and not by the collection, so an entry of `hr` with a path outside `/hr` is public.

None of the three covers:

- A list, a navigation or a menu that your own server code makes holds every entry the code reads; `read` covers those too, unless the code reads with `asApp`.
- A file of "Media" is open to anyone who has its URL, also when only a closed collection shows it.
- A [webhook](/api-reference/cms#webhooks) tells its receiver the id and the paths of an entry of any collection, never its title or its text.
- A copy that a browser or a CDN without a configured purge keeps from the time the collection was open. The admin says so when it closes one.

A collection [made in the admin](/cms/collections#collections-made-in-the-admin) has no `expose: false`. Close it with "Who may read", or declare it in `content.config.ts`.
