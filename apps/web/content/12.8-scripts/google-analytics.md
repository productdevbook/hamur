# `googleAnalytics`

The `googleAnalytics` registry script. It loads `https://www.googletagmanager.com/gtag/js?id=G-ABCDEF1234` for the input of the example. Call `useScriptGoogleAnalytics(input, options?)` from `@hamur/scripts/<library>` in a component, or list it under `scripts.registry.googleAnalytics` to load it on every page.

| | |
|---|---|
| Config key | `scripts.registry.googleAnalytics` |
| Function | `useScriptGoogleAnalytics` of `@hamur/scripts/<library>` |
| Input keys | `id` (required), `l` |
| Default trigger | `client` |
| Script | `https://www.googletagmanager.com/gtag/js?id=G-ABCDEF1234` |
| Hosts | `www.googletagmanager.com`, `www.google-analytics.com`, `region1.google-analytics.com` |
| Bundle | yes: `scripts.bundle: ["googleAnalytics"]` |
| Collection proxy | yes: `/_hamur/scripts/p/ga`; flags on by default: `ip`, `userAgent`, `language`, `screen`, `timezone`, `hardware` |
| Consent | told by `useScriptTriggerConsent`: Google Consent Mode v2 |

## Example

@include samples/scripts/registry/google-analytics.ts

It loads after the app mounted and the first idle callback. List `googleAnalytics` in `scripts.bundle` and the build serves the file from your origin with a SHA-384 `integrity` (see [Bundling](/scripts#bundle-a-script-into-your-build)). With the script bundled, its collection requests go to `/_hamur/scripts/p/ga` on your origin, which forwards them to `https://www.google-analytics.com` with the privacy flags applied; see [The privacy proxy](/scripts#the-privacy-proxy).

Every key is checked when the config loads and again in `useScriptGoogleAnalytics`: a wrong value stops the build with a message that starts with `scripts.registry.googleAnalytics`. The registry list is on the [registry](/scripts/registry) page, and the shared options are in [Scripts](/scripts).
