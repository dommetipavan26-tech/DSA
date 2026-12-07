import { GoogleGenAI } from "@google/genai";
import {
  ANALYZER_RESPONSE_JSON_SCHEMA,
  ANALYZER_SYSTEM_INSTRUCTION,
  GEMINI_ATTEMPT_TIMEOUT_MS,
  GEMINI_FINAL_ATTEMPT_TIMEOUT_MS,
  buildAnalyzerUserPrompt,
  buildGeminiModelCandidates,
  extractGeminiErrorStatus,
  extractInteractionOutputText,
  getGeminiThinkingLevel,
  isTransientGeminiError,
  markGeminiModelBusy,
  markGeminiModelHealthy,
  parseGeminiJsonText,
  sanitizeAnalysisResponse,
} from "../src/lib/analyzerSchema.ts";

const ALLOWED_MIME_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const MAX_BASE64_LENGTH = 1_800_000; // ~1.35 MB binary image after client compression
const MAX_EXTRA_PROMPT_CHARS = 300;
const RATE_WINDOW_MS = 60_000;
const RATE_LIMIT_PER_WINDOW = 10;

const ipWindowHits = new Map<string, number[]>();

export const maxDuration = 30;

function jsonResponse(payload: unknown, status = 200, extraHeaders?: Record<string, string>): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      ...extraHeaders,
    },
  });
}

function getClientIp(request: Request): string {
  const fwd = request.headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0].trim();
  return request.headers.get("x-real-ip")?.trim() || "unknown";
}

function checkRateLimit(ip: string): { allowed: boolean; retryAfterSec?: number } {
  const now = Date.now();
  const cutoff = now - RATE_WINDOW_MS;

  if (ipWindowHits.size > 500) {
    for (const [k, hits] of ipWindowHits.entries()) {
      const fresh = hits.filter((ts) => ts > cutoff);
      if (fresh.length === 0) ipWindowHits.delete(k);
      else ipWindowHits.set(k, fresh);
    }
  }

  const recent = (ipWindowHits.get(ip) ?? []).filter((ts) => ts > cutoff);
  if (recent.length >= RATE_LIMIT_PER_WINDOW) {
    const oldest = recent[0] ?? now;
    const retryAfterSec = Math.max(1, Math.ceil((oldest + RATE_WINDOW_MS - now) / 1000));
    ipWindowHits.set(ip, recent);
    return { allowed: false, retryAfterSec };
  }

  recent.push(now);
  ipWindowHits.set(ip, recent);
  return { allowed: true };
}

export async function GET(): Promise<Response> {
  return jsonResponse({ error: "Method not allowed. Send POST /api/analyze." }, 405, {
    Allow: "POST",
  });
}

