import { expect, test } from "@playwright/test";
test("review drafts from home on mobile without publishing", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 });
  const payloads: {
    fields: { decision: string; target: string };
    consent: { future_training: boolean };
  }[] = [];
  await page.route("**/api/public", (r) =>
    r.fulfill({ json: { entries: [], articles: [], releases: [], configured: true } }),
  );
  await page.route("**/api/somali-reviews", (r) => {
    payloads.push(r.request().postDataJSON());
    return r.fulfill({ status: 201, json: { receipt: "ok" } });
  });
  await page.goto("/");
  for (const [section, action, count] of [
    ["Vocabulary", "Accept", 161],
    ["Grammar", "Correct", 452],
    ["Terminology", "Reject", 5],
  ] as const) {
    await page
      .getByRole("region", { name: "Review AI drafts" })
      .getByRole("link", { name: new RegExp(section) })
      .click();
    await expect(page.getByText(count + " results", { exact: true })).toBeVisible();
    if (section === "Vocabulary") {
      await page.getByLabel("Search drafts").fill("milk");
      await expect(page.getByText("caano", { exact: true })).toBeVisible();
    }
    if (section === "Grammar") {
      await page.getByLabel("Filter drafts").selectOption("Prohibition");
      await expect(page.getByText("113 results")).toBeVisible();
    }
    const card = page.getByRole("article").first();
    await card.getByRole("button", { name: action, exact: true }).click();
    if (action === "Correct") {
      await card.getByLabel("Corrected Somali").fill("Tijaabo");
      await card.getByLabel(/Optional —/).check();
    }
    await card.getByLabel(/I agree/).check();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    await card.getByRole("button", { name: "Send review" }).click();
    await expect(card.getByText(/Pending human/)).toBeVisible();
    expect(payloads.at(-1)?.fields.decision).toBe(action.toLowerCase());
    expect(payloads.at(-1)?.consent.future_training).toBe(action === "Correct");
  }
  await page.goto("/technology");
  await page.getByLabel("Search entries", { exact: true }).fill("Dulmar");
  await page.getByRole("link", { name: /Project suggestion · Dulmar/ }).click();
  await expect(page.locator("#tech-navigation-overview")).toContainText("Dulmar");
});
