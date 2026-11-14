/** Copies text through the browser Clipboard API. */
export async function copyText(text: string) {
  if (!navigator.clipboard?.writeText) throw new Error("Clipboard unavailable");
  await navigator.clipboard.writeText(text);
}
