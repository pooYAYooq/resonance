"use client";
import { createContext, useContext } from "react";
export const GuestContext = createContext<"guest" | "ended" | "other">("other");
export function useGuestAccount() {
  return useContext(GuestContext) === "guest";
}
export const guestSignOutMessage =
  "You won’t be able to return to this guest account or its drafts. Public posts and comments stay visible until cleanup.";
