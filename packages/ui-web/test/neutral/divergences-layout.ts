/**
 * The divergences of Splitter, FloatingPanel, Carousel, Marquee, Tour, MediaPlayer and Sticky
 * (the layout family), by the reasons of `divergences.ts`. A name is a fragment of the full test name.
 */

/** A part has no `render` prop (`noRender` in `divergences.ts`): the conformance suite's `render` tests, and the Marquee and MediaPlayer tests that render a part as a `<ul>` or an `<audio>` through one. */
const noRender = [
  '<Marquee /> > data attributes and state > passes the state to every part’s className function',
  '<Marquee /> > data attributes and state > sets data-orientation="horizontal" on every part by default',
  '<Marquee /> > data attributes and state > sets data-orientation="vertical" on every part with orientation vertical',
  '<Marquee /> > data attributes and state > sets data-reverse on every part with reverse',
  '<Marquee /> > ids resolve to the original > resolves an aria-labelledby inside an item to the original’s element',
  '<Marquee /> > markup > gives a PlayControl with text no aria-label',
  '<Marquee /> > markup > gives the Content flex none, a max-content minimum size and backface-visibility hidden inline',
  '<Marquee /> > markup > gives the Viewport and the original Content no role and no ARIA',
  '<Marquee /> > markup > keeps the app’s own aria-label on the PlayControl',
  '<Marquee /> > markup > lays out a horizontal Viewport inline: flex, clipped on its axis',
  '<Marquee /> > markup > lays out a vertical Viewport inline: flex, clipped on its axis',
  '<Marquee /> > markup > renames the PlayControl with labels',
  '<Marquee /> > markup > renders the PlayControl as a button named "Pause scrolling" by aria-label, without aria-pressed, before the Viewport',
  '<Marquee /> > markup > renders the Root as a div with role="marquee" and aria-live="off", named by the heading',
  '<Marquee /> > markup > renders the original as the Content’s element with data-index="0" and no data-copy',
  '<Marquee /> > markup > replaces the role with the role prop',
  '<Marquee /> > markup > sets --marquee-translate for horizontal ltr',
  '<Marquee /> > markup > sets --marquee-translate for horizontal rtl',
  '<Marquee /> > markup > sets --marquee-translate for vertical',
  '<Marquee /> > markup > sets a zero minimum inline size on a horizontal Viewport and a zero minimum block size on a vertical one',
  '<Marquee /> > playback > does nothing on a touch pointerenter',
  '<Marquee /> > playback > holds on a mouse pointerenter without onPlayingChange and resumes on pointerleave',
  '<Marquee /> > playback > holds on a pen pointerenter',
  '<Marquee /> > playback > holds on a touch pointerdown until pointercancel on the document',
  '<Marquee /> > playback > holds on a touch pointerdown until pointerup on the document',
  '<Marquee /> > playback > ignores keyboard focus and hover after the PlayControl started the motion',
  '<Marquee /> > playback > is playing at mount: data-playing on every part, no data-paused',
  '<Marquee /> > playback > keeps each Root’s playing its own',
  '<Marquee /> > playback > keeps focus on the PlayControl pressed with Enter and Space',
  '<Marquee /> > playback > keeps playing when the change is cancelled',
  '<Marquee /> > playback > plays and pauses through actionsRef with reason imperative-action',
  '<Marquee /> > playback > starts paused with defaultPlaying false',
  '<Marquee /> > playback > stays as a controlled playing says when the app never updates it',
  '<Marquee /> > playback > stops with reason focus-in when keyboard focus enters the Root on an item',
  '<Marquee /> > playback > stops with reason focus-in when keyboard focus enters the Root on the PlayControl; focus leaving starts nothing',
  '<Marquee /> > playback > toggles playing with the PlayControl with reason trigger-press, its name following',
  '<Marquee /> > reduced motion > calls a controlled Root’s onPlayingChange(false) with reason initial under reduced motion at mount',
  '<Marquee /> > reduced motion > plays without data-reduced-motion when the query does not match',
  '<Marquee /> > reduced motion > starts an uncontrolled Root paused under reduced motion at mount, data-reduced-motion on every part, and a press starts it',
  '<Marquee /> > reduced motion > starts nothing when reduce turns off',
  '<Marquee /> > reduced motion > stops with reason reduced-motion when reduce turns on while mounted',
  '<Marquee /> > unmount > with fake timers > fires no warning after unmount',
  '<Marquee /> > unmount > works in Strict Mode',
  '<Marquee /> > warnings > does not warn for Basic',
  '<Marquee /> > warnings > does not warn without a PlayControl when playing is controlled',
  '<Marquee /> > warnings > does not warn without a PlayControl when the run lasts five seconds or less',
  '<Marquee /> > warnings > warns once after a tick when no PlayControl is mounted',
  '<Marquee /> > warnings > warns once for a PlayControl after the Viewport',
  '<Marquee /> > warnings > warns once for a loopCount of -1',
  '<Marquee /> > warnings > warns once for a speed of 0',
  '<Marquee /> > warnings > warns once for a vertical Viewport with no block size',
  '<Marquee /> > warnings > warns once for an id inside the copied content',
  '<MediaPlayer /> > keyboard > neither handles nor prevents "f" where fullscreen is unavailable',
  '<MediaPlayer /> > picture-in-picture > is unavailable with an audio element',
  '<MediaPlayer /> > semantics > renders an audio element with render',
  '<Splitter.Root /> > markup > passes size, collapsed, disabled and orientation to a Panel’s render function',
]

