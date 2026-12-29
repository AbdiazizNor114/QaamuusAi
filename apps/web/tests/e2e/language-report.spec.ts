import { test, expect } from "@playwright/test";
import { emptySharedState } from "../../src/lib/shared";
import { emptySharedCommunity } from "../../src/lib/shared-community";
import { freeChatModel } from "../../src/lib/chat-contract";
test.use({ viewport: { width: 320, height: 740 }, hasTouch: true });
test("mobile chat shares only a chosen excerpt, then terms enter private review", async ({
  page,
}) => {
  const reports: Record<string, unknown>[] = [];
  await page.route("**/api/assistant", (r) =>
    r.fulfill({ json: { configured: true, answer: "Eray khaldan. Other sentence." } }),
  );
  await page.route("**/api/somali-reviews", (r) => {
    reports.push(r.request().postDataJSON());
    return r.fulfill({ status: 201, json: { receipt: "test" } });
  });
  await page.goto("/ai");
  await page.getByRole("button", { name: "Ask QaamuusAI", exact: true }).click();
  await page.getByRole("checkbox").check();
  await page.getByLabel("Your question", { exact: true }).fill("Do not include this");
  await page.getByRole("button", { name: "Send", exact: true }).click();
  const form = page.getByRole("dialog", { name: "Report a language mistake" });
  const launch = page.getByRole("button", { name: "Report a language mistake" });
  await launch.click();
  await expect(form.getByLabel("Answer excerpt to send")).toHaveValue("");
  await form.getByLabel("Issue").selectOption("spelling");
  await form.getByLabel("Suggested correction").fill("Sax");
  await form.getByLabel("Answer excerpt to send").fill("Other text");
  const submit = form.getByRole("button", { name: "Submit report" });
  await submit.click();
  expect(reports).toHaveLength(0);
  await form.getByLabel(/I consent/).check();
  await submit.click();
  await expect(form.getByRole("alert")).toBeVisible();
  await form.getByLabel("Answer excerpt to send").fill("Eray khaldan");
  expect(await form.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
  await submit.click();
  await expect(form.getByText(/Pending human/)).toBeVisible();
  expect(reports[0].fields).toEqual({
    target: freeChatModel,
    issue: "spelling",
    correction: "Sax",
    notes: "",
    excerpt: "Eray khaldan",
  });
  expect(JSON.stringify(reports)).not.toMatch(/Do not include|Other sentence/);
  expect(reports[0].consent).toEqual({ private_review: true, future_training: false });
  await form.getByText("Close", { exact: true }).click();
  await expect(page.getByText("Eray khaldan. Other sentence.")).toBeVisible();
  await page.route("**/api/public", (r) =>
    r.fulfill({ json: { entries: [], articles: [], releases: [], configured: true } }),
  );
  await page.goto("/technology");
  await page
    .locator(".commons-term-row")
    .filter({ hasText: "overview" })
    .getByText("Report a language mistake")
    .click();
  await expect(form.getByLabel("Answer excerpt to send")).toHaveCount(0);
  await form.getByLabel("Issue").selectOption("translation");
  await form.getByLabel("Suggested correction").fill("Dulmar");
  await form.getByLabel(/I consent/).check();
  await form.getByLabel(/I own/).check();
  await submit.click();
  await expect(form.getByText(/Pending human/)).toBeVisible();
  expect(reports[1].fields).toMatchObject({
    target: "tech-navigation-overview",
    correction: "Dulmar",
    excerpt: "",
  });
  expect(reports[1].consent).toMatchObject({ future_training: true });
  await page.route("**/api/workspace", (r) =>
    r.fulfill({
      json: {
        ...emptySharedState,
        configured: true,
        user: { id: "11111111-1111-4111-8111-111111111111" },
        profile: { display_name: "Test" },
        roles: ["technical_admin"],
      },
    }),
  );
  await page.route("**/api/community", (r) => r.fulfill({ json: emptySharedCommunity }));
  let pending = true;
  await page.route("**/api/somali-reviews?*", (r) => {
    if (r.request().method() === "PATCH") {
      expect(r.request().url()).toContain("decision=reviewed");
      pending = false;
      return r.fulfill({ json: { status: "reviewed" } });
    }
    return r.fulfill({
      json: {
        more: false,
        progress: [],
        rows: pending
          ? [{ ...reports[1], created_at: new Date().toISOString(), report_status: "pending" }]
          : [],
      },
    });
  });
  await page.goto("/admin/somali-reviews");
  await page.getByLabel("Pending language reports only").check();
  await page.locator("summary").filter({ hasText: "05-Language-Report" }).click();
  await expect(page.getByText(/Suggestion · Dulmar/)).toBeVisible();
  await page.getByRole("button", { name: "Mark reviewed" }).click();
  await expect(page.getByText("No submissions on this page.")).toBeVisible();
});
