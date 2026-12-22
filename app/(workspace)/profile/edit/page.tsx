/**
 * Edit Profile page at `/profile/edit`.
 *
 * Client Component ("use client"), auth-gated via `useConvexAuth`. When the
 * user is unauthenticated, redirects to `/auth/login`. The route resolves the
 * authenticated author's editable profile with `profiles.getEditorProfile` and
 * mounts the conflict-aware identity form; selected-work editing mounts
 * alongside it. One page-level Save requests a save from each dirty section,
 * while identity and selection keep independent save/conflict state.
 *
 * Email and avatar are read-only here: email is owned by Better Auth and
 * avatars come from the sign-in provider. The form is keyed on the
 * authenticated `userId` so switching accounts discards local edits.
 */

"use client";

import { useCallback, useEffect, useState } from "react";
import { useConvexAuth, useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Loader2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { buildAuthHref, getCurrentReturnTo } from "@/lib/auth-return";
import { useOptionalAuthoringExit } from "@/components/web/AuthoringExitProvider";
import { buildProfilePath } from "@/lib/username";
import { ProfileIdentityForm } from "./_components/ProfileIdentityForm";
import { SelectedWorkEditor } from "./_components/SelectedWorkEditor";
import { UsernameEditor } from "./_components/UsernameEditor";
import type { ProfileEditSaveStatus } from "./_components/profileEditSave";

const CLEAN_SAVE_STATUS: ProfileEditSaveStatus = {
  dirty: false,
  pending: false,
  conflict: false,
};

type SaveSection = "identity" | "selection";

function sameSaveStatus(
  current: ProfileEditSaveStatus,
  next: ProfileEditSaveStatus,
) {
  return (
    current.dirty === next.dirty &&
    current.pending === next.pending &&
    current.conflict === next.conflict
  );
}

export default function EditProfileRoute() {
  const { isAuthenticated, isLoading } = useConvexAuth();
  const router = useRouter();
  const isSigningOut = useOptionalAuthoringExit()?.isSigningOut ?? false;
  const [saveRequest, setSaveRequest] = useState(0);
  const [sectionSaveStatus, setSectionSaveStatus] = useState({
    identity: CLEAN_SAVE_STATUS,
    selection: CLEAN_SAVE_STATUS,
  });
  const editorProfile = useQuery(
    api.profiles.getEditorProfile,
    !isLoading && isAuthenticated ? {} : "skip",
  );

  useEffect(() => {
    if (!isSigningOut && !isLoading && !isAuthenticated) {
      router.push(buildAuthHref("/auth/login", getCurrentReturnTo()));
    }
  }, [isLoading, isAuthenticated, isSigningOut, router]);

  const requestSave = useCallback(() => {
    setSaveRequest((request) => request + 1);
  }, []);

  const reportSaveStatus = useCallback(
    (section: SaveSection, next: ProfileEditSaveStatus) => {
      setSectionSaveStatus((current) =>
        sameSaveStatus(current[section], next)
          ? current
          : { ...current, [section]: next },
      );
    },
    [],
  );
  const reportIdentitySaveStatus = useCallback(
    (status: ProfileEditSaveStatus) => reportSaveStatus("identity", status),
    [reportSaveStatus],
  );
  const reportSelectionSaveStatus = useCallback(
    (status: ProfileEditSaveStatus) => reportSaveStatus("selection", status),
    [reportSaveStatus],
  );

  const identityCanSave =
    sectionSaveStatus.identity.dirty && !sectionSaveStatus.identity.conflict;
  const selectionCanSave =
    sectionSaveStatus.selection.dirty && !sectionSaveStatus.selection.conflict;
  const savePending =
    sectionSaveStatus.identity.pending || sectionSaveStatus.selection.pending;
  const canSave = identityCanSave || selectionCanSave;

  if (isLoading || !isAuthenticated || editorProfile === undefined) {
    return (
      <div
        className="py-12 flex justify-center"
        role="status"
        aria-label="Loading profile"
      >
        <Loader2 className="animate-spin size-8 text-muted-foreground" />
      </div>
    );
  }

  if (editorProfile === null) {
    return (
      <div className="py-12 flex flex-col items-center gap-4 text-center">
        <h1 className="type-page-title">We could not find your profile</h1>
        <p className="type-body text-muted-foreground">
          Try signing in again, or return home.
        </p>
        <Button asChild>
          <Link href="/">Go home</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-190 py-page-block-md sm:py-page-block-lg flex flex-col gap-section">
      <header className="flex flex-col gap-stack border-b pb-subsection">
        <Link
          className="density-target inline-flex min-h-9 w-fit items-center gap-2 rounded-sm py-1 type-control text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
          href={
            editorProfile.username
              ? buildProfilePath(editorProfile.username)
              : "/settings"
          }
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          {editorProfile.username ? "Back to profile" : "Back to settings"}
        </Link>
        <div className="flex items-end justify-between gap-stack">
          <div className="flex min-w-0 flex-col gap-stack-tight">
            <h1 className="type-page-title">Edit profile</h1>
            <p className="type-lead text-muted-foreground">
              Introduce yourself and choose the work you’d like to highlight.
            </p>
          </div>
          <Button
            type="button"
            className="density-target cursor-pointer px-6 aria-disabled:cursor-default aria-disabled:opacity-50"
            aria-disabled={!canSave || savePending}
            variant="secondary"
            onClick={() => {
              if (canSave && !savePending) requestSave();
            }}
          >
            {savePending ? (
              <>
                <Loader2 className="size-4 animate-spin" />
                <span>Saving...</span>
              </>
            ) : (
              "Save"
            )}
          </Button>
        </div>
      </header>

      <div className="flex flex-col gap-section">
        <section
          aria-label="Username settings"
          className="density-form-controls min-w-0 spacing-form"
        >
          {editorProfile.isGuest ? (
            <div className="space-y-1">
              <p>Guest account</p>
              <p className="font-medium">@{editorProfile.username}</p>
              <p className="type-supporting text-muted-foreground">
                Only registered accounts can change usernames.
              </p>
            </div>
          ) : (
            <UsernameEditor
              key={editorProfile.userId}
              userId={editorProfile.userId}
              initialUsername={editorProfile.username}
              revision={editorProfile.usernameRevision}
              newClaimAllowed={editorProfile.newUsernameClaim.allowed}
              newClaimRetryAfterMs={editorProfile.newUsernameClaim.retryAfterMs}
            />
          )}
        </section>

        <section
          aria-label="Profile details"
          className="min-w-0"
          data-testid="settings-form"
        >
          <ProfileIdentityForm
            username={editorProfile.username}
            key={editorProfile.userId}
            userId={editorProfile.userId}
            email={editorProfile.email}
            avatarUrl={editorProfile.avatarUrl}
            hasCustomAvatar={editorProfile.hasCustomAvatar}
            providerAvatarUrl={editorProfile.providerAvatarUrl}
            initialIdentity={editorProfile.identity}
            revision={editorProfile.identityRevision}
            saveRequest={saveRequest}
            onSaveRequest={requestSave}
            onSaveStateChange={reportIdentitySaveStatus}
          />
        </section>

        <section
          aria-label="Featured posts"
          className="min-w-0 border-t pt-section"
        >
          <SelectedWorkEditor
            key={`${editorProfile.userId}-selection`}
            selectedPostIds={editorProfile.selectedPostIds}
            selectedPosts={editorProfile.selectedPosts}
            selectionRevision={editorProfile.selectionRevision}
            saveRequest={saveRequest}
            onSaveStateChange={reportSelectionSaveStatus}
          />
        </section>
      </div>
    </div>
  );
}
