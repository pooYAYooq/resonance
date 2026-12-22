"use client";
import { useGuestAccount, guestSignOutMessage } from "./guest-session";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

type SignOutDialogProps = {
  open: boolean;
  pending: boolean;
  error: string | null;
  onCancel: () => void;
  onConfirm: () => void;
  onRestoreFocus?: () => void;
};

/**
 * Light confirmation for a sign out with nothing unsaved to protect.
 *
 * The authoring dialog stays responsible for dirty editor sessions, where the
 * user also needs save and discard choices.
 */
export function SignOutDialog({
  open,
  pending,
  error,
  onCancel,
  onConfirm,
  onRestoreFocus,
}: SignOutDialogProps) {
  const guest = useGuestAccount();
  return (
    <AlertDialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen && !pending) onCancel();
      }}
    >
      <AlertDialogContent
        className="density-form-controls gap-dialog-stack p-dialog"
        onEscapeKeyDown={(event) => {
          if (pending) event.preventDefault();
        }}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          onRestoreFocus?.();
        }}
      >
        <AlertDialogHeader className="gap-stack-tight">
          <AlertDialogTitle>Sign out?</AlertDialogTitle>
          <AlertDialogDescription>
            {guest ? guestSignOutMessage : "You can sign back in at any time."}
          </AlertDialogDescription>
        </AlertDialogHeader>
        {error && (
          <p role="alert" className="type-supporting text-destructive">
            {error}
          </p>
        )}
        <AlertDialogFooter className="gap-actions">
          <AlertDialogCancel disabled={pending}>Cancel</AlertDialogCancel>
          <AlertDialogAction
            variant="secondary"
            disabled={pending}
            onClick={(event) => {
              event.preventDefault();
              onConfirm();
            }}
          >
            {pending ? "Signing out…" : "Sign out"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
