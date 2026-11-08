import { existsSync } from "node:fs";
import { expect, test, type Browser } from "@playwright/test";

// One user flow through the real app: two people in two browsers, one message sent live,
// and the unread count clearing when it is read. Runs against the whole stack.
if (existsSync(".env")) process.loadEnvFile(".env");
const ADMIN_USERNAME = process.env.ADMIN_USERNAME ?? "admin";
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD ?? "admin-dev-password";
const PASSWORD = "password123";

// Each browser context is a separate, clean profile: its own localStorage, so its own login.
async function logIn(browser: Browser, username: string) {
  const page = await (await browser.newContext()).newPage();
  await page.goto("/login");
  await page.getByLabel("Username").fill(username);
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page.getByRole("link", { name: "New conversation" })).toBeVisible();
  return page;
}

test("E1: a message reaches the other person live, and their unread count clears once they read it", async ({
  browser,
  request,
}) => {
  // Setup through the API, not the UI: the admin creates the two users this test needs.
  // A random suffix per run, so the test never collides with users from another run.
  const run = crypto.randomUUID().slice(0, 8);
  const ana = { username: `e2e_ana_${run}`, displayName: `Ana ${run}` };
  const ben = { username: `e2e_ben_${run}`, displayName: `Ben ${run}` };

  const login = await request.post("/api/auth/login", {
    data: { username: ADMIN_USERNAME, password: ADMIN_PASSWORD },
  });
  expect(login.status()).toBe(200);
  const { accessToken } = await login.json();
  for (const user of [ana, ben]) {
    const created = await request.post("/api/users", {
      headers: { Authorization: `Bearer ${accessToken}` },
      data: { ...user, password: PASSWORD },
    });
    expect(created.status()).toBe(201);
  }

  // Ben is already logged in, looking at his (empty) conversation list.
  const benPage = await logIn(browser, ben.username);

  // Ana starts a direct conversation with Ben and sends a message.
  const anaPage = await logIn(browser, ana.username);
  await anaPage.getByRole("link", { name: "New conversation" }).click();
  await anaPage.getByRole("checkbox", { name: ben.displayName }).check();
  await anaPage.getByRole("button", { name: "Start conversation" }).click();
  await anaPage.getByRole("textbox", { name: "Message" }).fill("Hello from Ana");
  await anaPage.getByRole("textbox", { name: "Message" }).press("Enter");
  await expect(anaPage.getByText("Hello from Ana")).toBeVisible();
  await expect(anaPage.getByText("Sending...")).toBeHidden(); // the server confirmed it

  // Without a reload, Ben's list shows the new conversation with one unread message.
  const row = benPage.getByRole("link", { name: ana.displayName });
  await expect(row).toContainText("Hello from Ana");
  await expect(row.locator('[data-slot="badge"]')).toHaveText("1");

  // Ben opens it and reads the message; back on the list, the unread badge is gone.
  await row.click();
  await expect(benPage.getByText("Hello from Ana")).toBeVisible();
  await benPage.getByRole("link", { name: "Back to conversations" }).click();
  // Wait for the row first: while the list is still loading the row doesn't exist, and
  // "no badge in the row" would pass for the wrong reason.
  await expect(row).toBeVisible();
  await expect(row.locator('[data-slot="badge"]')).toHaveCount(0);
});
