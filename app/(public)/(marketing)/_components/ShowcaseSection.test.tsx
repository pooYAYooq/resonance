import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ShowcaseSection } from "./ShowcaseSection";

const quote =
  "The second is a conversation with the reader. Most of the work happens in between, in the quiet where no one is watching.";

describe("landing showcase", () => {
  it("uses one preview frame with three selectable stages", () => {
    render(<ShowcaseSection />);

    const draftTab = screen.getByRole("tab", { name: /Draft in the editor/ });
    const reviewTab = screen.getByRole("tab", { name: /Review your post/ });
    const publishedTab = screen.getByRole("tab", {
      name: /Published for readers/,
    });

    expect(within(draftTab).getByText("01")).toHaveClass("text-primary");
    expect(within(reviewTab).getByText("02")).toHaveClass("text-primary");
    expect(within(publishedTab).getByText("03")).toHaveClass("text-primary");
    expect(draftTab).toHaveAttribute("aria-selected", "true");
    expect(reviewTab).toHaveAttribute("aria-selected", "false");
    expect(publishedTab).toHaveAttribute("aria-selected", "false");

    expect(screen.getByTestId("showcase-card")).toHaveClass("rounded-[2px]");
    const draftPanel = screen.getByTestId("panel-draft");
    expect(draftPanel).toBeVisible();
    expect(screen.getByTestId("panel-review")).not.toBeVisible();
    expect(screen.getByTestId("panel-published")).not.toBeVisible();
    expect(within(draftPanel).getByTestId("draft-mock")).toHaveAttribute(
      "aria-hidden",
      "true",
    );
    expect(within(draftPanel).getByText("Draft")).toBeInTheDocument();
    expect(within(draftPanel).getByText("Save draft")).toBeInTheDocument();
    expect(
      within(draftPanel).getByText("Review for publication"),
    ).toBeInTheDocument();
    expect(within(draftPanel).getByText(quote).tagName).toBe("BLOCKQUOTE");
    expect(within(draftPanel).getByText(quote)).toHaveClass(
      "border-border",
      "text-muted-foreground",
    );
    expect(
      within(draftPanel).getByText("A cover is required to publish."),
    ).toBeInTheDocument();
    expect(within(draftPanel).getByText("Replace cover")).toBeInTheDocument();
    expect(within(draftPanel).getByText("Remove cover")).toBeInTheDocument();
    expect(within(draftPanel).getByText("Post details")).toBeInTheDocument();
    expect(within(draftPanel).getByText("Tags")).toBeInTheDocument();
    expect(within(draftPanel).getByText("Choose up to 5.")).toBeInTheDocument();
    expect(within(draftPanel).getByText("2 / 5")).toBeInTheDocument();
    expect(
      within(draftPanel).getByText("Design").closest("[data-tag]"),
    ).toHaveAttribute("data-selected", "true");
    expect(
      within(draftPanel).getByText("Culture").closest("[data-tag]"),
    ).toHaveAttribute("data-selected", "true");
    expect(draftPanel.querySelectorAll("button, a, input")).toHaveLength(0);

    fireEvent.click(reviewTab);
    expect(reviewTab).toHaveAttribute("aria-selected", "true");
    expect(screen.getByTestId("panel-review")).toBeVisible();
    expect(draftPanel).not.toBeVisible();
    expect(
      screen.getByRole("heading", { name: "Review before publishing." }),
    ).toBeInTheDocument();
    const reviewPanel = screen.getByTestId("panel-review");
    expect(within(reviewPanel).getByTestId("review-mock")).toHaveAttribute(
      "aria-hidden",
      "true",
    );
    expect(
      within(reviewPanel).getByText("Back to editing"),
    ).toBeInTheDocument();
    expect(within(reviewPanel).getByText("Preview")).toBeInTheDocument();
    expect(within(reviewPanel).getByText("Publish")).toBeInTheDocument();
    expect(
      within(reviewPanel).getByText("Not published yet"),
    ).toBeInTheDocument();
    expect(within(reviewPanel).getByText(quote)).toHaveClass(
      "border-border",
      "italic",
      "text-muted-foreground",
    );
    expect(within(reviewPanel).getByText("Design")).toBeInTheDocument();
    expect(within(reviewPanel).getByText("Culture")).toBeInTheDocument();
    expect(reviewPanel.querySelectorAll("button, a, input")).toHaveLength(0);

    fireEvent.click(publishedTab);
    expect(publishedTab).toHaveAttribute("aria-selected", "true");
    const publishedPanel = screen.getByTestId("panel-published");
    expect(publishedPanel).toBeVisible();
    expect(reviewPanel).not.toBeVisible();
    expect(
      screen.getByRole("heading", { name: "Share it with readers." }),
    ).toBeInTheDocument();
    expect(
      within(publishedPanel).getByTestId("published-mock"),
    ).toHaveAttribute("aria-hidden", "true");
    expect(
      within(publishedPanel).getByText("Back to Blog"),
    ).toBeInTheDocument();
    expect(
      within(publishedPanel).getByText("Published on:"),
    ).toBeInTheDocument();
    expect(within(publishedPanel).getByText("Follow")).toBeInTheDocument();
    expect(within(publishedPanel).getByText("Like")).toBeInTheDocument();
    expect(within(publishedPanel).getByText("Save")).toBeInTheDocument();
    expect(within(publishedPanel).getByText("12 comments")).toBeInTheDocument();
    expect(within(publishedPanel).getByText("Discussion")).toBeInTheDocument();
    expect(within(publishedPanel).getByText("Jonah Reed")).toBeInTheDocument();
    expect(publishedPanel.querySelectorAll("button, a, input")).toHaveLength(0);

    const title = within(publishedPanel).getByText(
      "The Quiet Work of Revision",
    );
    const author = within(publishedPanel).getByText("Mara Ellison");
    const topics = within(publishedPanel).getByText("Design");
    expect(
      title.compareDocumentPosition(author) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
      author.compareDocumentPosition(topics) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it("moves between stages with the arrow keys", () => {
    render(<ShowcaseSection />);

    const draftTab = screen.getByRole("tab", { name: /Draft in the editor/ });
    const reviewTab = screen.getByRole("tab", { name: /Review your post/ });
    draftTab.focus();
    fireEvent.keyDown(draftTab, { key: "ArrowDown" });

    expect(reviewTab).toHaveFocus();
    expect(reviewTab).toHaveAttribute("aria-selected", "true");
    expect(screen.getByTestId("panel-review")).toBeVisible();
  });
});
