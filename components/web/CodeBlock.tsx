"use client";

import { Check, Copy, ListOrdered, WrapText } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  blockNoteSupportedLanguages,
  type CodeLanguage,
} from "@/lib/code-languages";

const buttonStyle =
  "inline-flex size-10 items-center justify-center rounded-md hover:bg-foreground/10 focus-visible:outline-2 focus-visible:outline-ring";

export function CodeBlock({
  code,
  language,
  children,
}: {
  code: string;
  language: CodeLanguage;
  children: ReactNode;
}) {
  const [numbered, setNumbered] = useState(false);
  const [wrap, setWrap] = useState(true);
  const [status, setStatus] = useState<
    "idle" | "pending" | "copied" | "failed"
  >("idle");
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  async function copy() {
    if (status === "pending") return;
    clearTimeout(timer.current);
    setStatus("pending");
    try {
      await navigator.clipboard.writeText(code);
      setStatus("copied");
      timer.current = setTimeout(() => setStatus("idle"), 2000);
    } catch {
      setStatus("failed");
    }
  }
  const copied = status === "copied";
  return (
    <div className="surface-code min-w-0 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-x-2 border-b px-2 py-1">
        <span className="pl-2 font-medium text-muted-foreground">
          {blockNoteSupportedLanguages[language].name}
        </span>
        <div className="ml-auto flex gap-1.5">
          <button
            type="button"
            className={buttonStyle + " aria-pressed:bg-foreground/10"}
            aria-label="Line numbers"
            title="Line numbers"
            aria-pressed={numbered}
            onClick={() => setNumbered(!numbered)}
          >
            <ListOrdered size={16} aria-hidden />
          </button>
          <button
            type="button"
            className={buttonStyle + " aria-pressed:bg-foreground/10"}
            aria-label="Wrap"
            title="Wrap"
            aria-pressed={wrap}
            onClick={() => setWrap(!wrap)}
          >
            <WrapText size={16} aria-hidden />
          </button>
          <button
            type="button"
            className={buttonStyle}
            aria-label={copied ? "Copied" : "Copy"}
            title={copied ? "Copied" : "Copy"}
            onClick={copy}
          >
            {copied ? (
              <Check size={16} aria-hidden />
            ) : (
              <Copy size={16} aria-hidden />
            )}
          </button>
        </div>
      </div>
      <div
        role="status"
        className={status === "failed" ? "px-4 pt-2" : "sr-only"}
      >
        {status === "failed"
          ? "Copy failed. Select and copy the code manually."
          : copied
            ? "Code copied."
            : ""}
      </div>
      <pre
        data-numbered={numbered}
        data-wrap={wrap}
        tabIndex={wrap ? undefined : 0}
        className={
          "type-code overflow-x-auto p-4 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring " +
          (wrap ? "whitespace-pre-wrap wrap-anywhere" : "whitespace-pre")
        }
      >
        <code className="type-code" data-language={language}>
          {children}
        </code>
      </pre>
    </div>
  );
}