/** A part has no `render` prop (`noRender` in `divergences.ts`): the conformance suite's `render` tests, and the Marquee and MediaPlayer tests that render a part as a `<ul>` or an `<audio>` through one. Failing in jsdom only. */
const noRenderJsdom = [
  '<Marquee /> > markup > draws no copies and sets animation-name none and --marquee-duration 0s before measurement',
]

/** A part has no `render` prop (`noRender` in `divergences.ts`): the conformance suite's `render` tests, and the Marquee and MediaPlayer tests that render a part as a `<ul>` or an `<audio>` through one. Failing in Chromium only (the jsdom run skips these or cannot lay them out). */
const noRenderBrowser = [
  '<Marquee /> > content grows > re-measures when an item is added: the copy count, --marquee-duration and the copies’ items follow',
  '<Marquee /> > copies clickable > lets a click at the centre of a copy’s link reach it',
  '<Marquee /> > copies fill > draws 1 copies in a Viewport resized to 200 px',
  '<Marquee /> > copies fill > draws 1 copy of content wider than the Viewport',
  '<Marquee /> > copies fill > draws 3 copies in a Viewport resized to 800 px',
  '<Marquee /> > copies fill > draws ceil(400 / 336) = 2 copies, aria-hidden, data-copy, data-index 1 and 2, and reads the gap',
  '<Marquee /> > copies fill > stops at 50 copies and warns once',
  '<Marquee /> > copies hidden > sets tabindex="-1" in every copy on a tabbable element added to the original later',
  '<Marquee /> > copies hidden > sets tabindex="-1" on every tabbable element of a copy and leaves the original’s tabindex="0"',
  '<Marquee /> > copies hidden > takes the copies out of the Tab order once an inert ancestor is removed',
  '<Marquee /> > copies hidden > walks the original’s four links with Tab and leaves the Root on the fifth',
  '<Marquee /> > copies in step > keeps every Content’s currentTime within 1 ms, after mount and after a resize adds a copy',
  '<Marquee /> > copies own nodes > gives each copy its own elements',
  '<Marquee /> > direction > Basic moves left',
  '<Marquee /> > direction > Reverse moves right',
  '<Marquee /> > direction > Vertical moves up',
  '<Marquee /> > direction > Vertical with reverse moves down',
  '<Marquee /> > direction > moves right in rtl, toward the inline start, with the copies on the left',
  '<Marquee /> > focus reveal > brings a focused item outside the Viewport fully inside, without scrolling the Viewport',
  '<Marquee /> > inside a popup > closes a Popover holding a running Marquee without waiting for it: its animations are infinite and end with the popup',
  '<Marquee /> > loops and completion > calls no onLoopComplete while held across a boundary',
  '<Marquee /> > loops and completion > calls onLoopComplete with 1 and 2, then onPlayingChange(false) with reason complete, then onComplete once',
  '<Marquee /> > loops and completion > restarts at position 0 on a PlayControl press after completion, hover then ignored',
  '<Marquee /> > loops and completion > restarts at position 0 with actionsRef.restart() after completion',
  '<Marquee /> > loops and completion > seeks every Content to 0 with actionsRef.restart() mid-run',
  '<Marquee /> > main thread busy > advances currentTime by 300 ms across a 300 ms synchronous loop',
  '<Marquee /> > motion > holds still while hovered and resumes from the same position',
  '<Marquee /> > motion > moves toward the inline start by 10 px ± 2 over 200 ms',
  '<Marquee /> > motion > runs base-ui-marquee, linear, for 336 / 50 = 6.72 s once measured',
  '<Marquee /> > no jump > keeps the drawn offset within 2 px across a resize, the copies in step',
  '<Marquee /> > no jump > keeps the drawn offset within 2 px across a reverse, the copies in step',
  '<Marquee /> > no jump > keeps the drawn offset within 2 px across a speed, the copies in step',
  '<Marquee /> > off screen > keeps the timeline running while scrolled out of view',
  '<Marquee /> > overflow only > draws copies and moves once the content grows past the Viewport',
  '<Marquee /> > overflow only > draws no copies and no motion while the content fits; the PlayControl is aria-disabled, focusable, and its press changes nothing',
  '<Marquee /> > overflow only > sets data-overflowing on every part of content that overflows from mount',
  '<Marquee /> > playback > does not stop for focus brought by a pointer press',
  '<Marquee /> > seam covered > keeps the pitch exact and the Viewport covered on every frame across a loop boundary',
  '<Marquee /> > unmount > calls no onLoopComplete or onComplete after unmount',
  '<Marquee /> > unmount > measures, draws copies and moves in Strict Mode',
]

