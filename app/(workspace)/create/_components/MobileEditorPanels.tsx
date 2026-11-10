"use client";

import type { DefaultReactSuggestionItem } from "@blocknote/react";
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import {
  useEffect,
  useMemo,
  useRef,
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
} from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { BLOCKNOTE_COLOR_TOKENS } from "@/lib/blocknote-contract";
import { cn } from "@/lib/utils";

export type MobileEditorColorToken = (typeof BLOCKNOTE_COLOR_TOKENS)[number];

export const MOBILE_EDITOR_COLOR_LABELS: Record<
  MobileEditorColorToken,
  string
> = {
  default: "Default",
  gray: "Gray",
  brown: "Brown",
  red: "Red",
  orange: "Orange",
  yellow: "Yellow",
  green: "Green",
  blue: "Blue",
  purple: "Purple",
  pink: "Pink",
};

export function preventSelectionLoss(event: { preventDefault: () => void }) {
  event.preventDefault();
}

export function PanelShell({
  title,
  description,
  onClose,
  onBack,
  maxHeight,
  autoFocus = false,
  children,
}: {
  title: string;
  description: string;
  onClose: () => void;
  onBack?: (event: ReactMouseEvent<HTMLButtonElement>) => void;
  maxHeight?: number;
  autoFocus?: boolean;
  children: ReactNode;
}) {
  const panelRef = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!autoFocus) return;
    panelRef.current
      ?.querySelector<HTMLElement>(
        "input, button:not([aria-label='Close panel']):not([aria-label='Back'])",
      )
      ?.focus();
  }, [autoFocus, title]);

  return (
    <section
      ref={panelRef}
      id="mobile-editor-panel"
      role="dialog"
      aria-labelledby="mobile-editor-panel-title"
      aria-describedby="mobile-editor-panel-description"
      data-mobile-editor-panel
      className="density-mobile-editor-panel fixed inset-x-2 z-40 mx-auto flex w-auto max-w-[26rem] flex-col overflow-hidden rounded-xl border border-border bg-popover text-popover-foreground shadow-lg"
      style={maxHeight ? { maxHeight: `${maxHeight}px` } : undefined}
    >
      <header className="flex items-start gap-2 border-b border-border p-3">
        {onBack && (
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label="Back"
            className="density-icon-standard shrink-0"
            onPointerDown={preventSelectionLoss}
            onMouseDown={preventSelectionLoss}
            onClick={onBack}
          >
            <ArrowLeft />
          </Button>
        )}
        <div className="min-w-0 flex-1">
          <h2
            id="mobile-editor-panel-title"
            className="type-body font-semibold tracking-tight"
          >
            {title}
          </h2>
          <p
            id="mobile-editor-panel-description"
            className="type-supporting text-muted-foreground"
          >
            {description}
          </p>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label="Close panel"
          className="density-icon-standard shrink-0"
          onPointerDown={preventSelectionLoss}
          onMouseDown={preventSelectionLoss}
          onClick={onClose}
        >
          <X aria-hidden="true" className="size-6" />
        </Button>
      </header>
      <div className="density-mobile-editor-panel-body min-h-0 flex-1 overflow-y-auto overscroll-contain p-4">
        {children}
      </div>
    </section>
  );
}

export function BlockActions({
  blockLabel,
  canMoveUp,
  canMoveDown,
  onAdd,
  onMove,
  onDelete,
}: {
  blockLabel: string;
  canMoveUp: boolean;
  canMoveDown: boolean;
  onAdd: (event: ReactMouseEvent<HTMLButtonElement>) => void;
  onMove: (direction: "up" | "down") => void;
  onDelete: () => void;
}) {
  return (
    <div className="flex flex-col gap-3">
      <p className="type-supporting text-muted-foreground">
        Current block:{" "}
        <span className="font-medium text-foreground">{blockLabel}</span>
      </p>
      <Button
        type="button"
        variant="outline"
        className="density-target w-full justify-start gap-2"
        onPointerDown={preventSelectionLoss}
        onMouseDown={preventSelectionLoss}
        onClick={onAdd}
      >
        <Plus aria-hidden="true" />
        Add block
      </Button>
      <div role="group" aria-label="Move block" className="flex flex-col gap-2">
        <Button
          type="button"
          variant="ghost"
          className="density-target w-full justify-start gap-2 font-normal"
          disabled={!canMoveUp}
          onPointerDown={preventSelectionLoss}
          onMouseDown={preventSelectionLoss}
          onClick={() => onMove("up")}
        >
          <ArrowUp aria-hidden="true" />
          Move up
        </Button>
        <Button
          type="button"
          variant="ghost"
          className="density-target w-full justify-start gap-2 font-normal"
          disabled={!canMoveDown}
          onPointerDown={preventSelectionLoss}
          onMouseDown={preventSelectionLoss}
          onClick={() => onMove("down")}
        >
          <ArrowDown aria-hidden="true" />
          Move down
        </Button>
      </div>
      <Button
        type="button"
        variant="ghost"
        className="density-target w-full justify-start gap-2 font-normal text-destructive hover:bg-destructive/10 hover:text-destructive"
        onPointerDown={preventSelectionLoss}
        onMouseDown={preventSelectionLoss}
        onClick={onDelete}
      >
        <Trash2 aria-hidden="true" />
        Delete block
      </Button>
    </div>
  );
}

