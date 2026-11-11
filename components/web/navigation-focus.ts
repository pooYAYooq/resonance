/** Wait for an exiting navigation menu, unless the user interacts first. */
export function focusAfterNavigationMenus(focus: () => void) {
  const interactionEvents = [
    "pointerdown",
    "keydown",
    "wheel",
    "touchstart",
    "input",
    "focusin",
  ];
  let stopped = false;
  const stop = () => {
    if (stopped) return;
    stopped = true;
    observer.disconnect();
    clearTimeout(timeout);
    for (const event of interactionEvents)
      document.removeEventListener(event, onInteraction, true);
  };
  const onInteraction = (event: Event) => {
    // Radix can move focus inside its exiting scope before unmounting it.
    if (
      event.type === "focusin" &&
      event.target instanceof Element &&
      event.target.closest("[data-navigation-menu], [data-notification-drawer]")
    )
      return;
    stop();
  };
  const attempt = () => {
    if (
      document.querySelector(
        "[data-navigation-menu], [data-notification-drawer]",
      )
    )
      return;
    stop();
    focus();
  };
  const observer = new MutationObserver(attempt);
  const timeout = setTimeout(stop, 1000);
  observer.observe(document.body, { childList: true, subtree: true });
  for (const event of interactionEvents)
    document.addEventListener(event, onInteraction, true);
  attempt();
  return stop;
}