/** The element is the part's custom element, not an element of the slot's tag (`customElementRef`): the tests that read a `DIV`, `SPAN` or `TIME` tag name. */
const customElementRef = [
  '<FloatingPanel /> > semantics > renders the DragHandle and the Body as divs with no role, no ARIA and no tabindex',
  '<FloatingPanel /> > semantics > renders the Popup as a dialog named by the Title and described by the Description',
  '<FloatingPanel /> > semantics > renders the bottom ResizeHandle as an aria-hidden div with no role and no tabindex',
  '<FloatingPanel /> > semantics > renders the bottom-left ResizeHandle as an aria-hidden div with no role and no tabindex',
  '<FloatingPanel /> > semantics > renders the bottom-right ResizeHandle as an aria-hidden div with no role and no tabindex',
  '<FloatingPanel /> > semantics > renders the left ResizeHandle as an aria-hidden div with no role and no tabindex',
  '<FloatingPanel /> > semantics > renders the right ResizeHandle as an aria-hidden div with no role and no tabindex',
  '<FloatingPanel /> > semantics > renders the top ResizeHandle as an aria-hidden div with no role and no tabindex',
  '<FloatingPanel /> > semantics > renders the top-left ResizeHandle as an aria-hidden div with no role and no tabindex',
  '<FloatingPanel /> > semantics > renders the top-right ResizeHandle as an aria-hidden div with no role and no tabindex',
  '<MediaPlayer /> > semantics > renders Controls as a div with no role',
  '<MediaPlayer /> > semantics > renders SeekBuffered as an aria-hidden div',
  '<MediaPlayer /> > semantics > renders Time as a time element with aria-hidden digits and a hidden long form',
  '<MediaPlayer /> > semantics > renders the Root as a group named "Media player", out of the Tab order',
  'Carousel navigation > Carousel.Value > is plain text, not a live region',
]

/** The adapter has no `renderToString` of a tree (`serverRendering`); the server side is the web column of `scripts/ui/ssr-html/ssr-html.ts`. */
const serverRendering = [
  '<FloatingPanel /> > server rendering > hydrates without a warning or an error',
  '<FloatingPanel /> > server rendering > opens a defaultOpen panel after hydration, named and in front',
  "<FloatingPanel /> > server rendering > renders the Trigger and no Popup on the server, as Dialog's Portal does",
  '<Marquee /> > server rendering and hydration > hydrates without a mismatch',
  '<Marquee /> > server rendering and hydration > names the PlayControl "Start scrolling" under reduced motion only after hydration',
  '<Marquee /> > server rendering and hydration > renders the Root, the named PlayControl, the Viewport and the original only, with animation-name none and --marquee-duration 0s',
  '<MediaPlayer /> > server rendering > hydrates without a warning or an error',
  '<MediaPlayer /> > server rendering > reads the element after hydration',
  '<MediaPlayer /> > server rendering > renders the Media as written with its data-slot, the Root paused and the duration unknown',
  '<MediaPlayer /> > server rendering > says "Unmute" on the server with defaultMuted',
  '<Splitter.Root /> > server rendering > keeps the server’s Separators when it hydrates',
  '<Splitter.Root /> > server rendering > renders Separators as widgets from the Panels’ props on the server',
  '<Splitter.Root /> > server rendering > renders a px defaultSize as a fixed basis and px constraints with their unit on the server',
  '<Splitter.Root /> > server rendering > renders an even share of what defaultSize leaves on the server',
  '<Splitter.Root /> > server rendering > renders each panel’s size from defaultValue on the server',
  '<Stories /> > server rendering > renders the names, the current item and the controls, and plays once hydrated',
  '<Tour.Root /> > server rendering > hydrates a closed tour without a warning or an error',
  '<Tour.Root /> > server rendering > hydrates a defaultOpen tour without a warning or an error',
  '<Tour.Root /> > server rendering > opens a defaultOpen tour after hydration',
  '<Tour.Root /> > server rendering > opens from the hydrated Trigger',
  '<Tour.Root /> > server rendering > renders the Trigger and no popup on the server for a closed tour',
  '<Tour.Root /> > server rendering > renders the Trigger and no popup on the server for a defaultOpen tour',
]

/** The adapter has no `renderToString` of a tree (`serverRendering`); the server side is the web column of `scripts/ui/ssr-html/ssr-html.ts`. Failing in Chromium only (the jsdom run skips these or cannot lay them out). */
const serverRenderingBrowser = [
  '<FloatingPanel /> > server rendering > opens a defaultOpen panel after hydration at its default rect',
  'Splitter layout > server rendering > paints the panels at 30% and 70% of the shared space before hydration',
]

