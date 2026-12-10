/**
 * The divergences of Hotkeys, VisuallyHidden, SkipNavLink, Presence, LiveAnnouncer, Clipboard,
 * FocusTrap, Composite and QrCode (BN-704, the utilities), by the reasons of `divergences.ts`. A
 * name is a fragment of the full test name.
 */

/** The element is the part's custom element (`<hamur-clipboard>`), not an element of the slot's tag (`customElementRef`). */
const customElementRef = [
  '<AgentAvatar /> > Root > renders a div with role="img" named by the agent and its state',
  '<AgentAvatar /> > Face > renders a canvas hidden from assistive technology',
  '<Clipboard /> > Value > renders a span with no role and no ARIA, holding the value',
  '<Clipboard /> > markup > renders the Indicator as an aria-hidden span',
  '<Clipboard /> > markup > renders the Root as a div with no role and no ARIA',
  '<Clipboard /> > markup > renders the status region as the Root’s last child: a polite, atomic status, empty',
  '<Composite.Item /> > markup > renders a div with tabindex 0 on the first item and -1 on the others',
  '<Composite.Root /> > markup > renders a div with no role, tabindex, aria-orientation or aria-activedescendant (both)',
  '<Composite.Root /> > markup > renders a div with no role, tabindex, aria-orientation or aria-activedescendant (horizontal)',
  '<Composite.Root /> > markup > renders a div with no role, tabindex, aria-orientation or aria-activedescendant (vertical)',
  '<FocusTrap /> > markup > renders a div with no role, no aria-modal, no aria-hidden and no name',
  '<LiveAnnouncer /> > markup > renders a div that holds the two regions and nothing else',
  '<LiveAnnouncer /> > markup > renders the assertive region as a div with alert, aria-live, aria-atomic and data-slot, empty',
  '<LiveAnnouncer /> > markup > renders the polite region as a div with status, aria-live, aria-atomic and data-slot, empty',
  '<Presence /> > with the frames under the test > markup > renders a div with data-open, data-slot and the children, with no role, ARIA or tabindex',
  '<QrCode /> > markup > renders the Overlay as an aria-hidden div with no inline style, holding its children',
  '<QrCode /> > markup > renders the Root as a div with no role and no ARIA',
  '<VisuallyHidden /> > markup > renders a span with its children',
]

/** A part has no `render` prop (`noRender`): the tests that render a part or a field through one, and the Composite tests whose items are native fields rendered through it. */
const noRender = [
  '<Clipboard /> > data attributes and state > renders the Indicator’s content from the state through render',
  "<Clipboard /> > the Trigger's name > ignores the text inside the aria-hidden Indicator",
  '<Composite.Item /> > disabled items > skips a natively disabled item even when disabledIndices leaves it out',
  '<Composite.Item /> > disabled items > skips an item rendered with the native disabled attribute',
  '<Composite.Item /> > markup > renders the element render gives, keeping the roving tabindex',
  '<Composite.Item /> > state and data attributes > passes disabled, focusable and orientation to a render function',
  '<Composite.Item /> > state and data attributes > writes aria-disabled and data-disabled, never the native disabled attribute',
  '<Composite.Root /> > fields > gives Home and End to the Root only from a filled field',
  '<Composite.Root /> > fields > gives Home and End to the Root only from an empty field',
  '<Composite.Root /> > fields > keeps the key in a text input with Shift held or a selection',
  '<Composite.Root /> > fields > leaves a text input at the boundary in the key’s direction',
  '<Composite.Root /> > fields > leaves a textarea at the boundary in the key’s direction',
  '<Composite.Root /> > fields > leaves every arrow and Home and End to an input of type date',
  '<Composite.Root /> > fields > leaves every arrow and Home and End to an input of type datetime-local',
  '<Composite.Root /> > fields > leaves every arrow and Home and End to an input of type email',
  '<Composite.Root /> > fields > leaves every arrow and Home and End to an input of type month',
  '<Composite.Root /> > fields > leaves every arrow and Home and End to an input of type number',
  '<Composite.Root /> > fields > leaves every arrow and Home and End to an input of type range',
  '<Composite.Root /> > fields > leaves every arrow and Home and End to an input of type time',
  '<Composite.Root /> > fields > leaves every arrow and Home and End to an input of type week',
  '<Composite.Root /> > fields > lets the arrows move the caret inside a text input',
  '<Composite.Root /> > fields > lets the arrows move the caret inside a textarea',
  '<Composite.Root /> > fields > moves the group from a text input that is aria-disabled',
  '<Composite.Root /> > fields > moves the group from an input of type button',
  '<Composite.Root /> > fields > moves the group from an input of type checkbox',
  '<Composite.Root /> > fields > moves the group from an input of type color',
  '<Composite.Root /> > fields > moves the group from an input of type radio',
  '<Composite.Root /> > fields > selects the text of a text field that receives focus',
  '<Composite.Root /> > markup > passes the orientation to a className function and a render function',
  '<Composite.Root /> > markup > renders the element render gives and applies className and style',
  '<Composite.Root /> > order and prop: onMapChange > does not loop under a render element whose ref changes every render',
  '<Composite.Root cols /> > leaves the arrows to a text field cell with the caret inside its text',
  '<Composite.Root typeahead /> > ignores letters typed in a text input inside the Root',
  '<LiveAnnouncer /> > markup > renders another element through render and keeps the regions and the style',
  '<Presence /> > with the frames under the test > markup > renders the element that render gives',
  '<QrCode /> > download > follows the Button rules with nativeButton false',
  '<SkipNavLink /> > markup > renders another link element through render and keeps the href and the style',
  '<VisuallyHidden /> > accessible names > leaves the part itself in the accessibility tree',
  '<VisuallyHidden /> > accessible names > names a heading from the hidden text',
  '<VisuallyHidden /> > markup > renders a heading through render',
  '<VisuallyHidden /> > markup > renders a label through render',
  '<VisuallyHidden /> > markup > renders an input through render and keeps the style',
]

