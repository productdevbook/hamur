# todo

A to-do list on React (`@hamur/adapter-react`) with handlers, a sealed session cookie, CSRF tokens and file storage. Each visitor has their own list, kept by the session.

Every operation is a handler in `server/todos.ts`, exported from `server/index.ts`. The page calls them from `#server`, and each also has a `route`, so other clients can use it as an API.

| URL                     | What                                                                                                              |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `/`                     | the list; its `load`, `index.load.ts`, calls `loadTodos`, which reads the visitor's todos and issues a CSRF token |
| `GET /api/todos`        | `listTodos`: the visitor's todos as JSON                                                                          |
| `POST /api/todos`       | `addTodo`: adds `{ "title": "..." }`; 201                                                                         |
| `PATCH /api/todos/:id`  | `toggleTodo`: toggles `done`                                                                                      |
| `DELETE /api/todos/:id` | `removeTodo`: removes the todo                                                                                    |

`addTodo`, `toggleTodo` and `removeTodo` need the token from the page in an `x-csrf-token` header, or they answer 403; the page passes it as `{ headers }` in the second argument of each call. The session and storage helpers, with the type of a stored todo, are in `server/utils/todos.ts`; the page's types are inferred from the handlers.

## Run it

Install once at the repository root with `bun install`, then in this folder:

```sh
bun run dev      # dev server with hot reload on http://localhost:3000
bun run build    # production build into .output/
bun run preview  # serves .output/ on http://localhost:3000; needs the two secrets below
bun run test     # builds the app into a temp dir and runs test/app.test.ts against it (hamur/test)
```

- Todos are written to `.data/todos/` (the `todos` storage mount, `fs` driver), which git ignores.
- `TODO_SESSION_SECRET` seals the session cookie and `TODO_CSRF_SECRET` signs the CSRF tokens. Each is at least 32 characters and the two differ. Make them with `openssl rand -base64 32`:

  ```sh
  TODO_SESSION_SECRET=$(openssl rand -base64 32) TODO_CSRF_SECRET=$(openssl rand -base64 32) bun run preview
  ```

  `bun run dev` falls back to fixed dev-only values. The built server refuses to start, and the plugin `server/secrets.ts` says why, when either is missing or shorter than 32 characters, or when both are equal.

- The page answers with `cache-control: private, no-store`, since it sets the visitor's session and CSRF cookies. The session cookie is `Secure` in a build, so over plain `http` use a browser that treats `localhost` as secure, or https.
- Behind a proxy that ends TLS, set `server: { trustProxy: true }` in `hamur.config.ts`, so that the CSRF check sees `https` from `x-forwarded-proto`.
- Over plain `http://localhost` the server logs `[hamur] CSRF protection on plain http: a sibling subdomain can plant the cookie; use https` once, at the first request that checks a token. That is expected locally.

`useHead` takes an object here, because the data is plain values read once per render.
