// extras.mjs - opencode's slash commands (.opencode/commands/*.md) and skills (.opencode/skills/<id>/SKILL.md) for the
// other runtimes. Same files, nothing copied: a command is a prompt template with $ARGUMENTS; a skill is a playbook the
// model loads on demand. `skill` and `command` tools (makeTools) and the catalog text (system prompt) expose them;
// Pi gets its native --skill / --prompt-template flags instead (scripts/pi-runner/run.mjs).
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { parseAgentText } from "./perms.mjs";

/** { name: { description, template } } from <opencodeDir>/commands/*.md. */
export function loadCommands(opencodeDir) {
  const dir = join(opencodeDir, "commands");
  const out = {};
  if (!existsSync(dir)) return out;
  for (const f of readdirSync(dir).filter((n) => n.endsWith(".md")).sort()) {
    const { meta, body } = parseAgentText(readFileSync(join(dir, f), "utf8"));
    out[f.slice(0, -3)] = { description: String(meta.description ?? ""), template: body };
  }
  return out;
}

/** { id: { title, description, body } } from <opencodeDir>/skills/<id>/SKILL.md. */
export function loadSkills(opencodeDir) {
  const dir = join(opencodeDir, "skills");
  const out = {};
  if (!existsSync(dir)) return out;
  for (const id of readdirSync(dir).sort()) {
    const file = join(dir, id, "SKILL.md");
    if (!existsSync(file)) continue;
    const { meta, body } = parseAgentText(readFileSync(file, "utf8"));
    out[id] = { title: String(meta.name ?? id), description: String(meta.description ?? ""), body };
  }
  return out;
}

export const loadExtras = (opencodeDir) => ({ commands: loadCommands(opencodeDir), skills: loadSkills(opencodeDir) });

/** "/feedback the sky is dull" -> the feedback template with $ARGUMENTS filled in; null when the line is not a known command. */
export function expandCommand(commands, line) {
  const m = /^\/([\w-]+)(?:\s+([\s\S]*))?$/.exec(line.trim());
  if (!m || !commands[m[1]]) return null;
  return commands[m[1]].template.replaceAll("$ARGUMENTS", (m[2] ?? "").trim());
}

/** Case-insensitive lookup by directory id or title. */
export function findSkill(skills, name) {
  const n = String(name).trim().toLowerCase();
  const id = Object.keys(skills).find((k) => k.toLowerCase() === n || skills[k].title.toLowerCase() === n);
  return id ? { id, ...skills[id] } : null;
}

/** The system-prompt paragraph that tells a model what it can load or run. */
export function catalog({ commands, skills }) {
  const s = Object.entries(skills).map(([id, v]) => `- ${id}: ${v.description.slice(0, 140)}`).join("\n");
  const c = Object.entries(commands).map(([n, v]) => `- /${n}: ${v.description.slice(0, 100)}`).join("\n");
  return (
    `\n\nSkills (playbooks): load one with the \`skill\` tool (name) BEFORE doing work it covers.\n${s}\n\n` +
    `Slash commands: when the user's message starts with /<name>, call the \`command\` tool (name, arguments) and follow the text it returns.\n${c}`
  );
}
