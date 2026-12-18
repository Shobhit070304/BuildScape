import { test, expect } from "@playwright/test";

test.describe("BuildScape smoke flows", () => {
  test("homepage renders headline and links to projects and sample workspace", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("h1").first()).toBeVisible();
    await expect(page.getByRole("link", { name: /browse|explore|projects/i }).first()).toBeVisible();
  });

  test("sample workspace (/try) allows navigating phases and checking tasks", async ({ page }) => {
    await page.goto("/try");
    await expect(page.locator("h1").first()).toBeVisible();

    const skipTour = page.getByRole("button", { name: "Skip" });
    if (await skipTour.isVisible()) {
      await skipTour.click();
    }

    const nextButton = page.getByTitle("Next phase (])");
    await expect(nextButton).toBeVisible();
    await nextButton.click();

    await expect(page.getByText(/Phase 2\//i)).toBeVisible();
  });

  test("blog and login pages render cleanly", async ({ page }) => {
    await page.goto("/blog");
    await expect(page.locator("h1").first()).toBeVisible();

    await page.goto("/login");
    await expect(page.locator("h1").first()).toBeVisible();
  });
});
