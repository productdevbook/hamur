<p align="center">
  <a href="https://hamur.dev"><img src="https://hamur.dev/favicon.svg" width="56" height="56" alt="Hamur" /></a>
</p>

<h1 align="center">Hamur</h1>

<p align="center">
  Headless UI components and a full-stack web framework.<br />
  Each is one core with a thin layer for every UI library.
</p>

<p align="center">
  <a href="https://hamur.dev"><b>UI</b></a> &nbsp;·&nbsp;
  <a href="https://server.hamur.dev"><b>Server</b></a> &nbsp;·&nbsp;
  <a href="https://showcase.hamur.dev"><b>Showcase</b></a> &nbsp;·&nbsp;
  <a href="https://discord.hamur.dev"><b>Discord</b></a> &nbsp;·&nbsp;
  <a href="https://x.com/hamurdev"><b>X</b></a> &nbsp;·&nbsp;
  <a href="https://github.com/sponsors/productdevbook"><b>Sponsor</b></a>
</p>

&nbsp;

### UI &nbsp;·&nbsp; [hamur.dev](https://hamur.dev)

Focus, keyboard, ARIA and state written once, below the framework, with a thin adapter for React, Vue, Svelte, Angular and Solid, and Web Components for plain HTML. No styles. Every adapter runs the same behavior tests, and [Compare](https://hamur.dev/compare) shows all of them side by side.

<p>
  <a href="https://www.npmjs.com/package/@hamur/ui-react"><img alt="npm version" src="https://img.shields.io/npm/v/@hamur/ui-react?label=npm&style=flat&labelColor=161616&color=e8590c" /></a>
  <a href="https://www.npmjs.com/package/@hamur/ui-react"><img alt="npm downloads" src="https://img.shields.io/npm/dm/@hamur/ui-react?label=downloads&style=flat&labelColor=161616&color=e8590c" /></a>
</p>

```sh
npm i @hamur/ui-react
```

Or `@hamur/ui-vue`, `@hamur/ui-svelte`, `@hamur/ui-angular`, `@hamur/ui-solid` or `@hamur/ui-web`.

### Server &nbsp;·&nbsp; [server.hamur.dev](https://server.hamur.dev)

<p>
  <a href="https://www.npmjs.com/package/hamur"><img alt="npm version" src="https://img.shields.io/npm/v/hamur?label=npm&style=flat&labelColor=161616&color=e8590c" /></a>
  <a href="https://www.npmjs.com/package/hamur"><img alt="npm downloads" src="https://img.shields.io/npm/dm/hamur?label=downloads&style=flat&labelColor=161616&color=e8590c" /></a>
  <a href="https://github.com/productdevbook/hamur/stargazers"><img alt="GitHub stars" src="https://img.shields.io/github/stars/productdevbook/hamur?label=stars&style=flat&labelColor=161616&color=e8590c" /></a>
  <a href="https://github.com/productdevbook/hamur/blob/main/LICENSE"><img alt="License" src="https://img.shields.io/npm/l/hamur?label=license&style=flat&labelColor=161616&color=e8590c" /></a>
  <a href="https://discord.hamur.dev"><img alt="Discord" src="https://img.shields.io/badge/Discord-join-e8590c?style=flat&labelColor=161616" /></a>
</p>

A full-stack web framework for Bun, for React, Vue, Preact, Svelte, Solid, Angular, Qwik and plain HTML: file routing, data loading, server handlers, head and SEO, with zero runtime dependencies. It deploys to Bun, Node, Cloudflare Workers or a static host. See what people build with it on the [Showcase](https://showcase.hamur.dev).

Claude Code and Codex can move your app to Hamur, answer questions about it, clean the app up after the move and report a bug:

```sh
# Claude Code, then /hamur:migrate
claude plugin marketplace add productdevbook/hamur
claude plugin install hamur@hamur

# Codex, then $hamur:migrate
codex plugin marketplace add productdevbook/hamur
codex plugin add hamur@hamur
```

<sub>Built in public. Follow along on <a href="https://x.com/hamurdev">X</a> and <a href="https://bsky.app/profile/productdevbook.com">Bluesky</a>.</sub>

&nbsp;

### Sponsors

<p>
  <a href="https://github.com/planmanager"><img src="https://github.com/planmanager.png?size=96" width="48" height="48" alt="PLANFRED GmbH" title="PLANFRED GmbH" /></a>
  <a href="https://github.com/hudgeon"><img src="https://github.com/hudgeon.png?size=96" width="48" height="48" alt="Doug Hudgeon" title="Doug Hudgeon" /></a>
  <a href="https://github.com/MatthiasZepper"><img src="https://github.com/MatthiasZepper.png?size=96" width="48" height="48" alt="Matthias Zepper" title="Matthias Zepper" /></a>
  <a href="https://github.com/jasonvanguard"><img src="https://github.com/jasonvanguard.png?size=96" width="48" height="48" alt="Jason Poulin" title="Jason Poulin" /></a>
  <a href="https://github.com/smtplabs"><img src="https://github.com/smtplabs.png?size=96" width="48" height="48" alt="SMTP Labs" title="SMTP Labs" /></a>
  <a href="https://github.com/ddloophq"><img src="https://github.com/ddloophq.png?size=96" width="48" height="48" alt="DDLoop HQ" title="DDLoop HQ" /></a>
</p>

Hamur is full-time work, built in the open. If your team uses it or plans to, **[sponsor on GitHub →](https://github.com/sponsors/productdevbook)**

<a href="https://namespace.so/github-actions/?utm_source=oss&utm_campaign=hamur"><img alt="CI powered by Namespace" src="https://namespace.so/oss/badge.svg" height="28" /></a>

&nbsp;

### Inspired by

- [Nuxt](https://nuxt.com), for how a full-stack framework should feel: file routing, data loading, modules.
- [Nitro](https://github.com/nitrojs/nitro), for one server that deploys anywhere.
- [Base UI](https://base-ui.com), for headless components done right.

Thank you to everyone who builds them.

---

<sub>The UI behavior is ported from <a href="https://github.com/mui/base-ui">Base UI</a> by the MUI team, and its test suite is what every adapter is checked against. Not affiliated with MUI. &nbsp;·&nbsp; MIT</sub>
