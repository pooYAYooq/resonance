"use client";

import { useEffect, useState } from "react";
import { CodeLines } from "./CodeLines";
import { CodeBlock } from "./CodeBlock";
import { normalizeCodeLanguage } from "@/lib/code-languages";
import {
  highlightCode,
  type HighlightedCode,
} from "@/lib/shiki/highlight-code";

/**
 * Client-side counterpart to the server `HighlightedCode`, used by the Review
 * preview. Highlighting is loaded after mount, so the raw code renders first.
 */
export function HighlightedCodeClient({
  code,
  language,
}: {
  code: string;
  language: unknown;
}) {
  const [lines, setLines] = useState<HighlightedCode | null>(null);
  const normalizedLanguage = normalizeCodeLanguage(language);

  useEffect(() => {
    let active = true;
    void highlightCode(code, language).then((result) => {
      if (active) setLines(result);
    });
    return () => {
      active = false;
    };
  }, [code, language]);

  return (
    <CodeBlock code={code} language={normalizedLanguage}>
      <CodeLines code={code} lines={lines} />
    </CodeBlock>
  );
}
