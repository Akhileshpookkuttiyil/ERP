import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";
import test from "node:test";
import { MongoMemoryServer } from "mongodb-memory-server-core";
import { chromium } from "playwright-core";

const serverRequire = createRequire(new URL("../server/package.json", import.meta.url));
const clientRequire = createRequire(new URL("../client/package.json", import.meta.url));
const clientRoot = fileURLToPath(new URL("../client/", import.meta.url));
const mongoose = serverRequire("mongoose");
const { createApp } = serverRequire("./dist/app.js");
const { User } = serverRequire("./dist/models/User.js");
const { hashPassword } = serverRequire("./dist/modules/auth/auth.password.js");
const { createServer: createVite } = await import(pathToFileURL(clientRequire.resolve("vite")));

test("cookie sessions and the employee setup journey", async t => {
  const cleanup = [];
  t.after(async () => {
    for (const close of cleanup.reverse()) await close();
  });
  const mongo = await MongoMemoryServer.create({
    instance: { dbName: "talkism_m4_test", ip: "127.0.0.1", launchTimeout: 60000 }
  });
  // The only connection used by the User model points to this disposable local MongoDB.
  cleanup.push(() => mongo.stop());
  await mongoose.connect(mongo.getUri("talkism_m4_test"));
  cleanup.push(() => mongoose.disconnect());
  await User.init();
  const adminEmail = "admin@example.test";
  const adminPassword = randomBytes(16).toString("hex");
  const employeeEmail = "anu@example.test";
  const employeePassword = " " + randomBytes(12).toString("hex") + " ";
  await User.create({ name: "Demo Admin", email: adminEmail, role: "superadmin", status: "active", passwordHash: await hashPassword(adminPassword) });

  const http = createServer();
  await new Promise((resolve, reject) => http.once("error", reject).listen(0, "127.0.0.1", resolve));
  cleanup.push(() => new Promise(resolve => { http.close(resolve); http.closeAllConnections(); }));
  process.env.PORT = String(http.address().port);
  const vite = await createVite({ root: clientRoot, logLevel: "error", server: { host: "127.0.0.1", port: 0 } });
  cleanup.push(() => vite.close());
  await vite.listen();
  const origin = "http://127.0.0.1:" + vite.httpServer.address().port;
  http.on("request", createApp(randomBytes(32).toString("hex"), origin));
  const browser = await chromium.launch({ channel: process.env.TALKISM_BROWSER_CHANNEL || "msedge" });
  cleanup.push(() => browser.close());
  const admin = await browser.newContext({ baseURL: origin });
  const employee = await browser.newContext({ baseURL: origin, viewport: { width: 375, height: 812 } });
  const adminPage = await admin.newPage();
  const employeePage = await employee.newPage();

  async function signIn(page, email, password) {
    await page.getByLabel("Email", { exact: true }).fill(email);
    await page.getByLabel("Password", { exact: true }).fill(password);
    const response = page.waitForResponse(r => r.url().endsWith("/api/auth/login"));
    await page.getByRole("button", { name: "Sign in" }).click();
    return response;
  }
  async function noOverflow(page) {
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "Fits the viewport");
  }
  async function reloadWithSession(page) {
    const me = page.waitForResponse(r => r.url().endsWith("/api/auth/me"));
    await page.reload();
    assert.equal((await me).status(), 200);
  }

  await t.test("HTTPS origin sets and clears Secure cookies; CLI login can omit Origin", async () => {
    const secureApp = createApp(randomBytes(32).toString("hex"), "https://workspace.example");
    const listener = createServer(secureApp);
    await new Promise((resolve, reject) => listener.once("error", reject).listen(0, "127.0.0.1", resolve));
    try {
      const base = "http://127.0.0.1:" + listener.address().port + "/api/auth";
      const login = await fetch(base + "/login", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: adminEmail, password: adminPassword })
      });
      const logout = await fetch(base + "/logout", { method: "POST" });
      assert.equal(login.status, 200);
      assert.equal(logout.status, 204);
      for (const response of [login, logout]) {
        assert.ok(/; Secure(;|$)/i.test(response.headers.get("set-cookie")));
      }
    } finally {
      await new Promise(resolve => { listener.close(resolve); listener.closeAllConnections(); });
    }
  });

  await t.test("admin login, cookie attributes, initial directory and origin check", async () => {
    await adminPage.goto("/login");
    await adminPage.getByLabel("Email", { exact: true }).waitFor();
    assert.equal(await adminPage.getByRole("alert").count(), 0);
    const response = await signIn(adminPage, adminEmail, adminPassword);
    const data = await response.json();
    assert.deepEqual(Object.keys(data), ["user"]);
    assert.deepEqual(Object.keys(data.user).sort(), ["email", "id", "name", "role", "status"]);
    const header = await response.headerValue("set-cookie");
    assert.ok(header && /; HttpOnly/i.test(header) && /; SameSite=Lax/i.test(header) && /; Path=\/(;|$)/i.test(header));
    assert.ok(/; Max-Age=3600(;|$)/i.test(header) && !/; (Domain=|Secure)/i.test(header));
    assert.ok(!(await adminPage.evaluate(() => document.cookie)).includes("talkism_session="));
    await adminPage.waitForURL("**/admin/employees");
    await adminPage.getByText("No employees yet").waitFor();
    // A second loopback port is a different browser origin. A real form POST supplies Origin automatically.
    const foreignPage = await admin.newPage();
    const foreignOrigin = "http://127.0.0.1:" + http.address().port;
    await foreignPage.route(foreignOrigin + "/form", route => route.fulfill({
      contentType: "text/html",
      body: `<form action="${origin}/api/auth/logout" method="post"><button>Submit</button></form>`
    }));
    await foreignPage.goto(foreignOrigin + "/form");
    const write = foreignPage.waitForResponse(r => r.url() === origin + "/api/auth/logout");
    await foreignPage.getByRole("button", { name: "Submit" }).click();
    const denied = await write;
    assert.equal(await denied.request().headerValue("origin"), foreignOrigin);
    assert.equal(denied.status(), 403);
    await foreignPage.close();
    assert.equal((await admin.request.get("/api/auth/me")).status(), 200);
  });
  await t.test("add Anu, handle duplicate and retain entered form values", async () => {
    for (const duplicate of [false, true]) {
      await adminPage.getByRole("button", { name: "Add employee" }).click();
      await adminPage.getByLabel("Name", { exact: true }).fill("Anu");
      await adminPage.getByLabel("Email", { exact: true }).fill(employeeEmail);
      await adminPage.getByLabel("Department").fill("Operations");
      await adminPage.getByLabel("Designation").fill("Analyst");
      const submitted = adminPage.waitForResponse(r => r.url().endsWith("/api/employees") && r.request().method() === "POST");
      await adminPage.getByRole("button", { name: "Save employee" }).click();
      assert.equal((await submitted).status(), duplicate ? 409 : 201);
      if (duplicate) {
        await adminPage.getByText("Email already in use").waitFor();
        assert.equal(await adminPage.getByLabel("Department").inputValue(), "Operations");
        assert.equal(await adminPage.getByLabel("Email", { exact: true }).inputValue(), employeeEmail);
        await adminPage.getByRole("button", { name: "Cancel" }).click();
      }
    }
    await adminPage.getByText("Pending setup").waitFor();
  });
  await t.test("Anu activates, signs in on mobile, refreshes and has employee permissions", async () => {
    await employeePage.goto("/login");
    await employeePage.getByRole("link", { name: "First time? Set up your account" }).click();
    await employeePage.getByLabel("Registered email").fill(employeeEmail);
    await employeePage.getByLabel("Choose password").fill(employeePassword);
    await employeePage.getByLabel("Confirm password").fill("mismatch");
    await employeePage.getByRole("button", { name: "Activate account" }).click();
    await employeePage.getByText("Passwords must match.").waitFor();
    await employeePage.getByLabel("Confirm password").fill(employeePassword);
    const activation = employeePage.waitForRequest(r => r.url().endsWith("/api/auth/activate"));
    await employeePage.getByRole("button", { name: "Activate account" }).click();
    const payload = (await activation).postDataJSON();
    assert.deepEqual(Object.keys(payload).sort(), ["email", "password"]);
    assert.ok(payload.password === employeePassword);
    await employeePage.getByText("Account activated. Sign in with your new password.").waitFor();
    assert.ok((await employeePage.getByLabel("Password", { exact: true }).inputValue()).length === 0);
    const login = await signIn(employeePage, employeeEmail, employeePassword);
    assert.equal(login.status(), 200);
    assert.ok(login.request().postDataJSON().password === employeePassword);
    await employeePage.waitForURL("**/profile");
    await reloadWithSession(employeePage);
    await employeePage.getByRole("heading", { name: "Anu" }).waitFor();
    for (const value of [employeeEmail, "Employee", "Active"]) await employeePage.locator("dd").getByText(value, { exact: true }).waitFor();
    await noOverflow(employeePage);
    await employeePage.goto("/admin/employees");
    await employeePage.waitForURL("**/profile");
    assert.equal((await employee.request.get("/api/employees")).status(), 403);
    assert.equal((await employee.request.post("/api/employees", { data: { name: "Test", email: "test@example.test" } })).status(), 403);
    await reloadWithSession(adminPage);
    const row = adminPage.getByRole("row").filter({ hasText: employeeEmail });
    await row.getByText("Active", { exact: true }).waitFor();
    await adminPage.setViewportSize({ width: 375, height: 812 });
    await noOverflow(adminPage);
    assert.ok(await row.getByText("Operations").isVisible());
  });
  await t.test("logout clears the cookie and a protected 401 clears stale directory data", async () => {
    const logout = employeePage.waitForResponse(r => r.url().endsWith("/api/auth/logout"));
    await employeePage.getByRole("button", { name: "Log out" }).click();
    const response = await logout;
    assert.equal(response.status(), 204);
    const cleared = await response.headerValue("set-cookie");
    assert.ok(cleared && /Path=\//i.test(cleared) && /HttpOnly/i.test(cleared) && /SameSite=Lax/i.test(cleared) && !/Domain=/i.test(cleared));
    await employeePage.waitForURL("**/login");
    assert.ok(!(await employee.cookies()).some(cookie => cookie.name === "talkism_session"));
    assert.equal((await employee.request.get("/api/auth/me")).status(), 401);
    // Simulate a cookie expiring while the admin's directory is open.
    await admin.clearCookies();
    await adminPage.getByRole("button", { name: "Add employee" }).click();
    await adminPage.getByLabel("Name", { exact: true }).fill("Another employee");
    await adminPage.getByLabel("Email", { exact: true }).fill("another@example.test");
    await adminPage.getByRole("button", { name: "Save employee" }).click();
    await adminPage.waitForURL("**/login");
    assert.equal(await adminPage.getByText(employeeEmail).count(), 0);
    assert.equal((await admin.request.get("/api/auth/me", { headers: { Cookie: "talkism_session=invalid" } })).status(), 401);
  });
});