export async function POST(request: Request): Promise<Response> {
  const apiKey = (process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || "").trim();
  if (!apiKey) {
    return jsonResponse(
      {
        error:
          "Server GEMINI_API_KEY is not configured yet. Add GEMINI_API_KEY in Vercel Environment Variables (or .env.local for vercel dev).",
      },
      503
    );
  }

  const ip = getClientIp(request);
  const rate = checkRateLimit(ip);
  if (!rate.allowed) {
    return jsonResponse(
      {
        error: `Too many requests from this network. Please wait ${rate.retryAfterSec}s and try again.`,
      },
      429,
      { "Retry-After": String(rate.retryAfterSec ?? 10) }
    );
  }

  let body: { imageBase64?: unknown; mimeType?: unknown; extraPrompt?: unknown };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return jsonResponse({ error: "Invalid JSON request body." }, 400);
  }

  const mimeType = typeof body.mimeType === "string" ? body.mimeType.trim() : "";
  if (!ALLOWED_MIME_TYPES.has(mimeType)) {
    return jsonResponse(
      { error: "Unsupported image format. Please upload JPEG, PNG, or WebP." },
      400
    );
  }

  let imageBase64 = typeof body.imageBase64 === "string" ? body.imageBase64.trim() : "";
  const dataPrefixIdx = imageBase64.indexOf(";base64,");
  if (dataPrefixIdx !== -1) {
    imageBase64 = imageBase64.slice(dataPrefixIdx + ";base64,".length);
  }

  if (!imageBase64 || imageBase64.length > MAX_BASE64_LENGTH) {
    return jsonResponse(
      { error: "Image payload missing or too large after compression (limit ~1.3 MB)." },
      413
    );
  }

  const extraPrompt =
    typeof body.extraPrompt === "string"
      ? body.extraPrompt.trim().slice(0, MAX_EXTRA_PROMPT_CHARS)
      : "";

  const userPrompt = buildAnalyzerUserPrompt(extraPrompt);
  const candidates = buildGeminiModelCandidates(process.env.GEMINI_MODEL);
  const ai = new GoogleGenAI({ apiKey, apiVersion: "v1beta" });

  const startedAt = Date.now();
  const totalBudgetMs = 26_500;
  let lastTransientStatus: number | undefined;
  let lastTransientMessage = "";

  for (let i = 0; i < candidates.length; i++) {
    const model = candidates[i];
    const remainingBudgetMs = totalBudgetMs - (Date.now() - startedAt);
    if (remainingBudgetMs < 1_500) break;

    const desiredTimeout =
      i === candidates.length - 1 ? GEMINI_FINAL_ATTEMPT_TIMEOUT_MS : GEMINI_ATTEMPT_TIMEOUT_MS;
    const attemptTimeoutMs = Math.max(1_500, Math.min(desiredTimeout, remainingBudgetMs));

    try {
      const interaction = await ai.interactions.create(
        {
          model,
          store: false,
          system_instruction: ANALYZER_SYSTEM_INSTRUCTION,
          generation_config: {
            thinking_level: getGeminiThinkingLevel(model),
          },
          input: [
            { type: "text", text: userPrompt },
            {
              type: "image",
              data: imageBase64,
              mime_type: mimeType as "image/jpeg" | "image/png" | "image/webp",
            },
          ],
          response_format: {
            type: "text",
            mime_type: "application/json",
            schema: ANALYZER_RESPONSE_JSON_SCHEMA,
          },
        },
        {
          retries: { strategy: "none" },
          timeout_ms: attemptTimeoutMs,
        }
      );

      const outputText = extractInteractionOutputText(interaction);
      if (!outputText.trim()) {
        markGeminiModelBusy(model);
        lastTransientStatus = 502;
        lastTransientMessage = "Gemini returned an empty response.";
        continue;
      }

      const parsed = parseGeminiJsonText(outputText);
      const sanitized = sanitizeAnalysisResponse(parsed);
      markGeminiModelHealthy(model);
      return jsonResponse(sanitized, 200);
    } catch (err) {
      const status = extractGeminiErrorStatus(err);
      const message = err instanceof Error ? err.message : String(err);
      const lower = message.toLowerCase();

      if (
        status === 401 ||
        status === 403 ||
        lower.includes("api_key") ||
        lower.includes("api key") ||
        lower.includes("permission_denied") ||
        lower.includes("unauthenticated")
      ) {
        return jsonResponse(
          { error: "Gemini API authentication failed. Check GEMINI_API_KEY configuration." },
          502
        );
      }

      if (status === 400 || lower.includes("invalid_argument")) {
        return jsonResponse(
          { error: `Gemini request rejected: ${message.slice(0, 220)}` },
          400
        );
      }

      if (isTransientGeminiError(status, message) || err instanceof SyntaxError) {
        markGeminiModelBusy(model);
        lastTransientStatus = status;
        lastTransientMessage = message;
        continue;
      }

      return jsonResponse(
        { error: "Could not analyze this image right now. Please try again." },
        500
      );
    }
  }

  const lowerLast = lastTransientMessage.toLowerCase();
  if (
    lastTransientStatus === 429 ||
    lowerLast.includes("429") ||
    lowerLast.includes("quota") ||
    lowerLast.includes("resource_exhausted")
  ) {
    return jsonResponse(
      {
        error:
          "Free Gemini API quota is temporarily busy across backup models. Wait a few seconds and try again.",
      },
      429
    );
  }

  return jsonResponse(
    {
      error:
        "Free Gemini models are experiencing temporary high demand right now. Please wait a moment and try again.",
    },
    503
  );
}
