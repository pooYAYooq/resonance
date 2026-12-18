import { CodeLines } from "./CodeLines";
import { CodeBlock } from "./CodeBlock";
import { normalizeCodeLanguage } from "@/lib/code-languages";
import { highlightCode } from "@/lib/shiki/highlight-code";

type HighlightedCodeProps = {
  code: string;
  language: unknown;
};

export async function HighlightedCode({
  code,
  language,
}: HighlightedCodeProps) {
  const normalizedLanguage = normalizeCodeLanguage(language);
  let lines;

  try {
    lines = await highlightCode(code, normalizedLanguage);
  } catch {
    lines = null;
  }

  return (
    <CodeBlock code={code} language={normalizedLanguage}>
      <CodeLines code={code} lines={lines} />
    </CodeBlock>
  );
}
