# Publishing, review and caching

An entry starts as a draft. "Publish" makes what is saved public at once, so it asks you to save first when something is not. Saving a published entry again changes the public page too.

## Publish later, or for a while

Set "Publish at" before you press "Publish", and the entry is scheduled. Set "Unpublish at", and it leaves the site at that time. Both use the time zone of "Settings", which is UTC until you choose one. "Save dates" moves them later.

A task publishes due entries every minute. Presets that run no [scheduled tasks](/tasks) need a cron of yours that calls `runTask("cms:due")`.

| Status      | Visitors see it               |
| ----------- | ----------------------------- |
| `draft`     | no                            |
| `scheduled` | from its publish time         |
| `published` | yes, until its unpublish time |
| `archived`  | no                            |

## Ask for a review

A member who may not publish, such as a contributor, has "Ask for review" in the place of "Publish". The entry is then under "Waiting for review" on the dashboard. An editor publishes it, or writes a note and presses "Send back".

What is approved is what is published: when the author saves again after the ask, the editor has to look again.

With [`@hamur/notifications`](/notifications) and [`@hamur/mail`](/mail) in `use`, and the addresses of your accounts in [`cms.users`](/cms/rights#invite-someone), the members are told by mail. Without them reviews work the same and tell no one ([Review](/api-reference/cms#review)).

## Caching

Cache your pages with `swr`, and keep the tag index in the database:

@include samples/cms/cache-config.ts

A publish drops the cached pages that read the collection, so you never clear a cache by hand. Every server has to hear of it, which is what `"cache:tags"` is for: it holds counters that all of them read. `dbStorage({})` keeps them in your database, and Redis works too. On Vercel, Netlify and Cloudflare the build fails without a shared one. On one server in one process you can leave it out.

- Do not `prerender` a page that reads the database. The build refuses it.
- Do not use `isr` on Vercel. The build refuses it, and `swr` does the job.

Which storage works where is in [The tag index and `isr`](/api-reference/cms#the-tag-index-and-isr).

## Run code after a publish

The [app events](/events) `cms.published` and `cms.unpublished` tell your own code. This listener drops pages that show an entry without reading its collection:

@include samples/cms/revalidate-moved.ts

An entry that leaves the site emits `cms.unpublished` instead. Add a second listener with the same `run` for it.

## Tell other services

An admin adds webhooks in "Settings": an `https` URL, a secret and the events. It needs `@hamur/notifications` in `use`. Without `tasks.queue` a webhook is sent once, so set a queue when a lost one matters. The body, the signature and the retries are in [Webhooks](/api-reference/cms#webhooks).
