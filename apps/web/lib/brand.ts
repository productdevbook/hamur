export const SOCIAL = {
  github: { url: "https://github.com/productdevbook", label: "github.com/productdevbook" },
  x: { url: "https://x.com/hamurdev", label: "@hamurdev" },
  discord: { url: "https://discord.hamur.dev", label: "discord.hamur.dev" },
  bluesky: { url: "https://bsky.app/profile/productdevbook.com", label: "@productdevbook.com" },
}

export const SPONSOR = {
  url: "https://github.com/sponsors/productdevbook",
  thanks: "They fund the work on GitHub. Thank you.",
}

const LOGO_WIDTH = 78.7
const LOGO_HEIGHT = 19

/** The mark and the word, as outlines in the color of the text around them. */
export const logo = (height: number): string =>
  `<svg class="ds-logo-art" width="${((LOGO_WIDTH / LOGO_HEIGHT) * height).toFixed(1)}" height="${height}" viewBox="0 0 ${LOGO_WIDTH} ${LOGO_HEIGHT}" aria-hidden="true"><g transform="translate(0.045 0) scale(0.864)"><path d="M2 19C2 10 7 3 15 3C23 3 28 10 28 19C24 20.3 20 20.8 15 20.8C10 20.8 6 20.3 2 19Z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M7 11C8.6 8.4 11 7 13.6 6.8" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/></g><g fill="currentColor" transform="translate(34 14.9) scale(0.15)"><path transform="translate(0 0)" d="M9.63 0l-.01-74.7h9.51v35.11l-1-.21q.96-4.11 3.25-6.86 2.29-2.76 5.81-4.09 3.53-1.34 7.9-1.34 5.86 0 9.68 2.36 3.81 2.35 5.7 6.46t1.89 9.32v33.95h-9.39v-31.77q0-5.65-2.6-8.71-2.57-3.08-7.96-3.08-4.14 0-7.14 1.59-2.99 1.58-4.57 4.47t-1.58 6.86v30.64Z"/><path transform="translate(59.6 0)" d="M26.22 1.17q-8.31 0-12.92-4.01-4.6-4.04-4.6-10.63 0-6.33 4.21-10.3t13.28-4.81l17.73-1.58v7.49l-17.19 1.47q-4.42.37-6.37 2.06-1.95 1.67-1.95 5.25 0 3.52 2.45 5.22 2.47 1.69 6.75 1.69 4.91 0 8.14-1.66 3.23-1.67 4.89-4.7 1.67-3.05 1.67-6.96v-12.7q0-3.55-1.06-5.88-1.05-2.34-3.48-3.51-2.43-1.19-6.43-1.19-4.14 0-6.48 1.03-2.33 1.03-3.34 2.89-1.02 1.86-1.3 4.36h-10.02q.3-4.73 2.49-8.53t6.72-6.03 11.84-2.23q6.98 0 11.53 2.06t6.74 6.23 2.18 10.39v33.41h-8.68l-.61-10.41h1.51q-.65 3.3-3.15 5.91-2.49 2.59-6.27 4.14-3.77 1.53-8.28 1.53Z"/><path transform="translate(119.2 0)" d="M3.7 0v-50.91h8.49l.31 11.29-.92-.1q.58-3.55 2.06-6.34 1.48-2.81 3.89-4.42t5.63-1.61q4.87 0 7.29 3.15 2.44 3.16 2.94 9.44h-.91q.58-3.77 2.13-6.58 1.56-2.81 4.16-4.4 2.6-1.61 6.03-1.61 6.48 0 9.23 3.9 2.77 3.89 2.77 10.99v37.2h-9.19v-35.2q0-4.02-1.36-6.21t-4.64-2.2q-3.13 0-4.97 2.66-1.83 2.64-1.83 7.48v33.47h-9.03v-35.2q0-3.78-1.41-6.1-1.4-2.31-4.68-2.31-2.1 0-3.64 1.17-1.55 1.16-2.36 3.41-.8 2.23-.8 5.56v33.47Z"/><path transform="translate(178.8 0)" d="M26.53 1.2q-8.76 0-13.34-4.86-4.56-4.86-4.56-12.92l-.01-34.33h9.51v32.71q0 5.36 2.46 8.08 2.47 2.7 7.94 2.7 4.56 0 7.61-1.71 3.06-1.71 4.64-4.87t1.58-7.5v-29.41h9.48v50.91h-8.68l-.39-12.31 1.37.58q-1.53 5.78-5.95 9.35-4.42 3.58-11.66 3.58Z"/><path transform="translate(238.4 0)" d="M7.8 0v-8.31h14.56l-2.75 2.75v-40.14l3.11 3.11h-14.92v-8.32h20.51l.39 14.41-1.67-.22q.53-4.26 2.77-7.72t5.84-5.54q3.63-2.11 8.31-2.11 3.41 0 6.16.31 2.76.3 4.3.8v8.73q-1.58-.48-4.57-.78-2.98-.31-6.31-.31-4.56 0-7.83 1.98t-4.98 5.2q-1.7 3.21-1.7 6.77v23.83l-2.77-2.75h18.05v8.31Z"/></g></svg>`
