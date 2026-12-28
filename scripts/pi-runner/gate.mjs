// gate.mjs - a Pi extension that gives Pi the guard rails opencode has built in: the persona's permission rules, a
// working-directory fence, a tool-call budget with a wrap-up request, and a repeat-call (loop) guard.
// Pi has no permission system of its own, so every tool call goes through `tool_call` here and can be blocked.
// Configured by run.mjs through environment variables: PI_GATE_RULES (path to JSON rules), PI_GATE_ROOT, PI_GATE_STEPS.
import { readFileSync } from "node:fs";
import { isAbsolute, relative, resolve, sep } from "node:path";
import { evaluate } from "../ai-runner/perms.mjs";

const ACTIONS = { read: "read", grep: "read", find: "read", ls: "read", glob: "read", edit: "edit", write: "edit", bash: "shell", skill: "skill", command: "skill" };
const SCRATCH = ["/tmp/opencode"];
const LOOP_LIMIT = 4;

/** Decide one tool call. Pure, so tests can drive it: returns null to allow or { block: true, reason }. */
export function createGate({ rules, root, steps, loopLimit = LOOP_LIMIT }) {
  const base = resolve(root);
  let calls = 0;
  const seen = new Map();

  const resourceOf = (p) => {
    const abs = resolve(base, p ?? ".");
    const rel = relative(base, abs);
    if (!rel.startsWith("..") && !isAbsolute(rel)) return rel.split(sep).join("/") || ".";
    for (const s of SCRATCH) {
      const r = relative(resolve(s), abs);
      if (!r.startsWith("..") && !isAbsolute(r)) return abs.split(sep).join("/");
    }
    return null;
  };

  return function decide(toolName, input) {
    const action = ACTIONS[toolName];
    if (!action) return { block: true, reason: `DENIED: the tool "${toolName}" is not available to this agent.` };
    calls += 1;
    if (calls > steps) {
      return { block: true, reason: `BUDGET SPENT: you used all ${steps} tool calls. Stop calling tools and write your final report now: what is done, what is not, and what to do next.` };
    }
    const key = `${toolName}:${JSON.stringify(input)}`;
    const n = (seen.get(key) ?? 0) + 1;
    seen.set(key, n);
    if (n > loopLimit) {
      return { block: true, reason: `LOOP: you made this exact ${toolName} call ${n} times. Stop repeating it; change approach or write your final report.` };
    }
    let resource;
    if (action === "shell") resource = String(input?.command ?? "").trim();
    else if (action === "skill") resource = String(input?.name ?? "*");
    else {
      resource = resourceOf(input?.path ?? input?.file_path ?? input?.pattern ?? ".");
      if (resource === null) return { block: true, reason: `DENIED: "${input?.path}" is outside the working directory.` };
    }
    if (evaluate(rules, action, resource) !== "allow") {
      return { block: true, reason: `DENIED: ${action} on "${resource}" is not allowed for this agent. Do not retry it; do the work another way or say it is blocked.` };
    }
    return null;
  };
}

export default function gate(pi) {
  const path = process.env.PI_GATE_RULES;
  if (!path) throw new Error("PI_GATE_RULES is not set; refusing to run without permission rules");
  const decide = createGate({
    rules: JSON.parse(readFileSync(path, "utf8")),
    root: process.env.PI_GATE_ROOT ?? process.cwd(),
    steps: Number(process.env.PI_GATE_STEPS ?? 60),
  });
  pi.on("tool_call", async (event) => decide(event.toolName, event.input) ?? undefined);
}
