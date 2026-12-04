# OAuth login

Goal: a "Sign in with GitHub" link that ends with the user in the same session as the password login of [Auth with sessions](/recipes/auth-with-sessions).

1. Create an OAuth app at the provider. Its callback URL is the route of the handler: `https://<your host>/auth/github`.
2. Give the id and secret to the server through the environment, so nothing secret sits in the repository. Declare both variables in `app/env.ts`:

@include samples/recipes/oauth-env.ts

and read them in `auth.oauth.github` with `env("NAME")`, which the server resolves when it starts:

@include samples/recipes/oauth-config.ts

Set them where the server runs, or in `.env` for `hamur dev`:

@include samples/recipes/oauth.env

3. Make the handler a raw `GET` route whose body is `oauthGitHub`. A request without `code` starts the flow with PKCE and a random `state`; the provider returns to the same route, and your `onSuccess` gets the profile and the tokens. Returning nothing redirects to `auth.redirect.home`:

@include samples/recipes/oauth-github.ts

4. Link to `/auth/github` from the login page. In production set `redirectURL` on the call or under `auth.oauth.github`, because the default is built from the request.

Every other provider is a function of the same shape, `oauthGoogle`, `oauthDiscord`, `oauthMicrosoft` and the rest; OpenID Connect and AT Protocol have their own. Putting the id of a provider's user next to your own users, and sending the visitor back to the page they came from, are in the [Auth](/auth#oauth) guide.

See also: [Auth](/auth), [`@hamur/auth` reference](/api-reference/auth).
