# Auth with sessions

Goal: users sign up with a name and a password, stay signed in across requests, log out, and the data of a signed-in user is refused to everyone else. This is what `nuxt-auth-utils` does in a Nuxt app.

1. Add the package and make the app key. The key seals the session cookie, so every instance needs the same one:

@include samples/recipes/auth-setup.sh

2. List the module in `modules`:

@include samples/recipes/auth-config.ts

3. Write the handlers. `setUserSession` writes the user into the sealed cookie, `clearUserSession` ends it and `requireUserSession` answers 401 `Unauthorized` when there is no user. A write that changes `user` gives the session a new id, so a login never keeps the id from before. `signIn` verifies against a decoy hash for an unknown name, so both failures take the same time and say the same thing. The sample keeps accounts in a `Map` so that it runs alone; the [database recipe](/recipes/database-sqlite) has the table to keep them in.

@include samples/recipes/auth-sessions.ts

4. Guard the data. A page middleware only steers a navigation and a user can skip it, so the check belongs in the handler. `requireUser` refuses every call without a session and puts `{ user, session }` on the context:

@include samples/recipes/auth-guard.ts

5. Read the session in a component with `useUserSession()` from `@hamur/auth/<library>`.

Add a `rateLimit` to the login handler before you ship it: each attempt costs a password hash, and the [Auth](/auth#passwords) page shows the limit with its key.

See also: [Auth](/auth), [`@hamur/auth` reference](/api-reference/auth), [Sessions and security](/sessions-and-security).
