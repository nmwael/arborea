// perms.mjs - agent files and permission rules for the AI SDK runner.
//
// Reads the same .opencode/agents/<name>.md files opencode does (YAML frontmatter + prompt body) and the global
// rules in .opencode/opencode.jsonc, and evaluates them with opencode's semantics: rules are
// { action, resource, effect }, global rules first, then the agent's, and the LAST matching rule wins. `ask`
// cannot be answered in a headless run, so it counts as deny.
import { readFileSync } from "node:fs";
import YAML from "yaml";

/** Split a markdown agent file into its frontmatter (parsed YAML) and prompt body. */
export function parseAgentText(text) {
  const m = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/.exec(text);
  if (!m) return { meta: {}, body: text.trim() };
  return { meta: YAML.parse(m[1]) ?? {}, body: m[2].trim() };
}

export function parseAgentFile(path) {
  return parseAgentText(readFileSync(path, "utf8"));
}

/** Remove // and block comments and trailing commas from JSONC without touching string contents. */
export function stripJsonc(src) {
  let out = "";
  let i = 0;
  while (i < src.length) {
    const c = src[i];
    if (c === '"') {
      let j = i + 1;
      while (j < src.length && src[j] !== '"') j += src[j] === "\\" ? 2 : 1;
      out += src.slice(i, j + 1);
      i = j + 1;
    } else if (c === "/" && src[i + 1] === "/") {
      while (i < src.length && src[i] !== "\n") i++;
    } else if (c === "/" && src[i + 1] === "*") {
      const end = src.indexOf("*/", i + 2);
      i = end < 0 ? src.length : end + 2;
    } else {
      out += c;
      i++;
    }
  }
  return out.replace(/,(\s*[}\]])/g, "$1");
}

export function parseJsonc(src) {
  return JSON.parse(stripJsonc(src));
}

/** `*` and `**` match anything (including `/`), `?` one character. Anchored. */
export function globToRegExp(glob) {
  let re = "";
  for (let i = 0; i < glob.length; i++) {
    const c = glob[i];
    if (c === "*") {
      while (glob[i + 1] === "*") i++;
      re += ".*";
    } else if (c === "?") re += ".";
    else re += c.replace(/[.+^${}()|[\]\\]/g, "\\$&");
  }
  return new RegExp(`^${re}$`, "s");
}

/**
 * The effect ("allow" or "deny") for an action on a resource. Last matching rule wins; no match = allow (opencode's
 * default for tools the config does not mention).
 */
export function evaluate(rules, action, resource) {
  let effect = "allow";
  for (const rule of rules) {
    if (rule.action !== action && rule.action !== "*") continue;
    if (!globToRegExp(String(rule.resource ?? "*")).test(resource)) continue;
    effect = rule.effect;
  }
  return effect === "allow" ? "allow" : "deny";
}

/** Global rules then the agent's own, in evaluation order. */
export function rulesFor(globalConfig, agentMeta) {
  const g = Array.isArray(globalConfig?.permissions) ? globalConfig.permissions : [];
  const a = Array.isArray(agentMeta?.permissions) ? agentMeta.permissions : [];
  return [...g, ...a];
}
