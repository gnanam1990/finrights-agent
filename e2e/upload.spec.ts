import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test, type Request } from "@playwright/test";

const SAMPLE_CSV = readFileSync(join(process.cwd(), "public", "samples", "finrights-synthetic-statement.csv"));

/** Every request the page makes, so a test can prove the file never left the browser. */
let requests: Request[] = [];

test.beforeEach(async ({ page }) => {
  requests = [];
  page.on("request", (req) => requests.push(req));
  await page.goto("/upload");
});

test.afterEach(() => {
  const foreign = requests.map((r) => new URL(r.url()).hostname).filter((h) => h !== "127.0.0.1" && h !== "localhost");
  expect(foreign).toEqual([]);
});

test("Choose File opens the file picker", async ({ page }) => {
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Choose File" }).click();
  expect((await chooser).isMultiple()).toBe(false);
});

test("parses a CSV statement in the browser and lists its disputes", async ({ page }) => {
  const before = requests.length;
  await page.getByLabel("Statement file").setInputFiles({
    name: "finrights-synthetic-statement.csv",
    mimeType: "text/csv",
    buffer: SAMPLE_CSV,
  });

  const result = page.getByTestId("upload-result");
  await expect(result).toContainText("FinRights Demo Bank (synthetic)");
  await expect(result).toContainText("XXXX1234");
  await expect(result.getByTestId("upload-dispute")).toHaveCount(5);
  await expect(result).toContainText("Annual fee on a lifetime-free card");
  await expect(result).toContainText("₹1,770.00");
  await expect(result.getByRole("row")).toHaveCount(15);
  await expect(result).toContainText("Not legal advice");

  // Parsing made no request at all: nothing was uploaded.
  const after = requests.slice(before);
  expect(after.filter((r) => r.method() !== "GET")).toEqual([]);
  expect(after.filter((r) => (r.postData() ?? "").includes("STREAMFLIX"))).toEqual([]);
});

test("a PDF gets a clear message and the synthetic sample instead", async ({ page }) => {
  await page.getByLabel("Statement file").setInputFiles({
    name: "statement.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from("%PDF-1.7\n"),
  });
  await expect(page.getByTestId("upload-error")).toContainText("PDF statements are not read yet");

  await page.getByRole("button", { name: "Use the synthetic sample" }).click();
  await expect(page.getByTestId("upload-error")).toHaveCount(0);
  await expect(page.getByTestId("upload-result").getByTestId("upload-dispute")).toHaveCount(5);
  await expect(page.getByRole("link", { name: "Ask about the synthetic sample case" })).toHaveAttribute(
    "href",
    "/statement/SYN-1001",
  );
});

test("a CSV it cannot read names the problem", async ({ page }) => {
  await page.getByLabel("Statement file").setInputFiles({
    name: "export.csv",
    mimeType: "text/csv",
    buffer: Buffer.from("a,b,c\n1,2,3\n"),
  });
  await expect(page.getByTestId("upload-error")).toContainText("no header row found");
  await expect(page.getByRole("button", { name: "Use the synthetic sample" })).toBeVisible();
});