/** An element's children are markup (`noChildrenFunction`): the Tour fixtures render every part from `Tour.Root`'s children function, so no trigger, popup or button is there to find, and a Carousel `TabList` page function renders no tab. */
const noChildrenFunction = [
  '<FloatingPanel /> > Dialog conformance > Dialog root shared behavior > imperative actions on the handle > opens with a payload set programmatically',
  '<Tour.Popup /> > ARIA > fills a labels.step override',
  '<Tour.Popup /> > ARIA > hides the Arrow from assistive technology',
  '<Tour.Popup /> > ARIA > hides the Backdrop and the Spotlight from assistive technology',
  '<Tour.Popup /> > ARIA > labels the Popup with labels.step when no Title is rendered',
  '<Tour.Popup /> > ARIA > renders role dialog with tabindex -1, named by the Title and described by the Description',
  '<Tour.Popup /> > ARIA > writes no aria-describedby on the Popup without a Description',
  '<Tour.Popup /> > ARIA > writes no aria-live, aria-modal or role status anywhere, and no role alertdialog',
  '<Tour.Popup /> > ARIA > writes the Backdrop and Spotlight inline styles',
  '<Tour.Popup /> > Tour.Progress > fills a labels.progress override',
  '<Tour.Popup /> > Tour.Progress > renders a span with the progress text and data-first and data-last, and no role',
  '<Tour.Popup /> > Tour.Progress > renders the app children instead of the label',
  "<Tour.Popup /> > focus > calls the Popup's initialFocus with { step, index } and focuses what it returns",
  '<Tour.Popup /> > focus > does not return focus to body when the element focused before opening was removed',
  '<Tour.Popup /> > focus > focuses the Popup again after each step change',
  '<Tour.Popup /> > focus > focuses the Popup on open',
  "<Tour.Popup /> > focus > lets a step's initialFocus win over the Popup's",
  '<Tour.Popup /> > focus > returns focus to the element focused before actionsRef.start',
  '<Tour.Root /> > closing > closes with close-press on a Close press',
  '<Tour.Root /> > closing > closes with escape-key on Escape',
  '<Tour.Root /> > closing > closes with imperative-action on actionsRef.close()',
  '<Tour.Root /> > closing > closes with outside-press on a Backdrop press with disablePointerDismissal={false}',
  '<Tour.Root /> > closing > closes with skip-press on a Skip press',
  '<Tour.Root /> > closing > does not close on a Backdrop press by default',
  '<Tour.Root /> > closing > does not close on a press on the target with disablePointerDismissal={false}',
  "<Tour.Root /> > closing > never closes when focus moves out of the popup with modal 'trap-focus'",
  '<Tour.Root /> > closing > never closes when focus moves out of the popup with modal false',
  '<Tour.Root /> > closing > never closes when focus moves out of the popup with modal true',
  '<Tour.Root /> > closing > unmounts the popup on actionsRef.unmount() after a close that kept it mounted',
  '<Tour.Root /> > function child > receives step, index, count, first, last and open for the shown step',
  '<Tour.Root /> > function child > renders the step data the app reads from the function child',
  '<Tour.Root /> > function child > turns open false when closing starts, keeps the step through the exit, then gives null',
  '<Tour.Root /> > open and close > calls onOpenChangeComplete with true after opening and false after closing',
  '<Tour.Root /> > open and close > does not open a controlled tour until open changes',
  '<Tour.Root /> > open and close > follows a ControlledTour that takes every change',
  '<Tour.Root /> > open and close > follows a controlled open prop',
  '<Tour.Root /> > open and close > keeps the tour closed when onOpenChange calls cancel()',
  '<Tour.Root /> > open and close > keeps the tour open when onOpenChange cancels a close',
  '<Tour.Root /> > open and close > opens at defaultStep with defaultOpen',
  '<Tour.Root /> > open and close > opens at the first step with defaultOpen',
  '<Tour.Root /> > prop: steps > closes with reason none when the list is emptied while open',
  '<Tour.Root /> > prop: steps > keeps the shown step by id when the list is reordered while open',
  '<Tour.Root /> > prop: steps > shows the next remaining step with reason none when the shown step is removed',
  "<Tour.Root /> prop: modal > cycles Tab from the popup to the target and back into the popup with modal 'trap-focus'",
  '<Tour.Root /> prop: modal > cycles Tab from the popup to the target and back into the popup with modal true',
  "<Tour.Root /> prop: modal > hides everything but the popup, the target and the spotlight element with modal 'trap-focus', and restores it on close",
  '<Tour.Root /> prop: modal > hides everything but the popup, the target and the spotlight element with modal true, and restores it on close',
  '<Tour.Root /> prop: modal > hides nothing with modal false',
  '<Tour.Root /> prop: modal > lets Tab leave the popup for the tabbable after the target with modal false',
  "<Tour.Root /> prop: modal > locks no scroll with modal 'trap-focus'",
  '<Tour.Root /> prop: modal > locks no scroll with modal false',
  '<Tour.Root /> prop: modal > locks no scroll with modal true',
  "<Tour.Root /> prop: modal > moves the unhidden target with the step with modal 'trap-focus'",
  '<Tour.Root /> prop: modal > moves the unhidden target with the step with modal true',
  '<Tour.Trigger /> > markup > has data-popup-open while the tour runs and not after it closes',
  '<Tour.Trigger /> > markup > keeps no aria-expanded or aria-controls while the tour runs',
  '<Tour.Trigger /> > markup > renders a button with type button and aria-haspopup dialog, and no aria-expanded or aria-controls',
  '<Tour.Trigger /> > press > does not open when disabled, and has data-disabled',
  '<Tour.Trigger /> > press > does nothing on a press while the tour runs',
  '<Tour.Trigger /> > press > opens the tour with trigger-press, the click and the Trigger as trigger',
  '<Tour.Trigger /> > press > returns focus to the Trigger when the tour it opened closes',
  '<Tour.Trigger /> > the starting step > does not call onStepChange when the Trigger step is the step already set',
  '<Tour.Trigger /> > the starting step > opens a controlled step as given',
  '<Tour.Trigger /> > the starting step > opens at the shown step with actionsRef.start() and no id, without onStepChange',
  '<Tour.Trigger /> > the starting step > restarts an uncontrolled tour at defaultStep on every opening',
  '<Tour.Trigger /> > the starting step > starts at the Trigger step, calling onStepChange with trigger-press before onOpenChange',
  '<Tour.Trigger /> > the starting step > starts at the id given to actionsRef.start, calling onStepChange with imperative-action before onOpenChange',
  '<Tour.Trigger /> > the starting step > tells a controlled step where a Trigger with a step starts',
  'Tour navigation > Tour.Next and Tour.Previous > does not move a controlled step until step changes',
  'Tour navigation > Tour.Next and Tour.Previous > enables Previous after the first step',
  'Tour navigation > Tour.Next and Tour.Previous > follows a ControlledTour through Next and Previous',
  'Tour navigation > Tour.Next and Tour.Previous > keeps the step when onStepChange calls cancel()',
  'Tour navigation > Tour.Next and Tour.Previous > makes Previous aria-disabled, data-disabled and focusable on the first step, and a press does nothing',
  'Tour navigation > Tour.Next and Tour.Previous > moves to the next step with next-press, the id, index and count',
  'Tour navigation > Tour.Next and Tour.Previous > moves to the previous step with previous-press',
  'Tour navigation > Tour.Next and Tour.Previous > reads Done on the last step, has data-last, and closes with complete',
  'Tour navigation > Tour.Next and Tour.Previous > renders a natively disabled Previous on the first step with focusableWhenDisabled={false}',
  'Tour navigation > Tour.Next and Tour.Previous > sets data-direction next after Next, previous after Previous, and none on open',
  'Tour navigation > Tour.Next and Tour.Previous > sets data-first on the first step and data-last on the last on the Popup',
  'Tour navigation > arrow keys > acts on a key pressed on the target',
  'Tour navigation > arrow keys > acts on the arrows from a plain button inside the same target',
  'Tour navigation > arrow keys > does nothing at the ends and never closes',
  'Tour navigation > arrow keys > does nothing with keyboardNavigation={false}',
  'Tour navigation > arrow keys > ignores a defaultPrevented arrow key',
  'Tour navigation > arrow keys > ignores an arrow key outside the popup and the target',
  'Tour navigation > arrow keys > ignores an arrow key while composing',
  'Tour navigation > arrow keys > ignores the arrows in a contenteditable inside the target',
  'Tour navigation > arrow keys > ignores the arrows in a listbox inside the target',
  'Tour navigation > arrow keys > ignores the arrows in a textarea inside the target',
  'Tour navigation > arrow keys > ignores the arrows in an input inside the target',
  'Tour navigation > arrow keys > moves next on ArrowRight and previous on ArrowLeft with reason keyboard',
  'Tour navigation > arrow keys > swaps the arrows in rtl',
  'Tour navigation > button text > renders the app children instead of the labels, on the last step too',
  'Tour navigation > button text > renders the default labels as text and no aria-label on the four buttons',
  'Tour navigation > button text > uses labels overrides and ignores an undefined override',
  'Tour navigation > button text > writes type button on the four native buttons',
  'Tour navigation > prop: actionsRef > does nothing on actionsRef.previous() at the first step',
  'Tour navigation > prop: actionsRef > moves with actionsRef.goTo and imperative-action',
  'Tour navigation > prop: actionsRef > moves with actionsRef.next and imperative-action',
  'Tour navigation > prop: actionsRef > moves with actionsRef.previous and imperative-action',
  'Tour navigation > while the next target resolves > closes with Escape while resolving',
  'Tour navigation > while the next target resolves > ignores Previous, Next and the arrows, while Skip still closes',
  'Tour targets > centered step > anchors a step with a measured target: no data-centered, an Arrow and a Spotlight',
  'Tour targets > centered step > centers a step whose target has display none, without a hole',
  'Tour targets > centered step > centers a step with a null target: data-centered, a fixed Positioner, no Arrow, no Spotlight',
  'Tour targets > late and missing targets > applies missingTarget center from the Root at the timeout',
  'Tour targets > late and missing targets > applies missingTarget to the step it waits for after an earlier step is removed',
  'Tour targets > late and missing targets > applies missingTarget center from the step over the Root at the timeout',
  'Tour targets > late and missing targets > applies missingTarget skip from the Root at the timeout',
  'Tour targets > late and missing targets > applies missingTarget skip from the step over the Root at the timeout',
  'Tour targets > late and missing targets > centers the missing step when onStepChange cancels the target-missing skip',
  'Tour targets > late and missing targets > closes with target-missing at the timeout with missingTarget close from the Root',
  'Tour targets > late and missing targets > closes with target-missing at the timeout with missingTarget close from the step',
  'Tour targets > late and missing targets > closes with target-missing when skipping forward passes the last step',
  'Tour targets > late and missing targets > does not wait with targetTimeout={0}',
  'Tour targets > late and missing targets > goes on from the shown step when the step it waits for is removed',
  'Tour targets > late and missing targets > keeps the shown step and ends the busy state when skipping backward passes the first step',
  'Tour targets > late and missing targets > keeps the shown step with aria-busy and data-resolving while the next target is late, then switches',
  'Tour targets > late and missing targets > never shows the busy state for a target found at once',
  'Tour targets > late and missing targets > opens on the first step only when its target resolves',
  'Tour targets > late and missing targets > resolves a target the app renders inside onStepChange without waiting for the timeout',
  'Tour targets > late and missing targets > shows the step it waits for when the app gives it a target that is there',
  'Tour targets > late and missing targets > stops waiting when the tour closes',
  "Tour targets > late and missing targets > uses a step's targetTimeout over the Root's",
  "Tour targets > late and missing targets > uses the Root's targetTimeout",
  'Tour targets > per-step dim and scroll > calls a scrollTarget function with the target instead of scrolling',
  'Tour targets > per-step dim and scroll > passes a scrollTarget options object as given',
  'Tour targets > per-step dim and scroll > renders no Backdrop and keeps the Spotlight for a step with backdrop false',
  'Tour targets > per-step dim and scroll > renders no Spotlight for a step with spotlight false',
  'Tour targets > per-step dim and scroll > scrolls nothing for a virtual target',
  'Tour targets > per-step dim and scroll > scrolls nothing with scrollTarget false',
  'Tour targets > per-step dim and scroll > scrolls the target into view with the nearest options by default',
  'Tour targets > target kinds > resolves a getter and describes it',
  'Tour targets > target kinds > resolves a ref and describes its element',
  'Tour targets > target kinds > resolves a selector and describes it',
  "Tour targets > target kinds > resolves a selector on the shadow root that holds the Portal's container",
  'Tour targets > target kinds > resolves a virtual element without a busy state',
  'Tour targets > target kinds > resolves an element and describes it',
  'Tour targets > the aria-describedby token > adds no token anywhere for a virtual target',
  'Tour targets > the aria-describedby token > adds no token with describeTarget={false}',
  'Tour targets > the aria-describedby token > adds no token without a Tour.Description',
  'Tour targets > the aria-describedby token > adds the Description id beside an existing token and removes only its own on step change and close',
  'Tour targets > the aria-describedby token > keeps the token through two steps in a row on one target',
  'Tour targets > the aria-describedby token > removes the attribute it added to a target that had none',
]

