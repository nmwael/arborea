// loop.mjs - the agent loop: AI SDK generateText with a step budget that ends in a summary instead of a dead stop,
// a loop guard, malformed-tool-call repair, a no-progress watchdog and model fail-over that keeps the conversation.
//
// Why not just run the CLI: opencode stops at its step limit mid-task, has no fail-over inside a run, and a weak
// model that repeats one failing call runs out the whole budget. Each of those is a few lines here.
import { generateText, stepCountIs } from "ai";

export const WRAP_UP =
  "You are almost out of steps. Do NOT call any more tools. Write your final report now: what is finished (files changed), " +
  "what is NOT finished, and the exact next step for whoever continues. Be brief and factual.";

export const LOOP_STOP =
  "You have repeated the same tool call several times without progress. Do NOT call any more tools. Write your final report: " +
  "what is finished, what is blocking you, and what you would try next.";

/** Pull a JSON object out of a model's sloppy tool input: code fences, prose around it, trailing commas. Null if hopeless. */
export function fixJson(raw) {
  let s = String(raw ?? "").trim();
  const fence = /```(?:json)?\s*([\s\S]*?)```/.exec(s);
  if (fence) s = fence[1].trim();
  const a = s.indexOf("{");
  const b = s.lastIndexOf("}");
  if (a < 0 || b <= a) return null;
  s = s.slice(a, b + 1);
  for (const candidate of [s, s.replace(/,(\s*[}\]])/g, "$1")]) {
    try {
      JSON.parse(candidate);
      return candidate;
    } catch {
      /* try the next repair */
    }
  }
  return null;
}

/** `repairToolCall` for generateText: fix the JSON of a tool call whose input failed to parse; otherwise let the error reach the model. */
export async function repairToolCall({ toolCall }) {
  const fixed = fixJson(toolCall.input);
  return fixed && fixed !== toolCall.input ? { ...toolCall, input: fixed } : null;
}

/** How a failed model call should be treated: switch model (and maybe quarantine it), or stop for good. */
export function classify(error) {
  const e = error?.lastError ?? error;
  const status = e?.statusCode ?? e?.status ?? e?.cause?.statusCode;
  const msg = `${e?.message ?? ""} ${e?.cause?.message ?? ""}`;
  if (status === 401 || status === 403) return { fatal: true, quarantine: false, reason: `auth ${status}` };
  if (status === 429 || status === 408 || status === 425 || (status >= 500 && status < 600))
    return { fatal: false, quarantine: true, reason: `http ${status}` };
  if (/abort|timed? ?out|no step finished|ETIMEDOUT|ECONNRESET|ECONNREFUSED|fetch failed|socket|overloaded|rate.?limit|too many requests/i.test(msg))
    return { fatal: false, quarantine: true, reason: msg.trim().slice(0, 120) || "timeout" };
  return { fatal: false, quarantine: false, reason: msg.trim().slice(0, 160) || "unknown error" };
}

const trim = (v, n = 400) => {
  const s = typeof v === "string" ? v : JSON.stringify(v);
  return s && s.length > n ? `${s.slice(0, n)}...(${s.length})` : s;
};

/**
 * Run one agent to completion across a chain of models.
 * `models` is an ordered list of model ids; `createModel(id)` builds the AI SDK model. Returns
 * { status: "done" | "budget" | "stuck" | "failed", text, model, steps, attempts }.
 */
export async function runAgent({
  system,
  brief,
  tools,
  models,
  createModel,
  steps = 40,
  stepTimeoutMs = 240_000,
  loopLimit = 4,
  log = () => {},
  markDown = async () => {},
}) {
  let messages = [{ role: "user", content: brief }];
  let used = 0;
  let wrapped = null; // "budget" | "stuck" once the wrap-up turn was forced
  const attempts = [];

  for (const id of models) {
    if (used >= steps) break;
    const left = steps - used;
    const ctrl = new AbortController();
    let timer;
    const arm = () => {
      clearTimeout(timer);
      timer = setTimeout(() => ctrl.abort(new Error(`no step finished in ${Math.round(stepTimeoutMs / 1000)}s (timed out)`)), stepTimeoutMs);
    };
    const seen = new Map();
    let produced = []; // messages from the steps this attempt finished
    let stepsHere = 0;
    arm();
    log({ type: "attempt", model: id, stepsLeft: left });
    try {
      const result = await generateText({
        model: createModel(id),
        system,
        messages,
        tools,
        stopWhen: stepCountIs(left),
        abortSignal: ctrl.signal,
        maxRetries: 1,
        repairToolCall,
        prepareStep: ({ stepNumber, messages: current }) => {
          if (wrapped === "stuck") return { toolChoice: "none", messages: [...current, { role: "user", content: LOOP_STOP }] };
          if (left - stepNumber <= 2) {
            wrapped = wrapped ?? "budget";
            return { toolChoice: "none", messages: [...current, { role: "user", content: WRAP_UP }] };
          }
          return undefined;
        },
        onStepFinish: (step) => {
          arm();
          stepsHere += 1;
          // response.messages carries everything this generateText call produced so far (checked in the tests)
          produced = step.response?.messages ?? produced;
          const calls = (step.toolCalls ?? []).map((c) => ({ name: c.toolName, input: trim(c.input) }));
          const results = new Map((step.toolResults ?? []).map((r) => [r.toolCallId, r.output]));
          for (const [i, c] of (step.toolCalls ?? []).entries()) {
            calls[i].output = trim(results.get(c.toolCallId));
            const sig = `${c.toolName}:${JSON.stringify(c.input)}`;
            const n = (seen.get(sig) ?? 0) + 1;
            seen.set(sig, n);
            if (n >= loopLimit && !wrapped) wrapped = "stuck";
          }
          log({ type: "step", model: id, step: used + stepsHere, finish: step.finishReason, usage: step.usage, calls, text: trim(step.text, 300) });
        },
      });
      clearTimeout(timer);
      used += stepsHere;
      attempts.push({ model: id, ok: true });
      return { status: wrapped ?? "done", text: result.text, model: id, steps: used, attempts };
    } catch (error) {
      clearTimeout(timer);
      used += stepsHere;
      const verdict = classify(error);
      attempts.push({ model: id, ok: false, reason: verdict.reason });
      log({ type: "attempt-failed", model: id, reason: verdict.reason, fatal: verdict.fatal });
      if (verdict.fatal) return { status: "failed", text: `fatal: ${verdict.reason}`, model: id, steps: used, attempts };
      if (verdict.quarantine) await markDown(id).catch(() => undefined);
      messages = [...messages, ...produced]; // the next model continues from where this one stopped
    }
  }
  return { status: "failed", text: "all models failed or the step budget ran out before an answer", model: null, steps: used, attempts };
}
