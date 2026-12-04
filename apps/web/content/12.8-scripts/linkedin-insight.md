# `linkedinInsight`

The `linkedinInsight` registry script. It loads `https://snap.licdn.com/li.lms-analytics/insight.min.js` for the input of the example. Call `useScriptLinkedinInsight(input, options?)` from `@hamur/scripts/<library>` in a component, or list it under `scripts.registry.linkedinInsight` to load it on every page.

| | |
|---|---|
| Config key | `scripts.registry.linkedinInsight` |
| Function | `useScriptLinkedinInsight` of `@hamur/scripts/<library>` |
| Input keys | `id` (required) |
| Default trigger | `client` |
| Script | `https://snap.licdn.com/li.lms-analytics/insight.min.js` |
| Hosts | `snap.licdn.com`, `px.ads.linkedin.com` |
| Bundle | no |
| Collection proxy | no |
| Consent | none |

## Example

@include samples/scripts/registry/linkedin-insight.ts

It loads after the app mounted and the first idle callback. The file is not bundled: it is served from the vendor's host. The script sends its own requests to the vendor.

Every key is checked when the config loads and again in `useScriptLinkedinInsight`: a wrong value stops the build with a message that starts with `scripts.registry.linkedinInsight`. The registry list is on the [registry](/scripts/registry) page, and the shared options are in [Scripts](/scripts).