/** An element's children are markup (`noChildrenFunction`): the Tour fixtures render every part from `Tour.Root`'s children function, so no trigger, popup or button is there to find, and a Carousel `TabList` page function renders no tab. Failing in Chromium only (the jsdom run skips these or cannot lay them out). */
const noChildrenFunctionBrowser = [
  '<Carousel.Root /> > layout > recomputes the pages when slides are added or removed',
  '<Carousel.TabList /> > layout > counts pages, not slides, and names a page of several slides "Slides N to M"',
  '<Carousel.TabList /> > layout > selects the first slide of a pressed page',
  '<Carousel.TabList /> > layout > selects the tab of the current page after Next',
  'Tour positioning > placement > anchors the popup and the hole to a virtual target',
  'Tour positioning > placement > keeps the popup 12px off the target by default, beyond the 8px padding of the hole',
  "Tour positioning > placement > lets a step's side and align win over the Positioner's",
  "Tour positioning > placement > lets a step's sideOffset and alignOffset win over the Positioner's",
  'Tour positioning > placement > uses the Positioner side when the step sets none',
  'Tour positioning > placement > writes data-side bottom and data-align center by default',
  'Tour positioning > scroll into view > does not scroll with scrollTarget false',
  'Tour positioning > scroll into view > honours scroll-margin on the target',
  'Tour positioning > scroll into view > passes a scrollTarget options object to scrollIntoView',
  'Tour positioning > scroll into view > scrolls an off-screen target into view',
  'Tour positioning > tracking > drops data-instant on a step change',
  'Tour positioning > tracking > follows a target that resizes',
  'Tour positioning > tracking > moves the hole and the popup with a target in a scrolled container, with data-instant',
  'Tour positioning > tracking > sets data-anchor-hidden when the target is scrolled out of its container',
  'Tour spotlight geometry > cuts out the transformed box of a target under a scale() ancestor',
  "Tour spotlight geometry > pointer > blocks the pointer on the target with disableTargetInteraction and modal 'trap-focus', while focus still reaches it",
  'Tour spotlight geometry > pointer > blocks the pointer on the target with disableTargetInteraction and modal false, while focus still reaches it',
  'Tour spotlight geometry > pointer > blocks the pointer on the target with disableTargetInteraction and modal true, while focus still reaches it',
  'Tour spotlight geometry > pointer > lets the pointer reach the page outside the hole with modal false and no Backdrop',
  'Tour spotlight geometry > pointer > lets the pointer reach the target through the hole and keeps it off the page outside it with modal true',
  "Tour spotlight geometry > radius > reads radius 0 for a virtual target with 'auto'",
  "Tour spotlight geometry > radius > writes 'auto' from a percentage radius to --spotlight-radius and the Spotlight",
  "Tour spotlight geometry > radius > writes 'auto' from a px radius to --spotlight-radius and the Spotlight",
  "Tour spotlight geometry > radius > writes 'auto' from four different corners to --spotlight-radius and the Spotlight",
  'Tour spotlight geometry > radius > writes a corners object with the omitted corne… to --spotlight-radius and the Spotlight',
  'Tour spotlight geometry > radius > writes a number to --spotlight-radius and the Spotlight',
  'Tour spotlight geometry > radius > writes a radius clamped to half the smaller si… to --spotlight-radius and the Spotlight',
  "Tour spotlight geometry > radius > writes a step's spotlightRadius over the Root's to --spotlight-radius and the Spotlight",
  'Tour spotlight geometry > the hole > clamps the hole to the viewport',
  "Tour spotlight geometry > the hole > cuts out a separate spotlight element's box instead of the target's",
  "Tour spotlight geometry > the hole > cuts out the target's box grown by the default padding, in the variables, the Spotlight and the clip-path",
  "Tour spotlight geometry > the hole > uses a step's spotlightPadding over the Root's",
  "Tour spotlight geometry > the hole > uses the Root's spotlightPadding",
  'Tour spotlight geometry > zero-size and hidden targets > centers the step for a display none target, in the middle of the viewport, with no hole',
  'Tour spotlight geometry > zero-size and hidden targets > centers the step for a zero-size target, in the middle of the viewport, with no hole',
]

