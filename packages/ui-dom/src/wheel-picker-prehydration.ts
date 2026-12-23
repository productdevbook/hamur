/**
 * The inline script of `WheelPicker.Column`'s `renderBeforeHydration`: rendered right after the
 * Column in server HTML, it scrolls the Column to its selected option at once, before the page is
 * hydrated. A Column that is not laid out (in a closed popup) is left to the component.
 */
export const wheelPickerPrehydrationScript =
  '!function(){var s=document.currentScript,e=s&&s.previousElementSibling,o=e&&e.querySelector(\'[role="option"][aria-selected="true"]\');if(!o||!e.clientHeight)return;e.scrollTo({top:o.offsetTop+o.offsetHeight/2-e.clientHeight/2,behavior:"instant"})}();'
