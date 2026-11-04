import { normalizeCodeLanguage } from "../code-languages";
import {
  createHighlighter,
  type Highlighter,
} from "./code-highlighter.generated";
import { accessibleSyntaxColour } from "./accessible-colour";

const EDITOR_THEMES = {
  light: "github-light",
  dark: "github-dark",
} as const;

let readerCodeHighlighterPromise:
  | ReturnType<typeof createHighlighter>
  | undefined;

function getReaderCodeHighlighter() {
  readerCodeHighlighterPromise ??= createHighlighter({
    themes: ["github-dark", "github-light"],
    langs: [],
  });
  return readerCodeHighlighterPromise;
}

let editorCodeHighlighterPromise: Promise<Highlighter> | undefined;

export type HighlightedCodeToken = {
  content: string;
  lightColor: string;
  darkColor: string;
};

export type HighlightedCode = HighlightedCodeToken[][];

/**
 * BlockNote's live parser always reads a single inline token colour. Return
 * both accessible theme colours as CSS variables instead, so the editor can
 * switch themes without re-tokenizing and keeps the same readability floor as
 * the reader.
 */
function createThemeAwareEditorHighlighter(highlighter: Highlighter) {
  const codeToTokens: Highlighter["codeToTokens"] = (code, options) => {
    const result = highlighter.codeToTokens(code, {
      lang: options.lang,
      themes: EDITOR_THEMES,
      defaultColor: false,
    });

    return {
      ...result,
      tokens: result.tokens.map((line) =>
        line.map((token) => {
          const styles = token.htmlStyle;
          if (!styles) return token;
          const light = styles["--shiki-light"];
          const dark = styles["--shiki-dark"];
          return {
            ...token,
            htmlStyle: {
              ...styles,
              ...(light && {
                "--shiki-light": accessibleSyntaxColour(light, "light"),
              }),
              ...(dark && {
                "--shiki-dark": accessibleSyntaxColour(dark, "dark"),
              }),
            },
          };
        }),
      ),
      fg: undefined,
      bg: undefined,
      rootStyle: false,
    };
  };

  return new Proxy(highlighter, {
    get(target, property, receiver) {
      return property === "codeToTokens"
        ? codeToTokens
        : Reflect.get(target, property, receiver);
    },
  });
}

export function createEditorCodeHighlighter() {
  editorCodeHighlighterPromise ??= createHighlighter({
    themes: ["github-light", "github-dark"],
    langs: [],
  }).then(createThemeAwareEditorHighlighter);
  return editorCodeHighlighterPromise;
}

export async function highlightCode(
  code: string,
  language: unknown,
): Promise<HighlightedCode | null> {
  const normalizedLanguage = normalizeCodeLanguage(language);
  if (normalizedLanguage === "text") return null;

  try {
    const highlighter = await getReaderCodeHighlighter();
    await highlighter.loadLanguage(normalizedLanguage);

    const themedTokens = highlighter.codeToTokensWithThemes(code, {
      lang: normalizedLanguage,
      themes: {
        light: "github-light",
        dark: "github-dark",
      },
    });

    return themedTokens.map((line) =>
      line.map((token) => {
        return {
          content: token.content,
          lightColor: accessibleSyntaxColour(
            token.variants.light?.color ?? "inherit",
            "light",
          ),
          darkColor: accessibleSyntaxColour(
            token.variants.dark?.color ?? "inherit",
            "dark",
          ),
        };
      }),
    );
  } catch {
    return null;
  }
}
