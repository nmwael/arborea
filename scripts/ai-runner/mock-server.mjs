#!/usr/bin/env node
// mock-server.mjs - Deterministic mock OpenAI-compatible /chat/completions stub for CI regression tests.
//
// Usage: node scripts/ai-runner/mock-server.mjs --fixture <implement|approve|request-changes> [--port 18080]
// Binds 127.0.0.1 only. Handles POST /v1/chat/completions and /chat/completions.
//
// Fixtures:
//   implement        - Two-turn: first returns a `bash` tool_call that appends the HTML comment
//                      marker found in the brief to README.md; second (when a role:"tool" message
//                      is present) returns final text "Implemented mock change.".
//   approve          - Final text whose last two lines are REVIEW_DECISION: APPROVE / REVIEW_FEEDBACK.
//   request-changes  - Per-PR stateful (persisted in the mounted repo at .mock-state/):
//                      first invocation for a PR returns REQUEST_CHANGES, subsequent ones return
//                      APPROVE (so a QA fix-loop can complete across container restarts).
//
// No npm dependencies: built-in node:http only.

import { createServer } from "node:http";
import { parse } from "node:url";
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";

let fixture = "implement";
let port = 18080;

const args = process.argv.slice(2);
for (let i = 0; i < args.length; i++) {
  if (args[i] === "--fixture" && args[i + 1]) { fixture = args[++i]; }
  else if (args[i] === "--port" && args[i + 1]) { port = Number(args[++i]); }
}

if (!["implement", "approve", "request-changes"].includes(fixture)) {
  console.error(`mock-server: unknown fixture "${fixture}"`);
  process.exit(2);
}

// Persisted per-PR state for the request-changes fixture, stored inside the
// mounted repo (container -w is /workspaces/arborea, bind-mounted from the host).
const STATE_DIR = ".mock-state";
const STATE_FILE = `${STATE_DIR}/request-changes-prs.json`;
let requestedPrs = [];
function loadRequestedPrs() {
  try {
    if (existsSync(STATE_FILE)) {
      requestedPrs = JSON.parse(readFileSync(STATE_FILE, "utf8")) || [];
      if (!Array.isArray(requestedPrs)) requestedPrs = [];
    }
  } catch { requestedPrs = []; }
}
function saveRequestedPrs() {
  try {
    if (!existsSync(STATE_DIR)) mkdirSync(STATE_DIR, { recursive: true });
    writeFileSync(STATE_FILE, JSON.stringify(requestedPrs));
  } catch {}
}
loadRequestedPrs();

function extractPrNumber(messages) {
  const text = messages.map((m) => m.content || "").join("\n");
  const m = text.match(/PR\s*[:\-]?\s*#(\d+)/i) || text.match(/#(\d+)/);
  return m ? m[1] : null;
}

function textBody(obj) { return JSON.stringify(obj) + "\n"; }

function chatCompletion(reqBody, finishReason, text, toolCall) {
  const id = "chatcmpl-mock-" + Math.random().toString(36).slice(2);
  const created = Math.floor(Date.now() / 1000);
  const message = { role: "assistant", content: text ?? null };
  if (toolCall) {
    message.content = null;
    message.tool_calls = [
      {
        id: "call_mock_" + Math.random().toString(36).slice(2),
        type: "function",
        function: { name: toolCall.name, arguments: JSON.stringify(toolCall.arguments) },
      },
    ];
  }
  return {
    id,
    object: "chat.completion",
    created,
    model: reqBody.model ?? "mock-model",
    choices: [{ index: 0, message, finish_reason: finishReason }],
    usage: { prompt_tokens: 0, completion_tokens: 0, total_tokens: 0 },
  };
}

function findMarker(messages) {
  const markerRe = /<!--\s*([A-Za-z0-9_:-]+)\s*-->/;
  for (const m of messages) {
    if (m.role === "user" && typeof m.content === "string") {
      const match = m.content.match(markerRe);
      if (match) return match[1];
    }
  }
  return null;
}

const server = createServer((req, res) => {
  const url = parse(req.url || "/");
  const path = url.pathname;
  const isChatCompletions = path === "/v1/chat/completions" || path === "/chat/completions";

  res.setHeader("Content-Type", "application/json");
  res.setHeader("Access-Control-Allow-Origin", "*");

  if (req.method === "GET" && path === "/health") {
    res.statusCode = 200;
    res.end(textBody({ ok: true, fixture }));
    return;
  }

  if (req.method !== "POST" || !isChatCompletions) {
    res.statusCode = 404;
    res.end(textBody({ error: { message: "not found", type: "not_found", code: 404 } }));
    return;
  }

  let body = "";
  req.on("data", (chunk) => { body += chunk; });
  req.on("end", () => {
    let parsed;
    try { parsed = JSON.parse(body || "{}"); } catch { parsed = {}; }
    const messages = Array.isArray(parsed.messages) ? parsed.messages : [];
    const hasToolMessage = messages.some((m) => m.role === "tool");

    let response;
    if (fixture === "implement") {
      if (hasToolMessage) {
        response = chatCompletion(parsed, "stop", "Implemented mock change.");
      } else {
        const marker = findMarker(messages);
        if (!marker) {
          response = chatCompletion(parsed, "stop", "No marker found in brief.");
        } else {
          response = chatCompletion(parsed, "tool_calls", null, {
            name: "bash",
            arguments: { command: `printf '%s\\n' '<!-- ${marker} -->' >> README.md` },
          });
        }
      }
    } else if (fixture === "approve") {
      response = chatCompletion(
        parsed,
        "stop",
        "Mock approve fixture.\nREVIEW_DECISION: APPROVE\nREVIEW_FEEDBACK: Mock approved; deterministic fixture, no regressions.",
      );
    } else {
      // request-changes: per-PR stateful
      const prNumber = extractPrNumber(messages);
      const alreadyRequested = prNumber ? requestedPrs.includes(prNumber) : false;
      if (alreadyRequested) {
        response = chatCompletion(
          parsed,
          "stop",
          "Mock request-changes fixture (re-review after fix).\nREVIEW_DECISION: APPROVE\nREVIEW_FEEDBACK: Fix applied; deterministic fixture, no regressions.",
        );
      } else {
        response = chatCompletion(
          parsed,
          "stop",
          "Mock request-changes fixture.\nREVIEW_DECISION: REQUEST_CHANGES\nREVIEW_FEEDBACK: Append the exact line <!-- mock-fix-applied --> at the end of README.md. Do not change anything else.",
        );
        if (prNumber && !requestedPrs.includes(prNumber)) {
          requestedPrs.push(prNumber);
          saveRequestedPrs();
        }
      }
    }

    const payload = textBody(response);
    const markerLog = fixture === "implement" ? ` marker=${findMarker(messages) ?? "-"}` : "";
    console.error(
      `mock-server: fixture=${fixture} path=${path} messages=${messages.length} finish_reason=${response.choices[0].finish_reason}${markerLog}`,
    );
    res.statusCode = 200;
    res.end(payload);
  });
});

server.listen(port, "127.0.0.1", () => {
  console.error(`mock-server: listening on http://127.0.0.1:${port} (fixture=${fixture})`);
});