/** The adapter has no `renderToString` (`serverRendering`): the server side is the web column of `scripts/ui/ssr-html/ssr-html.ts`. */
const serverRendering = [
  '<AgentAvatar /> > server rendering > renders the Root, the Face and the empty status region',
  '<AgentAvatar /> > server rendering > renders a decorative avatar without role and with a hidden region',
  '<Clipboard /> > server rendering > renders idle with the Trigger’s aria-label, an enabled Trigger and an empty region, reading no clipboard',
  '<Clipboard /> > server rendering > writes no aria-label on a Trigger with text',
  '<Composite.Root /> > server rendering > corrects an out-of-range default index after hydration',
  '<Composite.Root /> > server rendering > hydrates without a mismatch, a warning or an error, keeping the elements',
  '<Composite.Root /> > server rendering > renders tabindex -1 on a skipped item at the default index on the server',
  '<Composite.Root /> > server rendering > renders tabindex 0 on the item at defaultHighlightedIndex on the server',
  '<Composite.Root /> > server rendering > renders tabindex 0 on the item at highlightedIndex on the server',
  '<FocusTrap /> > server rendering > focuses and marks after hydration',
  '<FocusTrap /> > server rendering > renders no guard, tabindex or data-active when inactive',
  '<FocusTrap /> > server rendering > renders the region with tabindex, data-active and the guards when active, and nothing focused or marked',
  '<LiveAnnouncer /> > server rendering > announces through the part it hydrated',
  '<LiveAnnouncer /> > server rendering > hydrates without a warning or an error and keeps the attributes',
  '<LiveAnnouncer /> > server rendering > renders on the client the markup the server wrote',
  '<LiveAnnouncer /> > server rendering > writes the container with the nine hidden declarations and the two empty regions',
  '<Presence /> > with the frames under the test > server > exits and then enters with a starting style after it hydrated',
  '<Presence /> > with the frames under the test > server > hydrates a hidden kept-mounted part as it was',
  '<Presence /> > with the frames under the test > server > hydrates a present part without a starting style, a completion, a warning or an error',
  '<Presence /> > with the frames under the test > server > writes a kept-mounted part that is not present on the server as the client settles it, with no starting style',
  '<Presence /> > with the frames under the test > server > writes a part that is not present on the server as the client settles it, with no starting style',
  '<Presence /> > with the frames under the test > server > writes a present part on the server as the client settles it, with no starting style',
  '<QrCode /> > markup > writes xmlns on the Frame',
  '<QrCode /> > server rendering > hydrates without an error or a warning, keeping the Frame and its path',
  '<QrCode /> > server rendering > renders an overflowing value on the server without throwing',
  '<QrCode /> > server rendering > renders the full path, the name and the CSS variables on the server',
  '<QrCode /> > server rendering > writes no aria-label on a DownloadTrigger with text',
  '<SkipNavLink /> > hydration > is revealed at mount when it is already focused at hydration',
  '<SkipNavLink /> > hydration > stays hidden after hydration when it is not focused',
  '<SkipNavLink /> > server rendering > hydrates without a warning or an error and keeps the attributes',
  '<SkipNavLink /> > server rendering > writes the href and the nine hidden declarations and no data-revealed on the server',
  '<VisuallyHidden /> > server rendering > hydrates without a warning or an error and keeps the attributes',
  '<VisuallyHidden /> > server rendering > writes the style attribute with the nine declarations on the server',
]

