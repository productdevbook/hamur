# `cloudflareWebAnalytics`

The `cloudflareWebAnalytics` registry script. It loads `https://static.cloudflareinsights.com/beacon.min.js` for the input of the example. Call `useScriptCloudflareWebAnalytics(input, options?)` from `@hamur/scripts/<library>` in a component, or list it under `scripts.registry.cloudflareWebAnalytics` to load it on every page.

| | |
|---|---|
| Config key | `scripts.registry.cloudflareWebAnalytics` |
| Function | `useScriptCloudflareWebAnalytics` of `@hamur/scripts/<library>` |
| Input keys | `token` (required), `spa` |
| Default trigger | `client` |
| Script | `https://static.cloudflareinsights.com/beacon.min.js` |
| Hosts | `static.cloudflareinsights.com`, `cloudflareinsights.com` |
| Bundle | yes: `scripts.bundle: ["cloudflareWebAnalytics"]` |
| Collection proxy | no |
| Consent | none |

## Example

@include samples/scripts/registry/cloudflare-web-analytics.ts

It loads after the app mounted and the first idle callback. List `cloudflareWebAnalytics` in `scripts.bundle` and the build serves the file from your origin with a SHA-384 `integrity` (see [Bundling](/scripts#bundle-a-script-into-your-build)). The script sends its own requests to the vendor.

Every key is checked when the config loads and again in `useScriptCloudflareWebAnalytics`: a wrong value stops the build with a message that starts with `scripts.registry.cloudflareWebAnalytics`. The registry list is on the [registry](/scripts/registry) page, and the shared options are in [Scripts](/scripts).
