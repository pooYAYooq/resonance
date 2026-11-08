"use client";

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

type DeletePostDialogProps = {
  title: string;
  kind?: "published" | "draft" | "pending-update";
  open: boolean;
  pending: boolean;
  error: string | null;
  onCancel: () => void;
  onConfirm: () => void;
  onRestoreFocus: () => void;
};

export function DeletePostDialog({
  title,
  kind = "published",
  open,
  pending,
  error,
  onCancel,
  onConfirm,
  onRestoreFocus,
}: DeletePostDialogProps) {
  return (
    <AlertDialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen && !pending) onCancel();
      }}
    >
      <AlertDialogContent
        className="density-form-controls max-h-[calc(100dvh-2rem)] max-w-[calc(100vw-2rem)] gap-dialog-stack overflow-y-auto p-dialog"
        onEscapeKeyDown={(event) => {
          if (pending) event.preventDefault();
        }}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          onRestoreFocus();
        }}
      >
        <AlertDialogHeader className="gap-stack-tight">
          <AlertDialogTitle>
            {kind === "pending-update"
              ? "Delete pending draft?"
              : kind === "draft"
                ? "Delete draft?"
                : "Delete published post?"}
          </AlertDialogTitle>
          <AlertDialogDescription className="wrap-anywhere">
            {kind === "pending-update"
              ? `Delete the pending changes to “${title}”? Your published post stays unchanged.`
              : kind === "draft"
                ? `Permanently delete “${title}”? This draft will be removed. This cannot be undone.`
                : `Permanently delete “${title}”? The post and its associated discussion and engagement will be removed. This cannot be undone.`}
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
            variant="outline"
            disabled={pending}
            className={
              kind === "pending-update"
                ? "border-destructive text-destructive hover:text-destructive"
                : "border-destructive-solid bg-destructive-solid text-destructive-foreground hover:bg-destructive-solid-hover hover:text-destructive-foreground"
            }
            onClick={(event) => {
              event.preventDefault();
              onConfirm();
            }}
          >
            {pending
              ? "Deleting…"
              : kind !== "published"
                ? "Delete Draft"
                : "Delete Post"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
