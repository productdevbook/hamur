# from-react-router

A React Router (framework mode) app converted to Hamur, on one route: `contacts/:id` with its `loader`, `action` and `ErrorBoundary`. The conversion is explained in the docs page "Migrating from Remix and React Router".

[Open it in the playground](https://play.hamur.dev/github/productdevbook/hamur/tree/main/examples/from-react-router).

| React Router                             | Hamur                                                                                             |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------- |
| `routes/contacts.$id.tsx`, its component | `app/pages/contacts/[id].tsx`                                                                     |
| `loader`                                 | `reads` of `app/pages/contacts/[id].tsx`, a `read` of the `getContact` handler                    |
| `action`                                 | the `renameContact` handler of `server/contacts.ts`, posted to by `<Form action={renameContact}>` |
| `ErrorBoundary`                          | `app/pages/contacts/[id].error.tsx`                                                               |

| URL                | What                                     |
| ------------------ | ---------------------------------------- |
| `/`                | a link to the contact                    |
| `/contacts/ada`    | the contact, with a form that renames it |
| `/contacts/nobody` | 404, shown by the route boundary         |

## Run it

Install once at the repository root with `bun install`, then in this folder:

```sh
bun run dev      # dev server with hot reload on http://localhost:3000
bun run build    # production build into .output/
bun run preview  # serves .output/ on http://localhost:3000
```
