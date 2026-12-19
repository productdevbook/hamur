# {{name}}

A site whose pages and posts are written in an admin at `/admin` and published without a deploy. It is a [Hamur](https://docs.productdevbook.com/) app with `@hamur/cms`.

## Start

```sh
bun install
bun run dev
```

Open `/admin`, create an account and set up the site: its name, and a first page and post if you like. The account that does it is the site's admin. Anyone may create an account at `/signup`; only a member of the site opens the admin.

## Where things are

| Path                      | What                                                                |
| ------------------------- | ------------------------------------------------------------------- |
| `content.config.ts`       | the collections `pages` and `posts`, with the fields of their forms |
| `app/pages/`              | the pages that show them, and `/login` and `/signup`                |
| `app/layouts/default.ts`  | the menu `main` of the admin                                        |
| `app/components/content/` | the components a page can hold; `Callout.ts` is one                 |
| `server/db/migrations/`   | the table of the accounts; the tables of the CMS are its own        |
| `server/cms-users.ts`     | the name and address the admin shows for an account                 |

To invite members, add `@hamur/mail`, verify the addresses of your accounts and return `emailVerified: true` for them in `server/cms-users.ts`.

## Run it on a server

```sh
bunx hamur create-key --env
bun run build
bun run migrate
bun run preview
```

`bun .output/server/index.mjs` starts it too, with `HAMUR_KEY` in its environment. The database is `.data/db.sqlite` and the files are in `.data/blob/`, below the folder it is started in: keep both. Behind a proxy set `HAMUR_ORIGIN` to the address visitors use, such as `https://example.com`, and add `server: { requestIP: { xForwardedFor: true } }` to `hamur.config.ts`. Without it every visitor has the proxy's address, and the limits on sign-up and login, which count by address, hold everyone at once.

Open `/admin` on the new site and create an account. The page asks for a setup code, since anyone could reach it before you: the server writes the code to its log when the page is opened.

## Run it on Cloudflare

Accounts with a password need the **Workers Paid** plan. One sign-up or login hashes the password for about 0.6 s of CPU time, and Workers Free stops a request after 10 ms, so there nobody could create the first account.

Make the database and the bucket, and write the id the first command prints into `wrangler.json`:

```sh
bunx wrangler d1 create {{name:resource}}
bunx wrangler r2 bucket create {{name:resource}}
```

Then build, apply the migrations and deploy. `bunx hamur create-key` prints a key to paste as the secret:

```sh
bun run build --preset cloudflare
bunx wrangler d1 migrations apply {{name:resource}} --remote --config .output/wrangler.json
bunx wrangler deploy --config .output/wrangler.json
bunx wrangler secret put HAMUR_KEY --config .output/wrangler.json
```

For the setup code, run `bunx wrangler tail --config .output/wrangler.json`, open `/admin` and sign in, then load the setup page again.
