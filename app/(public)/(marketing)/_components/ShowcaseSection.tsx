"use client";

import {
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import { cn } from "@/lib/utils";
import {
  DraftPreview,
  PublishedPreview,
  ReviewPreview,
} from "./ShowcasePreview";

const stages = [
  {
    id: "draft",
    number: "01",
    title: "Draft in the editor",
    hint: "Write and shape your post",
    copyTitle: "Make it yours.",
    copyBody:
      "Shape your draft with structured blocks, images, and a cover before reviewing it for publication.",
    summary:
      "Illustration of the draft editor with the post title, body, and a quote block.",
  },
  {
    id: "review",
    number: "02",
    title: "Review your post",
    hint: "See it as readers will",
    copyTitle: "Review before publishing.",
    copyBody:
      "See your post as readers will see it. Go back to editing, or publish when you're ready.",
    summary:
      "Illustration of the review preview with the post as readers will see it and a publish action.",
  },
  {
    id: "published",
    number: "03",
    title: "Published for readers",
    hint: "Share it and join the discussion",
    copyTitle: "Share it with readers.",
    copyBody:
      "Your post gets its own page, with space for readers to save it and join the conversation.",
    summary:
      "Illustration of the published reader with the byline, topics, engagement, and a discussion comment.",
  },
] as const;

type StageId = (typeof stages)[number]["id"];

function StagePreview({ stage }: { stage: StageId }) {
  if (stage === "review") return <ReviewPreview />;
  if (stage === "published") return <PublishedPreview />;
  return <DraftPreview />;
}

export function ShowcaseSection() {
  const baseId = useId();
  const [active, setActive] = useState<StageId>("draft");
  const tabListRef = useRef<HTMLDivElement>(null);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const horizontalIndicatorRef = useRef<HTMLSpanElement>(null);
  const verticalIndicatorRef = useRef<HTMLSpanElement>(null);
  const readyRef = useRef(false);
  const activeStage = stages.find((stage) => stage.id === active) ?? stages[0];

  function selectStage(stage: StageId) {
    setActive(stage);
  }

  useLayoutEffect(() => {
    const update = () => {
      const index = stages.findIndex((stage) => stage.id === active);
      const tab = tabRefs.current[index];
      const tabList = tabListRef.current;
      const horizontal = horizontalIndicatorRef.current;
      const vertical = verticalIndicatorRef.current;
      if (!tab || !tabList || !horizontal || !vertical) return;
      const isColumn =
        typeof window !== "undefined" && window.matchMedia
          ? window.matchMedia("(min-width: 1280px)").matches
          : getComputedStyle(tabList).flexDirection === "column";
      tabList.setAttribute(
        "aria-orientation",
        isColumn ? "vertical" : "horizontal",
      );
      horizontal.style.width = `${tab.offsetWidth}px`;
      horizontal.style.transform = `translateX(${tab.offsetLeft}px)`;
      horizontal.style.opacity = "1";
      vertical.style.height = `${tab.offsetHeight}px`;
      vertical.style.transform = `translateY(${tab.offsetTop}px)`;
      vertical.style.opacity = "1";
    };

    update();
    if (!readyRef.current) {
      const prefersReducedMotion =
        typeof window !== "undefined" &&
        window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
      for (const indicator of [
        horizontalIndicatorRef.current,
        verticalIndicatorRef.current,
      ]) {
        if (!indicator) continue;
        indicator.style.transition = "none";
        void indicator.offsetHeight;
        indicator.style.transition = prefersReducedMotion
          ? "none"
          : "transform 0.4s ease, width 0.4s ease, height 0.4s ease, opacity 0.15s ease";
      }
      readyRef.current = true;
    }

    window.addEventListener("resize", update);
    const observer =
      typeof ResizeObserver === "undefined" ? null : new ResizeObserver(update);
    if (tabListRef.current) observer?.observe(tabListRef.current);
    tabRefs.current.forEach((tab) => {
      if (tab) observer?.observe(tab);
    });

    return () => {
      window.removeEventListener("resize", update);
      observer?.disconnect();
    };
  }, [active]);

  function handleTabKeyDown(
    event: KeyboardEvent<HTMLButtonElement>,
    index: number,
  ) {
    if (
      ![
        "ArrowDown",
        "ArrowRight",
        "ArrowUp",
        "ArrowLeft",
        "Home",
        "End",
      ].includes(event.key)
    ) {
      return;
    }
    event.preventDefault();
    let next = index;
    if (event.key === "Home") next = 0;
    else if (event.key === "End") next = stages.length - 1;
    else if (event.key === "ArrowDown" || event.key === "ArrowRight") {
      next = (index + 1) % stages.length;
    } else {
      next = (index - 1 + stages.length) % stages.length;
    }
    setActive(stages[next].id);
    tabRefs.current[next]?.focus();
  }

  return (
    <section className="border-y border-border bg-muted/5 py-16">
      <div className="max-w-7xl mx-auto w-full">
        <div className="mb-12 text-center md:mb-16">
          <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight">
            From draft to published.
          </h2>
          <p className="type-lead text-muted-foreground max-w-[60ch] mx-auto mt-stack">
            One piece of writing, from the first draft through review to the
            page your readers see.
          </p>
        </div>

        <div className="grid items-start gap-6 xl:grid-cols-[320px_minmax(0,1fr)] xl:gap-12">
          <div className="min-w-0">
            <div
              ref={tabListRef}
              role="tablist"
              aria-label="Writing stages"
              className="relative flex flex-row border-b border-border xl:flex-col xl:border-b-0 xl:border-l"
            >
              {stages.map((stage, index) => {
                const isActive = stage.id === active;
                return (
                  <button
                    key={stage.id}
                    ref={(element) => {
                      tabRefs.current[index] = element;
                    }}
                    type="button"
                    role="tab"
                    id={`${baseId}-tab-${stage.id}`}
                    aria-selected={isActive}
                    aria-controls={`${baseId}-panel-${stage.id}`}
                    tabIndex={isActive ? 0 : -1}
                    onClick={() => selectStage(stage.id)}
                    onKeyDown={(event) => handleTabKeyDown(event, index)}
                    className={cn(
                      "group flex min-w-0 flex-1 items-start gap-3 px-4 py-4 text-left transition-colors hover:bg-muted/30 max-sm:flex-col max-sm:gap-2 max-sm:px-2 max-sm:py-3 xl:w-full xl:flex-none",
                      isActive && "xl:bg-background",
                    )}
                  >
                    <span className="pt-0.5 text-xs font-bold tracking-wide text-primary max-sm:text-[10px]">
                      {stage.number}
                    </span>
                    <span className="flex min-w-0 flex-col gap-1">
                      <span
                        className={cn(
                          "type-control font-semibold max-sm:text-xs max-sm:leading-snug",
                          !isActive && "text-muted-foreground",
                        )}
                      >
                        {stage.title}
                      </span>
                      <span className="type-supporting text-muted-foreground max-sm:hidden">
                        {stage.hint}
                      </span>
                    </span>
                  </button>
                );
              })}
              <span
                ref={horizontalIndicatorRef}
                aria-hidden="true"
                className="pointer-events-none absolute bottom-0 left-0 h-0.5 bg-primary opacity-0 xl:hidden"
              />
              <span
                ref={verticalIndicatorRef}
                aria-hidden="true"
                className="pointer-events-none absolute left-0 top-0 w-0.5 bg-primary opacity-0 max-xl:hidden"
              />
            </div>

            <div
              aria-live="polite"
              className="mt-6 border-t border-border px-4 pt-5"
            >
              <h3 className="type-card-title">{activeStage.copyTitle}</h3>
              <p className="mt-2 type-body text-muted-foreground">
                {activeStage.copyBody}
              </p>
            </div>
            <p className="mt-4 hidden items-center gap-2 type-supporting text-muted-foreground lg:flex">
              <span className="size-1.5 rounded-full bg-primary" />
              The same post at each stage.
            </p>
          </div>

          <div className="min-w-0">
            <div
              data-testid="showcase-card"
              className="overflow-hidden rounded-[2px] border border-border bg-background"
            >
              {stages.map((stage) => {
                const isActive = stage.id === active;
                return (
                  <div
                    key={stage.id}
                    id={`${baseId}-panel-${stage.id}`}
                    role="tabpanel"
                    aria-labelledby={`${baseId}-tab-${stage.id}`}
                    hidden={!isActive}
                    data-testid={`panel-${stage.id}`}
                    className="min-w-0"
                  >
                    <p className="sr-only">{stage.summary}</p>
                    <div aria-hidden="true" data-testid={`${stage.id}-mock`}>
                      <StagePreview stage={stage.id} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
