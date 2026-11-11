"use client";

import { useSyncExternalStore } from "react";

const subscribe = () => () => {};
const browserSnapshot = () => true;
const serverSnapshot = () => false;

/**
 * False during the server render and the hydration pass, true afterwards.
 *
 * Use it for markup that depends on client-only state, such as resolved
 * authentication, so a deferred hydration pass still matches the server.
 */
export function useHydrated() {
  return useSyncExternalStore(subscribe, browserSnapshot, serverSnapshot);
}
