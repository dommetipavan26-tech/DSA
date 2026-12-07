import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { GET, POST } from "./analyze.ts";

describe("api/analyze handler validation", () => {
  it("returns 405 on GET", async () => {
    const res = await GET();
    assert.equal(res.status, 405);
    assert.equal(res.headers.get("Allow"), "POST");
  });

  it("returns 503 when GEMINI_API_KEY is not configured", async () => {
    const prevGemini = process.env.GEMINI_API_KEY;
    const prevGoogle = process.env.GOOGLE_API_KEY;
    delete process.env.GEMINI_API_KEY;
    delete process.env.GOOGLE_API_KEY;

    try {
      const req = new Request("http://localhost/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ imageBase64: "abcd", mimeType: "image/jpeg" }),
      });
      const res = await POST(req);
      assert.equal(res.status, 503);
      const body = (await res.json()) as { error?: string };
      assert.ok(body.error?.includes("GEMINI_API_KEY"));
    } finally {
      if (prevGemini !== undefined) process.env.GEMINI_API_KEY = prevGemini;
      if (prevGoogle !== undefined) process.env.GOOGLE_API_KEY = prevGoogle;
    }
  });

  it("rejects unsupported MIME types and oversized payloads", async () => {
    const prevGemini = process.env.GEMINI_API_KEY;
    process.env.GEMINI_API_KEY = "test-dummy-key";

    try {
      const badMimeReq = new Request("http://localhost/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-forwarded-for": "10.0.0.1" },
        body: JSON.stringify({ imageBase64: "abcd", mimeType: "image/gif" }),
      });
      const badMimeRes = await POST(badMimeReq);
      assert.equal(badMimeRes.status, 400);

      const bigReq = new Request("http://localhost/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-forwarded-for": "10.0.0.2" },
        body: JSON.stringify({
          imageBase64: "a".repeat(1_800_005),
          mimeType: "image/jpeg",
        }),
      });
      const bigRes = await POST(bigReq);
      assert.equal(bigRes.status, 413);
    } finally {
      if (prevGemini === undefined) delete process.env.GEMINI_API_KEY;
      else process.env.GEMINI_API_KEY = prevGemini;
    }
  });

  it("enforces per-IP sliding window rate limit", async () => {
    const prevGemini = process.env.GEMINI_API_KEY;
    process.env.GEMINI_API_KEY = "test-dummy-key";

    try {
      let lastStatus = 200;
      for (let i = 0; i < 11; i++) {
        const req = new Request("http://localhost/api/analyze", {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-forwarded-for": "192.0.2.77" },
          body: JSON.stringify({ imageBase64: "abcd", mimeType: "image/gif" }),
        });
        const res = await POST(req);
        lastStatus = res.status;
      }
      assert.equal(lastStatus, 429);
    } finally {
      if (prevGemini === undefined) delete process.env.GEMINI_API_KEY;
      else process.env.GEMINI_API_KEY = prevGemini;
    }
  });
});
