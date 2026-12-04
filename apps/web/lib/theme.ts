export const THEME_KEY = "docs-theme"

/** Runs in `<head>` before the first paint: the reader's stored choice, else the system's scheme, on `html[data-theme]`. */
export const THEME_SCRIPT = `(function(){var t;try{t=localStorage.getItem('${THEME_KEY}')}catch(e){}if(t!=='light'&&t!=='dark'){try{t=matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'}catch(e){t='light'}}document.documentElement.dataset.theme=t})()`
