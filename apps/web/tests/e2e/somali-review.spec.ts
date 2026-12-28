import { test, expect } from "@playwright/test";
import { emptySharedState } from "../../src/lib/shared";
import { emptySharedCommunity } from "../../src/lib/shared-community";
import { emptyRatings } from "../../src/lib/somali-review";
import packets from "../../src/lib/review-prompts";
import { readFile } from "node:fs/promises";
test("review from home on a phone, optional teacher consent stays separate", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const posted: Record<string, unknown>[] = [];
  await page.route("**/api/somali-reviews", (route) => {
    const data = route.request().postDataJSON();
    posted.push(data);
    return route.fulfill({ status: 201, json: { receipt: data.receipt } });
  });
  await page.goto("/");
  await page.locator("main a[href='/review']").first().click();
  await page.getByRole("button", { name: "English", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "I washed the blue blanket yesterday." }),
  ).toBeVisible();
  await expect(page.getByText("v51", { exact: true })).toHaveCount(0);
  await page.locator("main select:visible").first().selectOption("0");
  await page.getByRole("button", { name: /Next/ }).click();
  await page.getByRole("button", { name: "Previous" }).click();
  await expect(page.locator("main select:visible").first()).toHaveValue("0");
  const submit = page.getByRole("button", { name: "Submit review" });
  await expect(submit).toBeDisabled();
  await page.getByRole("checkbox").check();
  await submit.click();
  await expect(page.getByText("Thank you!")).toBeVisible();
  await page.getByRole("button", { name: /Teaching pairs/ }).click();
  await page.locator("main textarea:visible").fill("Synthetic correction");
  await page.getByRole("checkbox").first().check();
  await page.getByRole("checkbox").last().check();
  await submit.click();
  await expect(page.getByText("Thank you!").filter({ visible: true })).toBeVisible();
  expect(posted[0]).toMatchObject({
    consent: { future_training: false },
    fields: { "Q01A-meaning": "0" },
  });
  expect(posted[1]).toMatchObject({
    consent: { future_training: true },
    fields: { "T745-note": "Synthetic correction" },
  });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
test("private inbox displays a review and exports the offline format", async ({ page }) => {
  const row = {
    ...{ packet: packets[0].packet, version: packets[0].version },
    fields: { ...emptyRatings(packets[0]), "Q01A-meaning": "1", "Q01-note": "Synthetic feedback" },
    schema: "qaamuus-review-1",
    synthetic: false,
    receipt: crypto.randomUUID(),
    consent: { private_review: true, future_training: false },
  };
  await page.route("**/api/workspace", (route) =>
    route.fulfill({
      json: {
        ...emptySharedState,
        configured: true,
        user: { id: "11111111-1111-4111-8111-111111111111" },
        profile: { display_name: "Test" },
        roles: ["technical_admin"],
      },
    }),
  );
  await page.route("**/api/community", (route) => route.fulfill({ json: emptySharedCommunity }));
  await page.route("**/api/somali-reviews?*", (route) =>
    route.fulfill({
      json: {
        more: false,
        progress: [{ id: "V52-fe8af811d3", approved: 2, corrected: 1, rejected: 0 }],
        rows: [{ ...row, created_at: "2026-12-28T00:00:00Z" }],
      },
    }),
  );
  await page.goto("/admin/somali-reviews");
  await expect(page.getByText("1 / 500 reviewed")).toBeVisible();
  await page.locator("summary").filter({ hasText: row.receipt }).click();
  await expect(page.getByText(/Synthetic feedback/)).toBeVisible();
  await expect(page.getByText("Q01A · Blind answer")).toBeVisible();
  const testKey = Object.fromEntries(
    packets[0].items.flatMap((item) => item.answers.map((a) => [a.code, ["Synthetic label"]])),
  );
  await page.locator('input[type="file"]').setInputFiles({
    name: "key.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(testKey)),
  });
  await expect(page.getByText("Q01A · Synthetic label")).toBeVisible();
  const pending = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export private JSON" }).click();
  const file = await pending;
  expect(JSON.parse(await readFile(await file.path(), "utf8"))).toEqual(row);
});

test("mobile original translations reset consent after each receipt", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 820 });
  const flags: boolean[] = [];
  await page.route("**/api/somali-reviews", (route) => {
    const d = route.request().postDataJSON();
    flags.push(d.consent.future_training);
    return route.fulfill({ status: 201, json: { receipt: d.receipt } });
  });
  await page.goto("/review");
  await page.getByRole("button", { name: "English", exact: true }).click();
  await page.getByRole("button", { name: "Add a translation" }).click();
  for (const opt of [true, false]) {
    await page.getByLabel(/English ·/).fill("Test sentence");
    await page.getByLabel(/Af Soomaali ·/).fill("Tijaabo");
    const send = page.getByRole("button", { name: "Submit translation" });
    await expect(send).toBeDisabled();
    await page.getByLabel(/I wrote both/).check();
    const training = page.getByLabel(/Optional. QaamuusAI/);
    await expect(training).not.toBeChecked();
    if (opt) await training.check();
    await send.click();
    await page.getByRole("button", { name: "Add another" }).click();
  }
  expect(flags).toEqual([true, false]);
});

test("five drafts on mobile with correction and fresh batch", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 820 });
  await page.route("**/api/somali-reviews", (route) => {
    const d = route.request().postDataJSON();
    expect(d.consent.future_training).toBe(true);
    expect(Object.values(d.fields)).toEqual([
      "correct:Tijaabo",
      "reject",
      "approve",
      "approve",
      "approve",
    ]);
    return route.fulfill({ status: 201, json: { receipt: d.receipt } });
  });
  await page.goto("/review");
  await page.getByRole("button", { name: "English", exact: true }).click();
  await page.getByRole("button", { name: "Review 5 drafts" }).click();
  const cards = page.locator("fieldset:visible");
  await expect(cards).toHaveCount(5);
  const before = await cards.locator("legend").allTextContents();
  const send = page.getByRole("button", { name: "Submit 5 reviews" });
  for (const [i, name] of ["Correct", "Reject", "Approve", "Approve", "Approve"].entries())
    await cards.nth(i).getByRole("button", { name, exact: true }).click();
  await page.getByLabel(/private storage and review of this batch/).check();
  await expect(send).toBeDisabled();
  await page.getByLabel(/Write the corrected/).fill("Tijaabo");
  await page.getByLabel(/Optional. QaamuusAI may train/).check();
  await expect(
    page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  ).resolves.toBe(true);
  await send.click();
  await page.getByRole("button", { name: "Review another 5" }).click();
  await expect(send).toBeDisabled();
  const all = [...before, ...(await cards.locator("legend").allTextContents())].map((x) =>
    x.slice(3),
  );
  expect(new Set(all).size).toBe(10);
});
