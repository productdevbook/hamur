# Security policy

## Reporting a vulnerability

Report vulnerabilities privately through GitHub: open the repository's **Security** tab and choose **Report a vulnerability**
(<https://github.com/productdevbook/hamur/security/advisories/new>). Do not open a public issue or pull request for a
vulnerability.

You get a first answer within 72 hours. We then agree on a fix and a disclosure date with you in the advisory, and credit you
in the release notes if you want.

## Supported versions

Until 1.0 only the latest `0.x` release gets fixes. Every package is released with `hamur`'s version, and a version number promises what the
[Releases](https://github.com/productdevbook/hamur/blob/main/apps/web/content/16.5-releases.md) page says.

| Version                                                      | Gets                     | Until                                  |
| ------------------------------------------------------------ | ------------------------ | -------------------------------------- |
| Latest 1.x minor                                             | Fixes and security fixes | The next minor, or 2.0                 |
| Last 1.x minor, once 2.0 exists                              | Security fixes           | 6 months after the release date of 2.0 |
| Older minors of a supported major; every 0.x once 1.0 exists | None                     | –                                      |

| Runtime or platform              | Status                                               |
| -------------------------------- | ---------------------------------------------------- |
| Bun ≥ 1.5.0                      | Dev, build, run                                      |
| Node ≥ 26                        | Run (from 1.0 a Node LTS is dropped only in a major) |
| Cloudflare Workers, static hosts | Run                                                  |
| Linux, macOS                     | Supported, required in CI                            |
| Windows                          | Dev supported, CI best effort                        |

The latest minor of the current major gets fixes. When 2.0 ships, the last 1.x minor gets security fixes, and nothing else, for 6
months. From 1.0 a runtime minimum, Bun or Node, rises only in a major; below 1.0 it rises in a minor. Windows is a best-effort
platform: `hamur dev` and `hamur build` are supported there, and a Windows-only CI failure does not block a release.

## Scope

In scope: `hamur`, `create-hamur`, the adapters (`@hamur/adapter-react`, `@hamur/adapter-vue`, `@hamur/adapter-preact`,
`@hamur/adapter-svelte`, `@hamur/adapter-solid`, `@hamur/adapter-angular`, `@hamur/adapter-html`) and the modules `@hamur/alpine`,
`@hamur/auth`, `@hamur/blob`, `@hamur/cms`, `@hamur/content`, `@hamur/css`, `@hamur/db`, `@hamur/devtools`, `@hamur/fonts`, `@hamur/fumadocs`,
`@hamur/i18n`, `@hamur/icon`, `@hamur/image`, `@hamur/mail`, `@hamur/notifications`, `@hamur/og-image`, `@hamur/polar`, `@hamur/pwa`, `@hamur/scripts`,
`@hamur/seo`, `@hamur/starters`, `@hamur/tailwind`, `@hamur/test-utils` and `@hamur/vite-compat`.

Out of scope: `apps/playground/`, `examples/`, `tests/fixtures/` and `apps/web/`.

### What Hamur trusts

The app's code and config, its modules and its dependencies are trusted. They run with the app's rights, with no sandbox, in the
build, in `hamur dev` and on the server, as they do under any build tool. A report about a module or a dependency that is not listed
above is in scope only when Hamur hands it something it should not have, such as another user's request or a secret it did not ask
for.

Preview packages are out of scope. A pull request publishes one, also a pull request from a fork, and it is code nobody has
reviewed until it is merged
([Preview packages](https://github.com/productdevbook/hamur/blob/main/apps/web/content/16.5-releases.md#preview-packages)).