/** A part has no `className` or `style` function of its state (`noStateCallback`): its data attributes carry the state. */
const noStateCallback = [
  '<Clipboard /> > data attributes and state > passes the status and disabled to every part’s className function',
  '<Composite.Item /> > state and data attributes > passes the state to a className function',
  '<FocusTrap /> > markup > passes the state { active, modal } to className and style functions',
  '<LiveAnnouncer /> > hidden style > calls the className and style functions with an empty state',
  '<Presence /> > with the frames under the test > markup > gives className and style the state of each stage',
  '<QrCode /> > data attributes and state > counts the quiet zone in moduleCount',
  '<QrCode /> > data attributes and state > gives every part the version, the level used, the module count and overflow',
  '<QrCode /> > overflow > reports a null version, the requested level and the module count in the state',
  '<SkipNavLink /> > hidden style > calls the className and style functions with revealed false',
  '<SkipNavLink /> > reveal > passes revealed true to the className and style functions while revealed',
  '<VisuallyHidden /> > style > calls the className and style functions with an empty state',
]

/** The part owns the attributes it writes (`partOwnsRole`): the hidden style's declarations follow the author's and win over them, and FocusTrap writes its own `tabindex`. */
const partOwnsRole = [
  '<FocusTrap /> > markup > keeps a tabIndex the app passes',
  '<LiveAnnouncer /> > hidden style > adds the app style after the hidden declarations',
  '<LiveAnnouncer /> > hidden style > lets the app style override one declaration and keeps the rest',
  '<SkipNavLink /> > hidden style > adds the app style after the hidden declarations',
  '<SkipNavLink /> > hidden style > lets the app style override one declaration and keeps the rest',
  '<VisuallyHidden /> > style > adds the app style declarations to the hidden style',
  '<VisuallyHidden /> > style > lets the app style override one declaration and keeps the rest',
]

/** An absent part keeps its element, `hidden` (`absentPartKeepsElement`): Presence keeps its element when not present, FocusTrap keeps its guards (`hidden`) as first and last children, and a Menu's portal element is in the document before it opens, so a modal trap marks it inert. */
const absentPartKeepsElement = [
  '<FocusTrap /> > markup > renders the guards as the first and last children while active, and none while inactive',
  '<FocusTrap /> > popups inside > leaves a Menu portalled from inside a modal trap alone, and returns its focus inside',
  '<Presence /> > with the frames under the test > enter > shows the element in one commit when present turns true',
  '<Presence /> > with the frames under the test > exit > enters and exits again after each change',
  '<Presence /> > with the frames under the test > exit > keeps the element until a frame has passed',
  '<Presence /> > with the frames under the test > exit > writes the closed, ending and inert state in one commit, then removes the element',
  '<Presence /> > with the frames under the test > nested > exits an inner part that turns false on its own and leaves the outer one',
  '<Presence /> > with the frames under the test > nested > removes the inner part with the outer one and never completes it',
  '<Presence /> > with the frames under the test > reversal > completes only the final direction after several changes in one frame',
  '<Presence /> > with the frames under the test > reversal > never completes an enter that an exit cancels after its starting style is gone',
  '<Presence /> > with the frames under the test > reversal > starts the exit when present turns false during the enter: only false completes',
  '<Presence /> > with the frames under the test > when not present > renders nothing, not even the children',
]

