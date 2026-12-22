/* Simon Parker Therapy: one small piece of decoration.
 *
 * Adds a hairline under the header once the page has scrolled, so the bar
 * separates from the content passing beneath it. The site is fully readable
 * and navigable without this file. Nothing on the page is hidden or animated.
 * No dependencies, no network calls, nothing stored.
 */
(function () {
  'use strict';
  var header = document.querySelector('.site-header');
  if (!header) return;
  function update() { header.classList.toggle('is-scrolled', window.scrollY > 8); }
  window.addEventListener('scroll', update, { passive: true });
  update();
})();
