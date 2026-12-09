import assert from "node:assert/strict";
import test from "node:test";

// Run against a started Next.js server, with or without Clerk configured.
const baseUrl = process.env.TEST_APP_URL || "http://localhost:3000";

test("signed-out visitors can open the incident form through Clerk middleware", async () => {
  const response = await fetch(new URL("/report", baseUrl), { redirect: "manual" });
  assert.equal(response.status, 200);
  const html = await response.text();
  assert.match(html, /id="incident-description"/);
  const scripts = Array.from(html.matchAll(/<script\b[^>]*\bsrc="([^"]+)"/g), match => match[1])
    .filter(src => src.startsWith("/_next/static/"));
  assert.ok(scripts.length > 0, "Expected frontend scripts in the report page");
  await Promise.all(scripts.map(async src => {
    const asset = await fetch(new URL(src, baseUrl));
    assert.equal(asset.status, 200, src);
    assert.match(asset.headers.get("content-type") ?? "", /javascript/, src);
    await asset.body?.cancel();
  }));
});