/** The author's listeners run before the part's handling, which listens on the root node (`authorListenersFirst`): a test's click or key listener on the document or an ancestor sees the click before the write or the download, and a key the Root stops has reached the ancestor already. */
const authorListenersFirst = [
  '<Clipboard /> > failures > fails with unsupported and no error without navigator.clipboard, known in the click',
  '<Clipboard /> > failures > fails with unsupported and no error without navigator.clipboard.writeText, known in the click',
  '<Clipboard /> > writing > writes a promise value through write with one ClipboardItem created in the click, its text/plain a Blob of the text',
  '<Clipboard /> > writing > writes the exact text once, in the click, keeping spaces, a U+3000 and a newline',
  '<Clipboard /> > writing > writes the string of a value function, called in the click once per press and not on render',
  '<Composite.Root /> > prop: stopEventPropagation > stops a key the Root handles and lets an unhandled one reach an ancestor',
  '<QrCode /> > download > downloads in the click itself',
]

/** `disabled` is the Root's option attribute (`disabledIsOption`): jest-dom reads an ancestor with `disabled` as disabling the input inside. */
const disabledIsOption = [
  '<Clipboard /> > Input > ignores a native copy while disabled, and stays focusable, read-only and not disabled',
]

/** A part outside its root waits for one instead of throwing (`partWaitsForRoot`). */
const partWaitsForRoot = ['<Composite.Item /> > outside a Root > throws the missing-context error']

/** A controlled key has no controlled mode (`noControlledMode`): FocusTrap turns inactive on Escape although the app does not write `active` back. */
const noControlledMode = [
  '<FocusTrap /> > controlled > calls onActiveChange on Escape and stays active until the app changes active',
]

/**
 * The adapter runs a component's effects once the whole tree is in the document, as React does
 * (Hotkeys' `control` is found by a query in one). A web root mounts when it connects, before any
 * effect of the tree runs, so a request a child makes in its layout effect finds the root mounted,
 * where React runs the child's effect before the root's own.
 */
const rootMountsOnConnect = [
  '<Menu.Root /> > open change requests > ignores a request made before the root has mounted',
]

export const utilitiesDivergences: string[] = [
  ...customElementRef,
  ...noRender,
  ...serverRendering,
  ...noStateCallback,
  ...partOwnsRole,
  ...absentPartKeepsElement,
  ...authorListenersFirst,
  ...disabledIsOption,
  ...partWaitsForRoot,
  ...noControlledMode,
  ...rootMountsOnConnect,
]

/** Failures of a browser run only: Presence's real animations and Composite's real keys run only there. */
export const utilitiesBrowserDivergences: string[] = [
  // [noRender]
  '<Composite.Root /> > fields with real keys > leaves all four arrows to an input of type date',
  // [noRender]
  '<Composite.Root /> > fields with real keys > leaves all four arrows to an input of type email',
  // [noRender]
  '<Composite.Root /> > fields with real keys > leaves all four arrows to an input of type number',
  // [noRender]
  '<Composite.Root /> > fields with real keys > leaves all four arrows to an input of type range',
  // [noRender]
  '<Composite.Root /> > fields with real keys > selects the text of a field an arrow key moves to, and a click places the caret',
  // [absentPartKeepsElement]
  '<FocusTrap /> > Escape > closes a Menu opened from inside on Escape and leaves the trap active',
  // [serverRendering]
  '<Presence /> > with real animations > does not start a transition for markup that was hydrated',
  // [absentPartKeepsElement]
  '<Presence /> > with real animations > ends an exit after one frame when the element is not rendered',
  // [absentPartKeepsElement]
  '<Presence /> > with real animations > enters with a CSS transition that starts after the starting style is gone, then completes once',
  // [absentPartKeepsElement]
  '<Presence /> > with real animations > exits from where an enter is when present turns false: only false completes',
  // [absentPartKeepsElement]
  '<Presence /> > with real animations > is not held by a long transition on a descendant',
  // [absentPartKeepsElement]
  '<Presence /> > with real animations > is not held by an infinite animation on the element',
  // [absentPartKeepsElement]
  '<Presence /> > with real animations > waits for a CSS transition on exit, then removes the element before the next paint',
  // [absentPartKeepsElement]
  '<Presence /> > with real animations > waits for a Web Animation the app starts when the exit begins',
  // [absentPartKeepsElement]
  '<Presence /> > with real animations > waits for a keyframe animation on data-closed on exit',
  // [absentPartKeepsElement]
  '<Presence /> > with real animations > waits for the animation that replaces the one running when the exit began',
  // [noRender]
  '<VisuallyHidden /> > focus > does not scroll the page when a native control inside is focused',
]
