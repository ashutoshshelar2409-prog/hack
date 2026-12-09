import assert from "node:assert/strict";
import test from "node:test";

// Run against a started Next.js server, with or without Clerk configured.
const baseUrl = process.env.TEST_APP_URL || "http://localhost:3000";

test("signed-out visitors can open the incident form through Clerk middleware", async () => {
  const response = await fetch(new URL("/report", baseUrl), { redirect: "manual" });
  assert.equal(response.status, 200);
  assert.match(await response.text(), /id="incident-description"/);
});
