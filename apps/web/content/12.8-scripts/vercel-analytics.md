# `vercelAnalytics`

The `vercelAnalytics` registry script. It loads `/_vercel/insights/script.js` for the input of the example. Call `useScriptVercelAnalytics(input, options?)` from `@hamur/scripts/<library>` in a component, or list it under `scripts.registry.vercelAnalytics` to load it on every page.

| | |
|---|---|
| Config key | `scripts.registry.vercelAnalytics` |
| Function | `useScriptVercelAnalytics` of `@hamur/scripts/<library>` |
| Input keys | `mode`, `debug` |
| Default trigger | `client` |
| Script | `/_vercel/insights/script.js` |
| Hosts | `va.vercel-scripts.com` |
| Bundle | no |
| Collection proxy | no |
| Consent | none |

## Example

@include samples/scripts/registry/vercel-analytics.ts

It loads after the app mounted and the first idle callback. The file is not bundled: it is served from the vendor's host. The script sends its own requests to the vendor.

Every key is checked when the config loads and again in `useScriptVercelAnalytics`: a wrong value stops the build with a message that starts with `scripts.registry.vercelAnalytics`. The registry list is on the [registry](/scripts/registry) page, and the shared options are in [Scripts](/scripts).
