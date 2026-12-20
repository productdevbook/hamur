# Run a service with many sites

One deployment can serve many sites. Each has its own address, members, entries, media and settings, and none sees another's. Customers sign up, get `<name>.sites.example.com` and write in their own admin.

## Turn it on

@include samples/cms/service-config.ts

Point the DNS of `*.sites.example.com` at your server, with a certificate for it. Your own site stays at `site.url`: it is the **base site**, where people sign up and where you manage the service.

| Page, on the base site | For                                                |
| ---------------------- | -------------------------------------------------- |
| `/admin/signup`        | anyone signed in, to make a site                   |
| `/admin/sites`         | a member, to open each of their sites              |
| `/admin/platform`      | you, to change plans, and suspend and delete sites |

The platform page opens only for users for whom the file of `cms.users` says `platform: true`. Keep the base site for yourself and never give it to a customer.

Set `signup: false` in `tenancy` to close the signup.

## Your own tables

The CMS keeps its own tables apart by site. **The tables of your app are yours to scope.** Give each a `tenant_id`, and read and write it with `useSiteConfig(event).tenant`:

@include samples/cms/own-table.ts

A query that forgets it shows one customer the rows of another. The cache, the sessions and the rate limits of Hamur are kept apart by site for you.

## A database for each site

Sites share one database and are kept apart by row. To keep each customer's content in a database of its own, set `isolation`:

@include samples/cms/isolation-config.ts

A new site then gets a SQLite file in `dataDir`, or on Postgres a schema of its own. Members, domains and the list of sites stay in the shared database. Sites made before keep their rows where they are. This works on the `bun` and `node` presets.

When a new version brings a migration, run this in the server's directory before the version goes live:

@include samples/cms/migrate-sites.sh

A site whose database was not migrated, or is broken, answers 503 until it is; the others go on. The command names each site that failed and exits with 1.

Back up the shared database and all of `dataDir` together: one without the other is not a whole site ([A database per site](/api-reference/cms#a-database-per-site)).

## Domains of customers

A site's admin adds a domain in "Settings", sets the TXT record the page shows, and presses "Check". This needs `dnsResolver`, a DNS-over-HTTPS address that answers JSON, as in the config above. The record has to stay: without it another site can take the domain.

Your proxy needs a certificate for each domain. `GET /_hamur/cms/domains/check?domain=shop.com` answers 200 for a verified domain and 404 for any other, which is what the `ask` of Caddy's on-demand TLS wants ([Custom domains](/api-reference/cms#custom-domains)).

## Plans

A plan limits what a site may hold:

@include samples/cms/plans-config.ts

A new site gets the first plan. You give it another on the platform page. A site at a limit keeps what it has and can still edit it; only adding more is refused. The limit `requests` is different: past it the public site answers 429 until the next day in UTC, and the admin stays open. Nothing is charged: payment is your app's work. The event `cms.usage` tells you at 80 % and at 100 %:

@include samples/cms/usage-mail.ts

What counts and what does not is in [Plans and usage](/api-reference/cms#plans-and-usage).

## Suspend a site

"Suspend" on the platform page stops the public site with a 503. Its members can still open the admin and read, but not write. "Activate" undoes it.

## Export a site

An admin of a site makes an archive in "Settings": every table as JSON lines, the media files, and each entry as Markdown. From a script:

@include samples/cms/export.sh

The token needs the scope `cms:export`, and its user the rights of an admin, since the archive holds everything of the site. Passwords, tokens and webhook secrets are never in the archive. This works on an app with one site too. [`hamur cms import archive`](/cms/importing#from-another-site) writes it to another site.

## Delete a site

"Delete" on the platform page takes the site off the air at once and makes an export. For 30 days you can restore it, or as many as `graceDays` says. Then the nightly task `cms:purge` removes its rows and files. What your app keeps of the site in its own tables is yours to delete ([Suspend, export and delete a site](/api-reference/cms#suspend-export-and-delete-a-site)).
