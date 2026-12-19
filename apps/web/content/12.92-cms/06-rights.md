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

Here only admins see the collection `hr`:

@include samples/cms/server/policies/hr.cedar

To edit the shipped policies themselves, run `bunx hamur cms init`. It copies them to `server/policies/cms.cedar`, and the app reads that copy from then on.

**Policies rule the admin and drafts, not the live site.** A published entry of `hr` can be read by every visitor. Set `expose: false` on the collection to keep it out of the public API, and check the user in the page that shows it.
