# The write API

A script, a form or another service can do what an editor does: create an entry, save it, publish it. Each write passes the same checks, and the rights of the user who makes it.

## Make a token

A script signs in with an access token of a user. Turn tokens on:

@include samples/cms/token-config.ts

`server/token-user.ts` gives the user of an id, and the tokens need a table: both are in [`createAccessToken`](/api-reference/auth#createaccesstoken-revokeaccesstoken-accesstokenoptions). For the CMS starter, keep the starter’s `use` entries and add `accessTokens` to the existing `auth` call. Run `bunx hamur db new access_tokens` for the next migration number, paste in the access token table and run `bunx hamur db migrate`. Use the starter’s `users` table and `shared/auth.d.ts` with this `server/token-user.ts`:

@include samples/cms/server/token-user.ts

Then let a signed-in user make one:

@include samples/cms/create-token.ts

The token is shown once. It may do what its user may, so use an account with the role the script needs. A scope such as `cms:write` limits nothing until a policy asks for it:

@include samples/cms/server/policies/tokens.cedar

## Write from outside

@include samples/cms/write-api.sh

- **`version`** is the version you last read or wrote. If someone else saved meanwhile, the answer is 409: read the entry again and decide. It is 409 too, `"title" is being edited by Ada`, while a member [edits a field](/cms/admin#write-together) you change: send it again later.
- **`data`** is the whole form. A field you leave out is removed.
- **`?drafts=1`** reads entries as they are saved, with their versions. Without it you get what visitors read.

Every path, body and refusal is in [the reference](/api-reference/cms#the-write-api).

## Write from your own server code

Inside the app, `cmsEntry` does the same without HTTP:

@include samples/cms/cms-entry.ts

## Limit it

The API has no rate limit of its own. Add one with a route rule:

@include samples/cms/write-limit-config.ts
