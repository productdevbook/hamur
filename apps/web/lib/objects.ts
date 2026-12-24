/** The drawings of the site, each the body of a 64 by 64 SVG: `m-` a module, `p-` a part of an app, `o-` a kind of page. `--hole` is the colour behind the object. */
const OBJECTS = {
  "m-alpine":
    '<path d="M2 62L24 20L46 62Z" fill="#5b7fb8"/><path d="M24 20l8 15-8 5-7-5z" fill="#fff"/><path d="M24 62L44 30L62 62Z" fill="#2f5597"/><path d="M44 30l18 32H46z" fill="rgba(16,22,32,.17)"/>',
  "m-auth":
    '<circle cx="22" cy="24" r="17" fill="#f0a830"/><circle cx="22" cy="24" r="6" fill="var(--hole)"/><path d="M31 33l24 24-6 6-5-5-4 4-5-5 4-4-14-14z" fill="#f0a830"/><path d="M22 7a17 17 0 0 1 0 34 26 26 0 0 0 0-34z" fill="rgba(16,22,32,.17)"/>',
  "m-blob":
    '<path d="M8 20h48l-6 42H14z" fill="#3a78d8"/><path d="M44 20h12l-6 42H40z" fill="rgba(16,22,32,.17)"/><rect x="5" y="14" width="54" height="9" rx="3" fill="#6ea0ea"/><path d="M14 14a18 14 0 0 1 36 0" fill="none" stroke="#9aa9c2" stroke-width="4"/>',
  "m-cms":
    '<rect x="8" y="6" width="38" height="56" rx="3" fill="#dbe5f4"/><path d="M15 17h22M15 26h22M15 35h14" stroke="#7d92b5" stroke-width="4"/><path d="M52 22l8 8-24 24-11 4 3-12z" fill="#e4574c"/><path d="M28 46l8 8-11 4z" fill="#f6d7a7"/><path d="M56 26l4 4-24 24-4-4z" fill="rgba(16,22,32,.17)"/>',
  "m-content":
    '<path d="M10 4h32l12 12v46H10z" fill="#dbe5f4"/><path d="M42 4l12 12H42z" fill="#a9bbd8"/><rect x="16" y="24" width="32" height="18" rx="3" fill="#14213d"/><path d="M20 38v-9l4 5 4-5v9M37 28v8m-4-3l4 5 4-5" fill="none" stroke="#fff" stroke-width="2.6"/><path d="M16 50h26" stroke="#7d92b5" stroke-width="4"/>',
  "m-css":
    '<rect x="8" y="8" width="42" height="17" rx="4" fill="#2fa36b"/><path d="M40 8h6a4 4 0 0 1 4 4v9a4 4 0 0 1-4 4h-6z" fill="rgba(16,22,32,.17)"/><path d="M50 16h7v18H32v8" fill="none" stroke="#9aa9c2" stroke-width="4"/><rect x="27" y="40" width="10" height="22" rx="3" fill="#e4574c"/>',
  "m-db":
    '<path d="M8 14v38c0 6 11 10 24 10s24-4 24-10V14z" fill="#3a78d8"/><path d="M44 14h12v38c0 4-5 7-12 9z" fill="rgba(16,22,32,.17)"/><ellipse cx="32" cy="14" rx="24" ry="10" fill="#8db6f3"/><path d="M8 28c0 6 11 10 24 10s24-4 24-10M8 42c0 6 11 10 24 10s24-4 24-10" fill="none" stroke="#fff" stroke-width="3" opacity=".75"/>',
  "m-devtools":
    '<path d="M44 4a16 16 0 0 0-14 22L6 50a7 7 0 0 0 9 9l24-24A16 16 0 0 0 60 16l-9 8-9-2-2-9z" fill="#8a9bb8"/><path d="M60 16A16 16 0 0 1 39 35L15 59a7 7 0 0 1-6 2L37 32c9 2 18-5 23-16z" fill="rgba(16,22,32,.17)"/>',
  "m-fonts":
    '<rect x="6" y="10" width="52" height="52" rx="4" fill="#e4574c"/><path d="M48 10h6a4 4 0 0 1 4 4v44a4 4 0 0 1-4 4h-6z" fill="rgba(16,22,32,.17)"/><path d="M14 50l10-28h4l10 28M18 41h16" fill="none" stroke="#fff" stroke-width="5"/><circle cx="46" cy="43" r="6" fill="none" stroke="#fff" stroke-width="4"/><path d="M52 34v17" stroke="#fff" stroke-width="4"/>',
  "m-i18n":
    '<circle cx="32" cy="34" r="28" fill="#3a78d8"/><path d="M32 6a28 28 0 0 1 0 56 40 40 0 0 0 0-56z" fill="rgba(16,22,32,.17)"/><path d="M4 34h56M32 6c-16 16-16 40 0 56 16-16 16-40 0-56" fill="none" stroke="#fff" stroke-width="3"/>',
  "m-icon":
    '<rect x="5" y="9" width="25" height="25" rx="6" fill="#e4574c"/><circle cx="47" cy="21" r="13" fill="#2fa36b"/><path d="M17 38l13 24H4z" fill="#3a78d8"/><path d="M47 37l13 12-13 13-13-13z" fill="#f0a830"/>',
  "m-image":
    '<rect x="4" y="12" width="56" height="50" rx="3" fill="#8a5a34"/><rect x="10" y="18" width="44" height="38" fill="#bfe0f7"/><path d="M10 56V46l13-13 12 12 7-6 12 12v5z" fill="#2fa36b"/><circle cx="44" cy="27" r="5" fill="#f0a830"/><path d="M54 12h3a3 3 0 0 1 3 3v44a3 3 0 0 1-3 3h-3z" fill="rgba(16,22,32,.17)"/>',
  "m-mail":
    '<rect x="3" y="18" width="58" height="42" rx="4" fill="#dbe5f4"/><path d="M3 22l29 22 29-22v-1a4 4 0 0 0-4-3H7a4 4 0 0 0-4 3z" fill="#a9bbd8"/><path d="M50 18h7a4 4 0 0 1 4 4v34a4 4 0 0 1-4 4h-7z" fill="rgba(16,22,32,.17)"/>',
  "m-notifications":
    '<path d="M32 6c-13 0-18 10-18 22 0 12-6 16-8 24h52c-2-8-8-12-8-24C50 16 45 6 32 6z" fill="#f0a830"/><path d="M34 6c11 1 16 10 16 22 0 12 6 16 8 24H46c0-18 0-36-12-46z" fill="rgba(16,22,32,.17)"/><path d="M24 54h16a8 8 0 0 1-16 0z" fill="#8a5a34"/>',
  "m-og-image":
    '<rect x="3" y="12" width="58" height="50" rx="4" fill="#dbe5f4"/><path d="M3 16a4 4 0 0 1 4-4h50a4 4 0 0 1 4 4v24H3z" fill="#7c5cd6"/><path d="M12 32l9-10 8 8 6-5 10 9" fill="none" stroke="#fff" stroke-width="4"/><path d="M10 48h34M10 55h22" stroke="#7d92b5" stroke-width="4"/>',
  "m-polar":
    '<rect x="3" y="14" width="58" height="40" rx="5" fill="#3a78d8"/><path d="M3 22h58v9H3z" fill="#14213d"/><rect x="10" y="38" width="12" height="9" rx="2" fill="#f0a830"/><path d="M28 43h14" stroke="#bfe0f7" stroke-width="4"/><path d="M50 14h6a5 5 0 0 1 5 5v30a5 5 0 0 1-5 5h-6z" fill="rgba(16,22,32,.17)"/>',
  "m-pwa":
    '<rect x="15" y="4" width="34" height="58" rx="6" fill="#14213d"/><rect x="19" y="10" width="26" height="44" fill="#8db6f3"/><rect x="23" y="15" width="8" height="8" rx="2" fill="#e4574c"/><rect x="34" y="15" width="8" height="8" rx="2" fill="#2fa36b"/><rect x="23" y="27" width="8" height="8" rx="2" fill="#f0a830"/><path d="M41 4h2a6 6 0 0 1 6 6v46a6 6 0 0 1-6 6h-2z" fill="rgba(16,22,32,.17)"/>',
  "m-scripts":
    '<path d="M20 4v14M44 4v14" stroke="#9aa9c2" stroke-width="6"/><path d="M12 18h40v12c0 10-8 16-14 17H26c-6-1-14-7-14-17z" fill="#2fa36b"/><path d="M42 18h10v12c0 10-8 16-14 17 4-6 4-18 4-29z" fill="rgba(16,22,32,.17)"/><path d="M32 47v15" stroke="#14213d" stroke-width="6"/>',
  "m-seo":
    '<circle cx="27" cy="26" r="21" fill="#8a9bb8"/><circle cx="27" cy="26" r="14" fill="#d8ecfb"/><path d="M42 41l17 17" stroke="#e4574c" stroke-width="9" stroke-linecap="round"/><path d="M18 28l6 6 11-13" fill="none" stroke="#2fa36b" stroke-width="4.5"/>',
  "m-tailwind":
    '<g transform="rotate(-24 32 60)"><rect x="24" y="8" width="17" height="52" rx="3" fill="#7c5cd6"/></g><rect x="24" y="6" width="17" height="54" rx="3" fill="#3a78d8"/><g transform="rotate(24 32 60)"><rect x="24" y="8" width="17" height="52" rx="3" fill="#2bb3c0"/></g><circle cx="32" cy="55" r="3.5" fill="#fff"/>',
  "m-test-utils":
    '<path d="M22 6h20v42a10 10 0 0 1-20 0z" fill="#d8e6f6"/><path d="M22 30h20v18a10 10 0 0 1-20 0z" fill="#2fa36b"/><path d="M36 6h6v42c0 5-3 9-6 10z" fill="rgba(16,22,32,.17)"/><rect x="18" y="3" width="28" height="7" rx="3" fill="#8a9bb8"/><circle cx="29" cy="40" r="2.5" fill="#fff"/><circle cx="33" cy="48" r="2" fill="#fff"/>',
  "m-vite-compat":
    '<path d="M6 22h16a8 8 0 1 1 14 0h16v14a8 8 0 1 1 0 13v13H6z" fill="#7c5cd6"/><path d="M42 22h10v14a8 8 0 1 1 0 13v13H42z" fill="rgba(16,22,32,.17)"/>',
  "p-page":
    '<path d="M10 4h32l12 12v46H10z" fill="#3a78d8"/><path d="M42 4l12 12H42z" fill="#a9c8f7"/><path d="M27 29l-8 8 8 8M37 29l8 8-8 8" fill="none" stroke="#fff" stroke-width="4.5"/><path d="M46 16h8v46h-8z" fill="rgba(16,22,32,.17)"/>',
  "p-server":
    '<rect x="6" y="6" width="52" height="17" rx="3" fill="#3d5078"/><rect x="6" y="25.500" width="52" height="17" rx="3" fill="#3d5078"/><rect x="6" y="45" width="52" height="17" rx="3" fill="#3d5078"/><path d="M13 14.500h20M13 34h20M13 53.500h20" stroke="#a9bbd8" stroke-width="4"/><circle cx="49" cy="14.500" r="3" fill="#47c98a"/><circle cx="49" cy="34" r="3" fill="#47c98a"/><circle cx="49" cy="53.500" r="3" fill="#ffcb45"/>',
  "p-data":
    '<rect x="4" y="12" width="56" height="50" rx="3" fill="#dbe5f4"/><path d="M4 15a3 3 0 0 1 3-3h50a3 3 0 0 1 3 3v10H4z" fill="#2fa36b"/><path d="M4 37h56M4 49h56M23 25v37M42 25v37" stroke="#8ea3c6" stroke-width="2.600"/><path d="M52 12h5a3 3 0 0 1 3 3v44a3 3 0 0 1-3 3h-5z" fill="rgba(16,22,32,.17)"/>',
  "p-cache":
    '<rect x="18" y="4" width="40" height="46" rx="3" fill="#8db6f3"/><rect x="12" y="10" width="40" height="46" rx="3" fill="#5f95e8"/><rect x="6" y="16" width="40" height="46" rx="3" fill="#dbe5f4"/><path d="M13 27h26M13 36h26M13 45h15" stroke="#7d92b5" stroke-width="4"/>',
  "p-storage":
    '<rect x="6" y="8" width="52" height="54" rx="3" fill="#b9794a"/><path d="M48 8h7a3 3 0 0 1 3 3v48a3 3 0 0 1-3 3h-7z" fill="rgba(16,22,32,.17)"/><path d="M11 14h42v13H11zM11 31h42v11H11zM11 46h42v11H11z" fill="#d99a66"/><path d="M27 21h10M27 37h10M27 52h10" stroke="#5e3a20" stroke-width="4" stroke-linecap="round"/>',
  "p-tasks":
    '<circle cx="32" cy="34" r="28" fill="#e4574c"/><circle cx="32" cy="34" r="21" fill="#fff"/><path d="M32 20v15l10 6" fill="none" stroke="#14213d" stroke-width="4.500" stroke-linecap="round"/><path d="M32 6a28 28 0 0 1 0 56v-7a21 21 0 0 0 0-42z" fill="rgba(16,22,32,.17)"/>',
  "p-realtime":
    '<path d="M4 8h38v26H20L10 43v-9H4z" fill="#3a78d8"/><path d="M60 26H26v24h20l9 9v-9h5z" fill="#2fa36b"/><path d="M33 34h20M33 42h12" stroke="#fff" stroke-width="3.500"/><path d="M11 17h22" stroke="#fff" stroke-width="3.500"/>',
  "p-island":
    '<path d="M4 54c8-14 48-14 56 0z" fill="#f0c878"/><rect x="2" y="53" width="60" height="9" rx="4" fill="#3a78d8"/><path d="M30 46c0-14 2-22 6-28" fill="none" stroke="#8a5a34" stroke-width="5"/><path d="M36 18C28 8 18 10 14 18c8-3 15-3 22 0zM36 18c10-9 19-6 22 3-7-4-14-5-22-3zM36 18c-7 4-9 11-7 17 2-7 4-12 7-17zM36 18c5 4 8 10 6 16-2-6-4-11-6-16z" fill="#2fa36b"/>',
  "p-deploy":
    '<path d="M4 16a4 4 0 0 1 4-4h16l6 7h26a4 4 0 0 1 4 4v35a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4z" fill="#d98a1d"/><path d="M4 27h56v31a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4z" fill="#f5b542"/><path d="M32 55V37m-9 8l9-9 9 9" fill="none" stroke="#14213d" stroke-width="5"/>',
  "p-move":
    '<rect x="2" y="16" width="38" height="36" rx="3" fill="#dbe5f4"/><path d="M40 26h12l10 13v13H40z" fill="#e4574c"/><path d="M45 31h6l6 8H45z" fill="#cfe6fa"/><path d="M12 34h18m-7-8l8 8-8 8" fill="none" stroke="#3a78d8" stroke-width="4.500"/><circle cx="15" cy="54" r="8" fill="#14213d"/><circle cx="49" cy="54" r="8" fill="#14213d"/><circle cx="15" cy="54" r="3" fill="#a9bbd8"/><circle cx="49" cy="54" r="3" fill="#a9bbd8"/>',
  "o-api":
    '<path d="M8 6h48v56H8z" fill="#3a78d8"/><path d="M46 6h10v56H46z" fill="rgba(16,22,32,.17)"/><path d="M26 22c-6 0-3 11-9 12 6 1 3 12 9 12M38 22c6 0 3 11 9 12-6 1-3 12-9 12" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"/>',
  "o-recipe":
    '<path d="M4 20h56v42H4z" fill="#c9574c"/><path d="M12 8h34v34H12z" fill="#fff"/><path d="M18 2h34v36H18z" fill="#dbe5f4"/><path d="M25 11h20M25 19h20M25 27h12" stroke="#7d92b5" stroke-width="3.500"/><path d="M4 32h56v30H4z" fill="#e4574c"/><path d="M48 32h12v30H48z" fill="rgba(16,22,32,.17)"/><path d="M22 42h20v8H22z" fill="#fff"/>',
  "o-err":
    '<path d="M12 62V28a20 20 0 0 1 40 0v34z" fill="#e4574c"/><path d="M42 11a20 20 0 0 1 10 17v34H42z" fill="rgba(16,22,32,.17)"/><path d="M6 54h52v8H6z" fill="#3b4f7c"/><path d="M32 22v16" stroke="#fff" stroke-width="6" stroke-linecap="round"/><circle cx="32" cy="47" r="3.500" fill="#fff"/>',
  "o-tag":
    '<path d="M8 62V24L32 4l24 20v38z" fill="#2fa36b"/><path d="M46 16l10 8v38H46z" fill="rgba(16,22,32,.17)"/><circle cx="32" cy="20" r="5" fill="var(--wall)"/><path d="M18 36h28M18 46h28M18 55h16" stroke="#fff" stroke-width="4"/>',
  "o-book":
    '<path d="M4 14h12v48H4z" fill="#e4574c"/><path d="M18 6h14v56H18z" fill="#2f5597"/><path d="M34 18h10v44H34z" fill="#dbe5f4"/><path d="M45 17l11-3 8 46-11 2z" fill="#2fa36b"/><path d="M12 14h4v48h-4zM27 6h5v56h-5zM40 18h4v44h-4z" fill="rgba(16,22,32,.17)"/><path d="M4 22h12M18 16h14M34 27h10" stroke="#fff" stroke-width="3"/>',
}

export type ObjectName = keyof typeof OBJECTS

export const object = (name: ObjectName): string => `<svg viewBox="0 0 64 64" aria-hidden="true">${OBJECTS[name]}</svg>`

export const moduleDrawing = (name: string): ObjectName =>
  (`m-${name}` in OBJECTS ? `m-${name}` : "p-page") as ObjectName

export const moduleObject = (name: string): string => object(moduleDrawing(name))