/** An absent part keeps its element, `hidden` (`absentPartKeepsElement`): Carousel's `AutoplayControl` without autoplay and MediaPlayer's `Error` without an error are in the document. */
const absentPartKeepsElement = [
  '<MediaPlayer /> > error > clears the error on emptied',
  '<MediaPlayer /> > error > clears the error on loadstart',
  '<MediaPlayer /> > error > renders nothing while there is no error',
  'Carousel autoplay > <Carousel.AutoplayControl /> > is not rendered without autoplay',
]

/** A part has no `className` function of its state (`noStateCallback`). */
const noStateCallback = [
  '<FloatingPanel /> > data attributes and state > passes the Popup state to className',
  '<FloatingPanel /> > data attributes and state > passes the states of the DragHandle, a ResizeHandle, the toggles and the Body to className',
  '<MediaPlayer /> > data attributes and state > passes the state to className',
  '<MediaPlayer /> > data attributes and state > sets the button state attributes and passes the button state',
]

/** A controlled key's attribute is its value from then on (`noControlledMode`): a `value` or `playing` the app does not write back still changes. */
const noControlledMode = [
  '<Marquee /> > playback > follows a controlled playing set from outside',
  '<Splitter.Root /> > initial layout > takes value over defaultValue',
  'Carousel autoplay > initial state > follows a controlled playing',
  'Splitter keyboard > controlled value and cancel() > does not move a controlled value the app does not update',
  '<Stories /> > controlled > keeps a full bar and reports once while value does not follow',
]

