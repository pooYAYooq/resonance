"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useQuery } from "convex/react";
import { useTheme } from "next-themes";
import {
  Bookmark,
  ChevronDown,
  Heart,
  LogOut,
  Monitor,
  Moon,
  Settings,
  Sun,
  User,
} from "lucide-react";
import { api } from "@/convex/_generated/api";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { UserAvatar } from "./UserAvatar";
import { signOutUser } from "./account-actions";
import { useOptionalAuthoringExit } from "./AuthoringExitProvider";
import { buildProfilePath } from "@/lib/username";
import { cn } from "@/lib/utils";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

type AccountMenuProps = {
  presentation: "navbar" | "workspace";
  onNavigateAction?: () => void;
  collapsed?: boolean;
};

export function AccountMenu({
  presentation,
  onNavigateAction,
  collapsed = false,
}: AccountMenuProps) {
  const currentUser = useQuery(api.users.getCurrentUser, {});
  const router = useRouter();
  const exit = useOptionalAuthoringExit();
  const { theme, setTheme } = useTheme();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const pointerDismissRef = useRef(false);
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const lastPath = useRef(pathname);
  useEffect(() => {
    if (lastPath.current !== pathname) {
      lastPath.current = pathname;
      pointerDismissRef.current = true;
      const timer = setTimeout(() => setOpen(false), 0);
      return () => clearTimeout(timer);
    }
  }, [pathname]);

  if (!currentUser) return null;

  const triggerLabel =
    presentation === "workspace"
      ? "Open workspace account menu"
      : "Open user menu";

  const trigger = (
    <DropdownMenuTrigger
      ref={triggerRef}
      aria-label={triggerLabel}
      className={cn(
        "rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        presentation === "navbar" && "density-navbar-account",
        presentation === "workspace" &&
          "group/account-trigger flex min-h-11 w-full items-center gap-3 rounded-md px-2 text-left hover:bg-muted",
        presentation === "workspace" && !collapsed && "pl-[2.5px]",
        presentation === "workspace" && collapsed && "justify-center px-0",
      )}
    >
      <UserAvatar
        userId={currentUser.userId}
        name={currentUser.displayName}
        avatarUrl={currentUser.avatarUrl}
        className={cn("size-8", presentation === "workspace" && "shrink-0")}
      />
      {presentation === "workspace" && !collapsed && (
        <>
          <span className="min-w-0 flex-1 truncate type-control">
            {currentUser.displayName}
          </span>
          <ChevronDown
            className="size-4 shrink-0 text-muted-foreground transition-transform group-data-[state=open]/account-trigger:rotate-180 motion-reduce:transition-none"
            aria-hidden="true"
          />
        </>
      )}
    </DropdownMenuTrigger>
  );

  return (
    <DropdownMenu
      modal={presentation !== "workspace"}
      open={open}
      onOpenChange={(next) => {
        if (next) pointerDismissRef.current = false;
        setOpen(next);
      }}
    >
      {presentation === "workspace" && collapsed ? (
        <Tooltip>
          <TooltipTrigger asChild>{trigger}</TooltipTrigger>
          <TooltipContent side="right" sideOffset={8}>
            Account
          </TooltipContent>
        </Tooltip>
      ) : (
        trigger
      )}
      <DropdownMenuContent
        data-navigation-menu=""
        align={presentation === "workspace" ? "center" : "end"}
        side={presentation === "workspace" ? "top" : "bottom"}
        sideOffset={presentation === "workspace" ? 20 : 4}
        collisionPadding={presentation === "workspace" ? 12 : 0}
        className={cn(
          "density-menu min-w-56",
          presentation === "workspace"
            ? "w-[290px] max-w-[calc(100vw-24px)]"
            : "w-56 max-w-[calc(100vw-24px)]",
        )}
        onClickCapture={(event) => {
          const link =
            event.target instanceof Element
              ? event.target.closest<HTMLAnchorElement>("a[href]")
              : null;
          if (
            !link ||
            event.button !== 0 ||
            event.metaKey ||
            event.ctrlKey ||
            event.shiftKey ||
            event.altKey ||
            event.defaultPrevented ||
            link.hasAttribute("download") ||
            (link.target && link.target !== "_self")
          )
            return;
          const destination = new URL(link.href, window.location.href);
          pointerDismissRef.current =
            destination.origin === window.location.origin &&
            destination.pathname !== pathname;
        }}
        onPointerDownOutside={() => {
          pointerDismissRef.current = true;
        }}
        onCloseAutoFocus={(event) => {
          if (pointerDismissRef.current) {
            pointerDismissRef.current = false;
            event.preventDefault();
          }
        }}
      >
        <DropdownMenuLabel className="flex flex-col gap-1 p-0 font-normal">
          <div className="flex items-center gap-3 px-2 py-2">
            <UserAvatar
              userId={currentUser.userId}
              name={currentUser.displayName}
              avatarUrl={currentUser.avatarUrl}
              className="size-8"
            />
            <div className="flex min-w-0 flex-col">
              <span className="truncate type-control text-foreground">
                {currentUser.displayName}
              </span>
              {currentUser.email && (
                <span className="truncate type-supporting text-muted-foreground">
                  {currentUser.email}
                </span>
              )}
            </div>
          </div>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          {currentUser.username && (
            <DropdownMenuItem asChild>
              <Link
                href={buildProfilePath(currentUser.username)}
                onClick={onNavigateAction}
              >
                <User />
                <span>Profile</span>
              </Link>
            </DropdownMenuItem>
          )}
          {presentation !== "workspace" && (
            <DropdownMenuItem asChild>
              <Link href="/dashboard/saved" onClick={onNavigateAction}>
                <Bookmark />
                <span>Saved</span>
              </Link>
            </DropdownMenuItem>
          )}
          {presentation !== "workspace" && (
            <DropdownMenuItem asChild>
              <Link href="/dashboard/liked" onClick={onNavigateAction}>
                <Heart />
                <span>Liked</span>
              </Link>
            </DropdownMenuItem>
          )}
          <DropdownMenuItem asChild>
            <Link href="/settings" onClick={onNavigateAction}>
              <Settings />
              <span>Settings</span>
            </Link>
          </DropdownMenuItem>
        </DropdownMenuGroup>
        {presentation === "workspace" && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuLabel>Theme</DropdownMenuLabel>
            <DropdownMenuRadioGroup
              value={theme ?? "system"}
              onValueChange={setTheme}
              className="grid grid-cols-3 gap-1 px-1 pb-1"
            >
              {(
                [
                  { value: "light", label: "Light", icon: Sun },
                  { value: "dark", label: "Dark", icon: Moon },
                  { value: "system", label: "System", icon: Monitor },
                ] as const
              ).map(({ value, label, icon: Icon }) => (
                <Tooltip key={value}>
                  <TooltipTrigger asChild>
                    <DropdownMenuRadioItem
                      value={value}
                      aria-label={label}
                      onSelect={(event) => event.preventDefault()}
                      className="flex min-h-11 items-center justify-center rounded-md border border-transparent px-1 py-2 data-[state=checked]:border-input data-[state=checked]:bg-accent data-[state=checked]:text-accent-foreground [&>span]:hidden"
                    >
                      <Icon aria-hidden="true" />
                    </DropdownMenuRadioItem>
                  </TooltipTrigger>
                  <TooltipContent side="top" sideOffset={6}>
                    {label}
                  </TooltipContent>
                </Tooltip>
              ))}
            </DropdownMenuRadioGroup>
          </>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuItem
            onSelect={() => {
              onNavigateAction?.();
              if (exit)
                exit.requestSignOut(
                  () => signOutUser(router),
                  triggerRef.current,
                );
              else void signOutUser(router);
            }}
          >
            <LogOut />
            <span>Sign Out</span>
          </DropdownMenuItem>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
