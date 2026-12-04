# `mixpanel`

The `mixpanel` registry script. It loads `https://cdn.mxpnl.com/libs/mixpanel-2-latest.min.js` for the input of the example. Call `useScriptMixpanel(input, options?)` from `@hamur/scripts/<library>` in a component, or list it under `scripts.registry.mixpanel` to load it on every page.

| | |
|---|---|
| Config key | `scripts.registry.mixpanel` |
| Function | `useScriptMixpanel` of `@hamur/scripts/<library>` |
| Input keys | `token` (required), `apiHost` |
| Default trigger | `client` |
| Script | `https://cdn.mxpnl.com/libs/mixpanel-2-latest.min.js` |
| Hosts | `cdn.mxpnl.com`, `api-js.mixpanel.com` |
| Bundle | yes: `scripts.bundle: ["mixpanel"]` |
| Collection proxy | yes: `/_hamur/scripts/p/mixpanel`; flags on by default: `ip`, `userAgent`, `language`, `screen`, `timezone`, `hardware` |
| Consent | none |

## Example

@include samples/scripts/registry/mixpanel.ts

It loads after the app mounted and the first idle callback. List `mixpanel` in `scripts.bundle` and the build serves the file from your origin with a SHA-384 `integrity` (see [Bundling](/scripts#bundle-a-script-into-your-build)). With the script bundled, its collection requests go to `/_hamur/scripts/p/mixpanel` on your origin, which forwards them to `https://api-js.mixpanel.com` with the privacy flags applied; see [The privacy proxy](/scripts#the-privacy-proxy).

Every key is checked when the config loads and again in `useScriptMixpanel`: a wrong value stops the build with a message that starts with `scripts.registry.mixpanel`. The registry list is on the [registry](/scripts/registry) page, and the shared options are in [Scripts](/scripts).
