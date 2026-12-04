# `plausibleAnalytics`

The `plausibleAnalytics` registry script. It loads `https://plausible.io/js/script.js` for the input of the example. Call `useScriptPlausibleAnalytics(input, options?)` from `@hamur/scripts/<library>` in a component, or list it under `scripts.registry.plausibleAnalytics` to load it on every page.

| | |
|---|---|
| Config key | `scripts.registry.plausibleAnalytics` |
| Function | `useScriptPlausibleAnalytics` of `@hamur/scripts/<library>` |
| Input keys | `domain` (required), `extensions`, `apiHost` |
| Default trigger | `client` |
| Script | `https://plausible.io/js/script.js` |
| Hosts | `plausible.io` |
| Bundle | yes: `scripts.bundle: ["plausibleAnalytics"]` |
| Collection proxy | yes: `/_hamur/scripts/p/plausible`; flags on by default: none |
| Consent | none |

## Example

@include samples/scripts/registry/plausible-analytics.ts

It loads after the app mounted and the first idle callback. List `plausibleAnalytics` in `scripts.bundle` and the build serves the file from your origin with a SHA-384 `integrity` (see [Bundling](/scripts#bundle-a-script-into-your-build)). With the script bundled, its collection requests go to `/_hamur/scripts/p/plausible` on your origin, which forwards them to `https://plausible.io` with the privacy flags applied; see [The privacy proxy](/scripts#the-privacy-proxy).

Every key is checked when the config loads and again in `useScriptPlausibleAnalytics`: a wrong value stops the build with a message that starts with `scripts.registry.plausibleAnalytics`. The registry list is on the [registry](/scripts/registry) page, and the shared options are in [Scripts](/scripts).