/** A controlled key's attribute is its value from then on (`noControlledMode`): a `value` or `playing` the app does not write back still changes. Failing in Chromium only (the jsdom run skips these or cannot lay them out). */
const noControlledModeBrowser = [
  'Splitter layout > container resize > keeps a minSize="200px" panel at 200px when the Root shrinks after a change the app ignored',
  'Splitter layout > container resize > keeps the layout of the app when the Root is resized after two drags the app ignored',
  'Carousel scrolling > user scroll > scrolls back when a controlled value does not follow',
]

/** The part writes its `role` from its slot (`partOwnsRole`): the app's `role="group"` on a Carousel slide is overwritten. */
const partOwnsRole = [
  '<Carousel.Root /> > root semantics > is a group, not a landmark, when the app passes role="group"',
]

/** The test checks a callback runs in the React commit that mounts the popup (`reactOnly`), as the dialogs' does. */
const reactOnly = [
  '<FloatingPanel /> > Dialog conformance > Popup conformance > prop: onOpenChangeComplete without animations > is called on open in the commit that mounts the popup',
]

/** A boolean option is an attribute (`falseIsAbsent`): `defaultPlaying={false}` reads as unset, which starts the autoplay. */
const falseIsAbsent = [
  'Carousel autoplay > initial state > starts stopped with defaultPlaying={false}',
]

/** The elements render in a microtask (`synchronousRender`): a FloatingPanel popup is in the document before its part writes the first centring style, so the style recorded on insertion is the author's alone; the test then measures an inline header (`inlineByDefault`). Failing in Chromium only (the jsdom run skips these or cannot lay them out). */
const synchronousRenderBrowser = [
  '<FloatingPanel /> > constraint and boundary > centres a panel without a position by CSS first, then by px at the same place, unreported',
]

/** A custom element is `display: inline` until the author's stylesheet says otherwise (`inlineByDefault`): the FloatingPanel fixture's unstyled title and buttons sit on one line, so the content-sized panel is as wide as the viewport and a resize cannot grow it. Failing in Chromium only (the jsdom run skips these or cannot lay them out). */
const inlineByDefaultBrowser = [
  '<FloatingPanel /> > resize > starts a content-sized panel from its measured box',
]

