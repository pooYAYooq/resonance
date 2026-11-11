/** An outside target that has actually received focus should keep it. */
export function hasOutsideFocus(content: HTMLElement | null) {
  const active = document.activeElement;
  return (
    active instanceof HTMLElement &&
    active !== document.body &&
    active !== document.documentElement &&
    active.isConnected &&
    !content?.contains(active) &&
    !active.closest("[hidden], [inert]") &&
    !active.matches(":disabled")
  );
}
