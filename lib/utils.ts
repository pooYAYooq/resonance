import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

// Match the application spacing aliases in app/globals.css so consumer spacing
// overrides keep working when a primitive supplies a numeric default.
const twMerge = extendTailwindMerge({
  extend: {
    theme: {
      spacing: [
        "page-gutter",
        "page-gutter-md",
        "page-gutter-lg",
        "page-block",
        "page-block-md",
        "page-block-lg",
        "section",
        "subsection",
        "stack",
        "stack-tight",
        "inline",
        "inline-tight",
        "card",
        "card-stack",
        "panel",
        "form",
        "field",
        "field-support",
        "actions",
        "dialog",
        "dialog-stack",
        "menu",
      ],
    },
  },
});

/**
 * Merges class names using clsx and tailwind-merge to handle Tailwind CSS conflicts.
 *
 * @param inputs - Class names to merge
 * @returns Merged class name string with resolved Tailwind conflicts
 */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
