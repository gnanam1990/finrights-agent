import { expect, test } from "@playwright/test";

const STATEMENT = "/statement/SYN-1001";

/** Hosts other than the app that a test's page contacted. Tests in this file run one at a time. */
let foreignHosts: string[] = [];

test.beforeEach(async ({ page }) => {
  foreignHosts = [];
  page.on("request", (req) => {
    const host = new URL(req.url()).hostname;
    if (host !== "127.0.0.1" && host !== "localhost") foreignHosts.push(host);
  });
});

test.afterEach(() => {
  // The page must never call a third party: no CDN, devtools or model calls from the browser.
  expect(foreignHosts).toEqual([]);
});

test("explains the 1,500 fee with a dispute card and evidence, labelled replay", async ({ page }) => {
  await page.goto(STATEMENT);
  await expect(page.getByText("Not legal advice", { exact: false }).first()).toBeVisible();
  await page.getByRole("button", { name: "Why is the 1,500 fee disputable?" }).click();

  const answer = page.getByTestId("ask-answer");
  await expect(page.getByTestId("mode-badge")).toContainText("Replay");
  const card = answer.getByTestId("dispute-card");
  await expect(card).toContainText("Annual fee on a lifetime-free card");
  await expect(card).toContainText("₹1,770.00");
  await expect(card).toContainText("DoR.AUT.REC.No.27/24.01.041/2022-23");
  await expect(answer).toContainText("Evidence for");

  // The only generated action scrolls to the dispute; the URL does not change.
  await card.getByRole("button", { name: "Show on statement" }).click();
  await expect(page.locator("#dispute-d-unexpected-fee-t11")).toBeFocused();
  await expect(page).toHaveURL(new RegExp(`${STATEMENT}$`));
});

test("drafts a complaint that cannot be sent from the page", async ({ page }) => {
  await page.goto(STATEMENT);
  await page.getByRole("button", { name: "Draft the complaint" }).click();
  const letter = page.getByTestId("letter-preview");
  await expect(letter).toContainText("Draft · not sent");
  await expect(letter).toContainText("XXXX1234");
  await expect(page.getByRole("button", { name: "Send to bank (needs your approval)" })).toBeDisabled();
});

test("shows the escalation timeline for the Ombudsman question", async ({ page }) => {
  await page.goto(STATEMENT);
  await page.getByRole("button", { name: "Can I go to the RBI Ombudsman?" }).click();
  const timeline = page.getByTestId("escalation-timeline");
  await expect(timeline).toContainText("RBI Ombudsman step");
  await expect(timeline).toContainText("Integrated Ombudsman Scheme, 2021");
});

test("lists every detected dispute for the overview question", async ({ page }) => {
  await page.goto(STATEMENT);
  await page.getByRole("button", { name: "What charges look wrong?" }).click();
  await expect(page.getByTestId("ask-answer").getByTestId("dispute-card")).toHaveCount(5);
  await page.getByText("View OpenUI Lang").click();
  await expect(page.getByText("root = Screen(", { exact: false })).toBeVisible();
});

test("dashboard shows computed counts and a compact ask", async ({ page }) => {
  await page.goto("/dashboard");
  await expect(page.getByText("Detected disputes", { exact: true }).locator("..")).toContainText("5");
  await page.getByRole("button", { name: "What charges look wrong?" }).click();
  await expect(page.getByTestId("dispute-card").first()).toBeVisible();
});

test("the ask API rejects oversized and malformed requests", async ({ request }) => {
  const big = await request.post("/api/ask", {
    data: { question: "x".repeat(6000), statementId: "SYN-1001" },
  });
  expect(big.status()).toBe(413);
  const bad = await request.post("/api/ask", { data: { question: "hi", statementId: "../etc" } });
  expect(bad.status()).toBe(400);
  const unknown = await request.post("/api/ask", { data: { question: "hi", statementId: "SYN-9999" } });
  expect(unknown.status()).toBe(404);
});