/** Sticky: no `render`, no `className` of its state, no `renderToString` and no children function (a Virtualizer's rows beside a layer). */
const sticky = [
  '<Sticky /> > markup > renders another element through render and keeps the app props',
  '<Sticky /> > markup > hands className its state',
  '<Sticky /> > server rendering and hydration > ',
  '<Sticky /> > focus is not left under a layer > gives a virtualizer in the same scroller the padding to land below the header',
  '<Sticky /> > back to top > covers nothing and shows once the top is passed, with the element itself as the fixed link',
]

/** Header: no `render`, no `className` of its state and no `renderToString`; the server side is the web column of `scripts/ui/ssr-html/ssr-html.ts`. */
const header = [
  '<Header /> > markup > renders other elements through render',
  '<Header /> > markup > hands className the state of each part',
  '<Header /> > server rendering and hydration > ',
]

/** Save Bar: no `render`, no `className` of its state and no `renderToString`; the server side is the web column of `scripts/ui/ssr-html/ssr-html.ts`. */
const saveBar = [
  '<SaveBar /> > parts > renders another element through render and hands className its state',
  '<SaveBar /> > server rendering and hydration > ',
]

/** AnnouncementBanner: the Region is its own element, a part has no `className` function of its state, a controlled key's attribute is its value from then on, an attribute cannot say `storageKey={null}`, and there is no `renderToString`; the server side is the web column of `scripts/ui/ssr-html/ssr-html.ts`. */
const announcementBanner = [
  '<AnnouncementBanner /> > markup > renders a section for the Region and a native button for the Close',
  '<AnnouncementBanner /> > markup > hands className the state of each part',
  '<AnnouncementBanner /> > dismissing > leaves a controlled list to the app, and reads and stores nothing',
  '<AnnouncementBanner /> > storage > keeps nothing with a storageKey of null',
  '<AnnouncementBanner /> > server rendering > renders every message',
  '<AnnouncementBanner /> > server rendering > renders the script as the last child',
  '<AnnouncementBanner /> > server rendering > renders no script with ',
  '<AnnouncementBanner /> > server rendering > gives the script the nonce',
  '<AnnouncementBanner /> > server rendering > lets no id end the script',
  '<AnnouncementBanner /> > server rendering > the script and the client show the same',
  '<AnnouncementBanner /> > server rendering > hydrates after the script',
  '<AnnouncementBanner /> > server rendering > hydrates after a reset',
  '<AnnouncementBanner /> > server rendering > dismisses after hydration',
  '<AnnouncementBanner /> > server rendering > renders and hydrates what the server read',
]

/** Loading Overlay: no `className` of its state. */
const loadingOverlay = ['<LoadingOverlay /> > on a clock > markup > hands each part its state']

/** A custom element is `display: inline` without the app's stylesheet, so the Overlay has no box to cover. */
const loadingOverlayBrowser = [
  '<LoadingOverlay /> > in a browser > takes no layout but the app styles, and covers the region',
]

/** Animated Image: its Root is a custom element, an absent part keeps its element, `hidden` (`absentPartKeepsElement`), a controlled key has no controlled mode (`noControlledMode`), and no `renderToString`. */
const animatedImage = [
  '<AnimatedImage /> > markup > renders a div',
  '<AnimatedImage /> > stillSrc > needs no canvas',
  '<AnimatedImage /> > Still > is gone after a load error, and the image says so',
  '<AnimatedImage /> > controlled > keeps playing when the app does not follow',
  '<AnimatedImage /> > reduced motion > asks a controlled Root to stop with reason initial',
  '<AnimatedImage /> > server rendering > ',
]

/** Zoomable View: no `render`, no `renderToString` and no controlled mode (`noControlledMode`); the server side is the web column of `scripts/ui/ssr-html/ssr-html.ts`. */
const zoomableView = [
  '<ZoomableView /> > content > fits a new image again',
  '<ZoomableView /> > server rendering > ',
  '<ZoomableView /> > prop: zoom > follows the app and announces a step once it is applied',
]

export const layoutDivergences: string[] = [
  ...announcementBanner,
  ...animatedImage,
  ...header,
  ...loadingOverlay,
  ...saveBar,
  ...zoomableView,
  ...sticky,
  ...noRender,
  ...customElementRef,
  ...serverRendering,
  ...noChildrenFunction,
  ...absentPartKeepsElement,
  ...noStateCallback,
  ...noControlledMode,
  ...partOwnsRole,
  ...reactOnly,
  ...falseIsAbsent,
]

/** Failing in jsdom and passing in Chromium. */
export const layoutJsdomDivergences: string[] = [...noRenderJsdom]

/** Failing in Chromium and passing in jsdom. */
export const layoutBrowserDivergences: string[] = [
  ...loadingOverlayBrowser,
  ...noRenderBrowser,
  ...serverRenderingBrowser,
  ...noChildrenFunctionBrowser,
  ...noControlledModeBrowser,
  ...synchronousRenderBrowser,
  ...inlineByDefaultBrowser,
]
