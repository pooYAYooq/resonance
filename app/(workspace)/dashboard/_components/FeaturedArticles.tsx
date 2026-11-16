"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type PointerEvent } from "react";
import type { FunctionReturnType } from "convex/server";
import { useConvexAuth, useQuery } from "convex/react";
import { ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { BookmarkButton } from "@/components/web/BookmarkButton";
import { CoverImage } from "@/components/web/CoverImage";
import { api } from "@/convex/_generated/api";
import { cn } from "@/lib/utils";

type FeaturedArticle = FunctionReturnType<
  typeof api.discover.getFeaturedPosts
>[number];

const SWIPE_MIN_DISTANCE = 48;
const DESKTOP_ARROW_CLASS =
  "dashboard-grid-control group hidden items-center justify-center text-muted-foreground transition-colors hover:bg-muted/60 hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring @min-[46rem]/dashboard:flex";
const ARTICLE_ACTION_CLASS =
  "dashboard-grid-control density-target h-full min-h-12 w-full justify-between rounded-none px-stack py-stack-tight font-medium transition-colors";
const DESKTOP_ARROW_ICON_CLASS =
  "size-8 motion-safe:transition-[color,scale] motion-safe:group-active:scale-95";

const ARTICLE_GRID_CLASS = "grid @min-[46rem]/dashboard:grid-cols-2";
const ARTICLE_COPY_CLASS =
  "grid grow grid-cols-1 grid-rows-[auto_auto_auto] content-center px-page-gutter py-page-block sm:px-page-gutter-md sm:py-page-block-md";
const ARTICLE_TITLE_CLASS =
  "py-stack text-4xl leading-none font-semibold tracking-tighter text-balance @lg/dashboard:text-5xl @4xl/dashboard:text-6xl";
const ARTWORK_PANEL_CLASS =
  "grid min-w-0 place-items-center border-t border-border bg-muted/15 px-page-gutter py-page-block sm:px-page-gutter-md @min-[46rem]/dashboard:border-s @min-[46rem]/dashboard:border-t-0";
const ARTWORK_FRAME_CLASS =
  "relative aspect-[3/2] w-full max-w-lg overflow-hidden";
const ARTICLE_ACTION_ROW_CLASS = "grid grid-cols-2 border-t border-border";
const ARTICLE_NAVIGATION_CLASS =
  "grid min-h-12 grid-cols-1 border-t border-border bg-muted/35 @min-[46rem]/dashboard:grid-cols-[4rem_minmax(0,1fr)_4rem]";

export function FeaturedArticlesSkeleton({ pickCount }: { pickCount: number }) {
  return (
    <div
      role="status"
      aria-label="Loading featured articles"
      className="border-b border-border motion-reduce:[&_[data-slot=skeleton]]:animate-none"
    >
      <div className={ARTICLE_GRID_CLASS}>
        <div className="flex min-w-0 flex-col">
          <div className={ARTICLE_COPY_CLASS}>
            <div className="flex items-center pb-stack-tight type-supporting">
              <Skeleton className="h-3 w-32" />
            </div>
            <div className={ARTICLE_TITLE_CLASS}>
              <div className="flex h-[2em] flex-col justify-around @min-[39rem]/dashboard:h-[1em] @min-[46rem]/dashboard:h-[2em]">
                <Skeleton className="h-[0.55em] w-11/12" />
                <Skeleton className="h-[0.55em] w-2/3 @min-[39rem]/dashboard:hidden @min-[46rem]/dashboard:block" />
              </div>
            </div>
            <div className="flex flex-col gap-stack-tight pt-stack">
              <Skeleton className="h-4 w-16" />
              <div className="flex flex-col gap-2 py-1.5">
                <Skeleton className="h-3 w-full" />
                <Skeleton className="h-3 w-11/12" />
                <Skeleton className="h-3 w-3/4 @lg/dashboard:hidden @min-[46rem]/dashboard:block" />
              </div>
            </div>
          </div>
          <div className={ARTICLE_ACTION_ROW_CLASS}>
            <div className="flex min-h-12 items-center px-stack">
              <Skeleton className="h-3 w-20" />
            </div>
            <div className="flex min-h-12 items-center border-s border-border px-stack">
              <Skeleton className="h-3 w-12" />
            </div>
          </div>
        </div>
        <div className={ARTWORK_PANEL_CLASS}>
          <Skeleton className={cn(ARTWORK_FRAME_CLASS, "rounded-none")} />
        </div>
      </div>
      {pickCount > 1 && (
        <div className={ARTICLE_NAVIGATION_CLASS}>
          <div className="hidden border-e border-border @min-[46rem]/dashboard:block" />
          <div className="flex items-center justify-center gap-stack">
            {Array.from({ length: pickCount }, (_, index) => (
              <Skeleton key={index} className="size-2.5 rounded-full" />
            ))}
          </div>
          <div className="hidden border-s border-border @min-[46rem]/dashboard:block" />
        </div>
      )}
    </div>
  );
}

export function FeaturedArticles({
  articles,
}: {
  articles: FeaturedArticle[];
}) {
  const [activeId, setActiveId] = useState<string>();
  const [wrap, setWrap] = useState<{ position: number; id: string } | null>(
    null,
  );
  const [instant, setInstant] = useState(false);
  const [dragProgress, setDragProgress] = useState(0);
  const [direction, setDirection] = useState(1);
  const index = Math.max(
    0,
    articles.findIndex((article) => article._id === activeId),
  );
  const article = articles[index];
  function settleWrap() {
    setInstant(true);
    setWrap(null);
  }

  useEffect(() => {
    if (!instant) return;
    // Let the track paint at its real position before re-enabling transitions.
    let nextFrame = 0;
    const frame = requestAnimationFrame(() => {
      nextFrame = requestAnimationFrame(() => setInstant(false));
    });
    return () => {
      cancelAnimationFrame(frame);
      cancelAnimationFrame(nextFrame);
    };
  }, [instant]);

  useEffect(() => {
    if (!wrap) return;
    // An interrupted transition may not dispatch transitionend.
    const timer = window.setTimeout(() => {
      setInstant(true);
      setWrap(null);
    }, 350);
    return () => window.clearTimeout(timer);
  }, [wrap]);

  if (!article) return null;

  function select(position: number) {
    const next = (position + articles.length) % articles.length;
    const id = articles[next]._id;
    const reducedMotion = window.matchMedia?.(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    if (next === index) return;
    setDirection(position > index ? 1 : -1);
    setInstant(false);
    // Use the edge copy for adjacent navigation across the end of the track.
    setWrap(position !== next && !reducedMotion ? { position, id } : null);
    setActiveId(id);
  }

  return (
    <section
      aria-label="Featured articles"
      aria-roledescription={articles.length > 1 ? "carousel" : undefined}
      className="border-b border-border"
    >
      <div className={ARTICLE_GRID_CLASS}>
        <div className="flex min-w-0 flex-col">
          {/* Shared rows size to the longest slide, even when its text is hidden. */}
          <div className={ARTICLE_COPY_CLASS}>
            {articles.map((slide, position) => (
              <div
                key={slide._id}
                aria-hidden={position !== index || undefined}
                className={cn(
                  "col-start-1 row-span-3 row-start-1 grid min-w-0 grid-cols-1 grid-rows-subgrid motion-safe:transition-[opacity,transform,visibility] motion-safe:duration-300 motion-safe:ease-out",
                  position === index ? "visible" : "invisible",
                )}
                style={{
                  opacity:
                    position === index
                      ? 1 - Math.min(Math.abs(dragProgress), 0.5)
                      : 0,
                  transform: `translateX(${position === index ? dragProgress * 16 : -direction * 18}px)`,
                }}
              >
                <p
                  key={position === index ? "active-label" : "inactive-label"}
                  className={cn(
                    "type-supporting pb-stack-tight font-mono font-medium tracking-wider text-primary uppercase",
                    position === index &&
                      "motion-safe:animate-[dashboard-reveal_480ms_cubic-bezier(.22,1,.36,1)_both]",
                  )}
                  style={
                    {
                      "--reveal-distance": `${direction * 14}px`,
                    } as React.CSSProperties
                  }
                >
                  Resonance pick
                  {slide.tags[0] && ` · ${slide.tags[0]}`}
                </p>
                <h2
                  key={position === index ? "active-title" : "inactive-title"}
                  className={cn(
                    ARTICLE_TITLE_CLASS,
                    "wrap-break-word",
                    position === index &&
                      "motion-safe:animate-[dashboard-reveal_520ms_cubic-bezier(.22,1,.36,1)_40ms_both]",
                  )}
                  style={
                    {
                      "--reveal-distance": `${direction * 22}px`,
                    } as React.CSSProperties
                  }
                >
                  {slide.title}
                </h2>
                <div
                  key={position === index ? "active-detail" : "inactive-detail"}
                  className={cn(
                    "flex min-w-0 flex-col gap-stack-tight pt-stack",
                    position === index &&
                      "motion-safe:animate-[dashboard-reveal_480ms_cubic-bezier(.22,1,.36,1)_80ms_both]",
                  )}
                  style={
                    {
                      "--reveal-distance": `${direction * 12}px`,
                    } as React.CSSProperties
                  }
                >
                  <p className="type-supporting text-muted-foreground">
                    By {slide.authorName}
                  </p>
                  {slide.excerpt && (
                    <p className="line-clamp-3 max-w-prose wrap-break-word">
                      {slide.excerpt}
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>
          <div className={ARTICLE_ACTION_ROW_CLASS}>
            <Button
              asChild
              variant="ghost"
              className={cn(
                ARTICLE_ACTION_CLASS,
                "text-primary hover:text-primary",
              )}
            >
              <Link href={`/blog/${article._id}`}>
                Read article
                <ArrowRight data-icon="inline-end" aria-hidden="true" />
              </Link>
            </Button>
            <div className="grid min-w-0 border-s border-border">
              {articles.map((slide, position) => (
                <div
                  key={slide._id}
                  inert={position !== index}
                  aria-hidden={position !== index || undefined}
                  className={cn(
                    "col-start-1 row-start-1",
                    position !== index && "opacity-0",
                  )}
                >
                  <FeaturedBookmark article={slide} />
                </div>
              ))}
            </div>
          </div>
        </div>
        <FeaturedArtwork
          articles={articles}
          index={index}
          position={wrap?.id === article._id ? wrap.position : index}
          wrapping={wrap !== null}
          instant={instant}
          onWrapSettled={settleWrap}
          onSelect={select}
          onDragProgress={setDragProgress}
        />
      </div>
      {articles.length > 1 && (
        <div className={ARTICLE_NAVIGATION_CLASS}>
          <button
            type="button"
            className={cn(DESKTOP_ARROW_CLASS, "border-e border-border")}
            aria-label="Previous article"
            onClick={() => select(index - 1)}
          >
            <ChevronLeft
              aria-hidden="true"
              className={DESKTOP_ARROW_ICON_CLASS}
            />
          </button>
          <p role="status" aria-atomic="true" className="sr-only">
            {index + 1} of {articles.length}: {article.title}
          </p>
          <div
            role="group"
            aria-label="Choose a featured article"
            className="flex items-center justify-center gap-stack-tight px-stack-tight"
          >
            {articles.map((slide, position) => {
              const current = position === index;
              return (
                <Button
                  key={slide._id}
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="density-icon-standard"
                  aria-current={current || undefined}
                  aria-label={`Show article ${position + 1}: ${slide.title}`}
                  onClick={() => select(position)}
                >
                  <span
                    aria-hidden="true"
                    className={cn(
                      "size-2.5 rounded-full border",
                      current
                        ? "border-primary bg-primary"
                        : "border-muted-foreground",
                    )}
                  />
                </Button>
              );
            })}
          </div>
          <button
            type="button"
            className={cn(DESKTOP_ARROW_CLASS, "border-s border-border")}
            aria-label="Next article"
            onClick={() => select(index + 1)}
          >
            <ChevronRight
              aria-hidden="true"
              className={DESKTOP_ARROW_ICON_CLASS}
            />
          </button>
        </div>
      )}
    </section>
  );
}

function FeaturedArtwork({
  articles,
  index,
  position,
  wrapping,
  instant,
  onWrapSettled,
  onSelect,
  onDragProgress,
}: {
  articles: FeaturedArticle[];
  index: number;
  position: number;
  wrapping: boolean;
  instant: boolean;
  onWrapSettled: () => void;
  onSelect: (position: number) => void;
  onDragProgress: (progress: number) => void;
}) {
  const start = useRef<{
    id: number;
    x: number;
    y: number;
    axis?: "x" | "y";
  } | null>(null);
  const [drag, setDrag] = useState<number | null>(null);
  const canSlide = articles.length > 1;
  const trackIndex = canSlide ? position + 1 : 0;
  const panels = canSlide
    ? [articles[articles.length - 1], ...articles, articles[0]]
    : articles;

  function cancelGesture() {
    start.current = null;
    setDrag(null);
    onDragProgress(0);
  }

  function handlePointerDown(event: PointerEvent<HTMLDivElement>) {
    if (!event.isPrimary) {
      cancelGesture();
      return;
    }
    if (event.button !== 0 || wrapping) return;
    // Touch input already gets implicit pointer capture in the browser.
    if (event.pointerType === "mouse") {
      event.currentTarget.setPointerCapture?.(event.pointerId);
    }
    start.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
    setDrag(0);
  }

  function handlePointerMove(event: PointerEvent<HTMLDivElement>) {
    const gesture = start.current;
    if (!gesture || gesture.id !== event.pointerId) return;
    const x = event.clientX - gesture.x;
    const y = event.clientY - gesture.y;
    if (!gesture.axis && Math.max(Math.abs(x), Math.abs(y)) >= 8) {
      gesture.axis = Math.abs(x) > Math.abs(y) ? "x" : "y";
    }
    if (gesture.axis !== "x") return;
    const width = event.currentTarget.clientWidth;
    setDrag(width ? Math.max(-width, Math.min(x, width)) : x);
    if (!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      onDragProgress(width ? Math.max(-1, Math.min(x / width, 1)) : 0);
    }
  }

  function handlePointerUp(event: PointerEvent<HTMLDivElement>) {
    const gesture = start.current;
    if (!gesture || gesture.id !== event.pointerId) return;
    cancelGesture();
    if (gesture.axis === "y") return;

    const x = event.clientX - gesture.x;
    const y = event.clientY - gesture.y;
    if (Math.abs(x) < SWIPE_MIN_DISTANCE || Math.abs(y) >= Math.abs(x)) return;

    onSelect(index + (x < 0 ? 1 : -1));
  }

  return (
    <div aria-hidden="true" className={ARTWORK_PANEL_CLASS}>
      <div
        className={cn(
          ARTWORK_FRAME_CLASS,
          canSlide &&
            "cursor-grab select-none active:cursor-grabbing [touch-action:pan-y_pinch-zoom]",
        )}
        onPointerDown={canSlide ? handlePointerDown : undefined}
        onPointerMove={canSlide ? handlePointerMove : undefined}
        onPointerUp={canSlide ? handlePointerUp : undefined}
        onPointerCancel={cancelGesture}
        onLostPointerCapture={cancelGesture}
        onDragStart={(event) => event.preventDefault()}
      >
        <div
          data-testid="featured-cover-track"
          className={cn(
            "flex size-full",
            drag === null &&
              !instant &&
              "motion-safe:transition-transform motion-safe:duration-300 motion-safe:ease-out",
          )}
          style={{
            transform: `translate3d(calc(${-trackIndex * 100}% + ${drag ?? 0}px), 0, 0)`,
          }}
          onTransitionEnd={(event) => {
            if (
              event.target === event.currentTarget &&
              event.propertyName === "transform" &&
              wrapping
            ) {
              onWrapSettled();
            }
          }}
        >
          {panels.map((panel, panelIndex) => (
            <div
              key={`${panel._id}-${panelIndex}`}
              className="relative h-full basis-full shrink-0"
            >
              {panel.imageUrl && (
                <CoverImage
                  src={panel.imageUrl}
                  alt=""
                  sizes="(min-width: 640px) 512px, calc(100vw - 4rem)"
                  priority={panelIndex === (canSlide ? 1 : 0)}
                  className="object-cover"
                />
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function FeaturedBookmark({ article }: { article: FeaturedArticle }) {
  const { isAuthenticated, isLoading } = useConvexAuth();
  const saved = useQuery(
    api.bookmarks.isBookmarked,
    !isLoading && isAuthenticated ? { postId: article._id } : "skip",
  );

  // Reserve the real control's space without displaying a guessed save state.
  if (saved === undefined) {
    return (
      <Button
        variant="ghost"
        className={cn(ARTICLE_ACTION_CLASS, "invisible")}
        aria-hidden="true"
        disabled
      >
        Save
      </Button>
    );
  }
  return (
    <BookmarkButton
      postId={article._id}
      isBookmarked={saved}
      presentation="reader"
      className={cn(
        ARTICLE_ACTION_CLASS,
        "min-w-0 border-0 bg-transparent shadow-none hover:bg-muted/40 dark:bg-transparent dark:hover:bg-muted/40 [&>svg]:order-last",
      )}
      postTitle={article.title}
    />
  );
}
