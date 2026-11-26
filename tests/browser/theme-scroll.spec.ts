import { expect, test, type Locator, type Page } from "@playwright/test";

// Locator.click() can scroll a sticky control into view before the click.
async function clickInViewport(page: Page, target: Locator) {
  await expect(target).toBeInViewport();
  const bounds = await target.boundingBox();
  if (!bounds) throw new Error("Control has no visible bounds");
  await page.mouse.click(
    bounds.x + bounds.width / 2,
    bounds.y + bounds.height / 2,
  );
}

test.use({ colorScheme: "light" });

for (const theme of ["dark", "light"]) {
  test(`switching to ${theme} preserves the reader's position`, async ({
    page,
  }) => {
    const initial = theme === "dark" ? "light" : "dark";
    await page.addInitScript(
      (value) => localStorage.setItem("theme", value),
      initial,
    );
    await page.goto("http://localhost:3000/");
    const root = page.locator("html");
    const toggle = page.getByRole("button", { name: "Toggle theme" });
    await expect(root).toHaveClass(new RegExp(`\\b${initial}\\b`));
    await page.evaluate(() => window.scrollTo(0, 650));
    const scrollY = () => page.evaluate(() => window.scrollY);
    expect(await scrollY()).toBe(650);
    await clickInViewport(page, toggle);
    const item = page.getByRole("menuitem", {
      name: new RegExp(`^${theme}$`, "i"),
    });
    await expect(item).toBeVisible();
    expect(await scrollY()).toBe(650);
    await clickInViewport(page, item);
    await expect(root).toHaveClass(new RegExp(`\\b${theme}\\b`));
    await expect(toggle).toBeFocused();
    expect(await scrollY()).toBe(650);
  });
}