export function InsertionPanel({
  items,
  query,
  onQueryChange,
  onChoose,
}: {
  items: DefaultReactSuggestionItem[];
  query: string;
  onQueryChange: (query: string) => void;
  onChoose: (item: DefaultReactSuggestionItem) => void;
}) {
  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return items;
    return items.filter((item) =>
      [item.title, item.subtext, item.group, ...(item.aliases ?? [])].some(
        (value) => value?.toLowerCase().includes(needle),
      ),
    );
  }, [items, query]);

  const groups = useMemo(() => {
    const grouped = new Map<string, DefaultReactSuggestionItem[]>();
    for (const item of filtered) {
      const group = item.group ?? "Blocks";
      const current = grouped.get(group) ?? [];
      current.push(item);
      grouped.set(group, current);
    }
    return [...grouped.entries()];
  }, [filtered]);

  return (
    <div className="flex flex-col gap-3">
      <div className="relative">
        <Search
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
        />
        <Input
          type="search"
          aria-label="Search blocks"
          placeholder="Search blocks"
          value={query}
          className="h-11 pl-9"
          onChange={(event) => onQueryChange(event.target.value)}
        />
      </div>
      {groups.length === 0 ? (
        <p role="status" className="type-supporting text-muted-foreground">
          No blocks found. Try another search.
        </p>
      ) : (
        groups.map(([group, groupItems]) => (
          <section key={group} className="flex flex-col gap-1">
            <h3 className="type-supporting px-1 font-medium text-muted-foreground">
              {group}
            </h3>
            <div className="flex flex-col gap-1">
              {groupItems.map((item) => (
                <Button
                  key={item.title}
                  type="button"
                  variant="ghost"
                  className="density-target h-auto w-full justify-start gap-3 whitespace-normal px-2 py-2 text-left"
                  onClick={() => onChoose(item)}
                >
                  <span
                    aria-hidden="true"
                    className="grid size-5 shrink-0 place-items-center [&>svg]:size-4"
                  >
                    {item.icon}
                  </span>
                  <span className="min-w-0">
                    <span className="block type-control">{item.title}</span>
                    {item.subtext && (
                      <span className="block type-supporting text-muted-foreground">
                        {item.subtext}
                      </span>
                    )}
                  </span>
                </Button>
              ))}
            </div>
          </section>
        ))
      )}
    </div>
  );
}

export function ColorSection({
  kind,
  current,
  onSelect,
  scope = "inline",
}: {
  kind: "text" | "background";
  current: MobileEditorColorToken;
  onSelect: (token: MobileEditorColorToken, keyboard: boolean) => void;
  scope?: "inline" | "block";
}) {
  const title = `${scope === "block" ? "Block " : ""}${kind === "text" ? "Text color" : "Background color"}`;
  return (
    <section className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between gap-2">
        <h3 className="type-control font-medium">{title}</h3>
        <p className="type-supporting text-muted-foreground">
          Current:{" "}
          <span className="font-medium text-foreground">
            {MOBILE_EDITOR_COLOR_LABELS[current]}
          </span>
        </p>
      </div>
      <div role="group" aria-label={title} className="grid grid-cols-5 gap-1.5">
        {BLOCKNOTE_COLOR_TOKENS.map((token) => {
          const selected = current === token;
          return (
            <Button
              key={token}
              type="button"
              variant="ghost"
              aria-label={`${title} ${token}`}
              aria-pressed={selected}
              className="density-icon-standard h-auto flex-col gap-1 rounded-md px-1 py-1.5"
              onPointerDown={preventSelectionLoss}
              onMouseDown={preventSelectionLoss}
              onClick={(event) => onSelect(token, event.detail === 0)}
            >
              <span
                aria-hidden="true"
                className={cn(
                  "grid size-5 place-items-center rounded-full border border-border text-[0.625rem] font-semibold",
                  selected &&
                    "ring-2 ring-ring ring-offset-1 ring-offset-popover",
                )}
                style={{
                  backgroundColor:
                    token === "default"
                      ? kind === "text"
                        ? "var(--foreground)"
                        : "transparent"
                      : `var(--bn-colors-highlights-${token}-${kind})`,
                  color:
                    token === "default" && kind === "text"
                      ? "var(--background)"
                      : undefined,
                }}
              >
                {token === "default" &&
                  (kind === "text" ? (
                    "A"
                  ) : (
                    <span className="h-px w-3 -rotate-45 bg-muted-foreground" />
                  ))}
              </span>
              <span className="type-supporting leading-tight text-muted-foreground">
                {MOBILE_EDITOR_COLOR_LABELS[token]}
              </span>
            </Button>
          );
        })}
      </div>
    </section>
  );
}
