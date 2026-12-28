// tools.mjs - the file and shell tools a persona gets, confined to one working directory and gated by the agent's
// permission rules. Tools never throw: a denied or failed call comes back as text so the model can adapt (weak
// models recover from a clear message far better than from a stack trace).
import { spawn } from "node:child_process";
import { globSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, isAbsolute, relative, resolve, sep } from "node:path";
import { tool } from "ai";
import { z } from "zod";
import { expandCommand, findSkill } from "./extras.mjs";
import { evaluate } from "./perms.mjs";

const MAX_OUTPUT = 24_000;
const SKIP_DIRS = ["node_modules", ".git", "dist", "coverage", "playwright-report", "test-results", ".features-gen"];

const clip = (s, max = MAX_OUTPUT) => (s.length > max ? `${s.slice(0, max)}\n... [${s.length - max} more characters cut]` : s);

export function makeTools({ cwd, rules, extras, scratch = ["/tmp/opencode"], shellTimeoutMs = 120_000, shell = "bash" }) {
  const root = resolve(cwd);

  /** Resolve a path inside the working directory (or a scratch directory); null when it escapes. */
  function safe(p) {
    const abs = resolve(root, p);
    const rel = relative(root, abs);
    if (!rel.startsWith("..") && !isAbsolute(rel)) return { abs, resource: rel.split(sep).join("/") };
    for (const s of scratch) {
      const r = relative(resolve(s), abs);
      if (!r.startsWith("..") && !isAbsolute(r)) return { abs, resource: abs.split(sep).join("/") };
    }
    return null;
  }

  const denied = (action, resource) =>
    `DENIED: ${action} on "${resource}" is not allowed for this agent. Do not retry it; do the work another way or say it is blocked.`;

  /** Run `fn` when the permission rules allow `action` on `resource`; otherwise return the denial text. */
  async function guarded(action, resource, fn) {
    if (evaluate(rules, action, resource) !== "allow") return denied(action, resource);
    try {
      return await fn();
    } catch (error) {
      return `ERROR: ${error instanceof Error ? error.message : String(error)}`;
    }
  }

  const withPath = (p, action, fn) => {
    const s = safe(p);
    if (!s) return `DENIED: "${p}" is outside the working directory.`;
    return guarded(action, s.resource, () => fn(s));
  };

  return {
    read: tool({
      description: "Read a text file. Returns numbered lines. Use offset/limit for big files.",
      inputSchema: z.object({
        path: z.string().describe("File path relative to the working directory"),
        offset: z.number().int().min(1).optional().describe("First line (1-based)"),
        limit: z.number().int().min(1).max(2000).optional().describe("Number of lines, default 400"),
      }),
      execute: ({ path, offset = 1, limit = 400 }) =>
        withPath(path, "read", ({ abs }) => {
          if (statSync(abs).isDirectory()) throw new Error(`${path} is a directory; use glob`);
          const lines = readFileSync(abs, "utf8").split("\n");
          const slice = lines.slice(offset - 1, offset - 1 + limit);
          const more = lines.length - (offset - 1 + slice.length);
          return clip(slice.map((l, i) => `${offset + i}\t${l}`).join("\n")) + (more > 0 ? `\n... ${more} more lines` : "");
        }),
    }),

    glob: tool({
      description: "List files matching a glob pattern such as 'src/**/*.ts'. Skips node_modules, .git and build output.",
      inputSchema: z.object({ pattern: z.string() }),
      execute: ({ pattern }) =>
        guarded("read", pattern, () => {
          const hits = globSync(pattern, {
            cwd: root,
            exclude: (name) => SKIP_DIRS.includes(typeof name === "string" ? name : name.name),
          });
          const list = [...hits].sort().slice(0, 500);
          return list.length ? list.join("\n") + (hits.length > 500 ? `\n... ${hits.length - 500} more` : "") : "(no matches)";
        }),
    }),

    grep: tool({
      description: "Search file contents with an extended regex. Returns file:line:text. Optional path and include glob.",
      inputSchema: z.object({
        pattern: z.string(),
        path: z.string().optional().describe("Directory or file, default the working directory"),
        include: z.string().optional().describe("Only files matching this name glob, e.g. '*.ts'"),
      }),
      execute: ({ pattern, path = ".", include }) =>
        withPath(path, "read", async ({ abs }) => {
          const args = ["-rnE", ...SKIP_DIRS.map((d) => `--exclude-dir=${d}`), ...(include ? [`--include=${include}`] : []), "--", pattern, abs];
          const out = await run("grep", args, root, 30_000);
          return out.text.trim() ? clip(out.text.split(root + sep).join("")) : "(no matches)";
        }),
    }),

    edit: tool({
      description: "Replace exact text in a file. oldString must match once (include surrounding lines to make it unique) unless replaceAll is true.",
      inputSchema: z.object({
        path: z.string(),
        oldString: z.string().min(1),
        newString: z.string(),
        replaceAll: z.boolean().optional(),
      }),
      execute: ({ path, oldString, newString, replaceAll }) =>
        withPath(path, "edit", ({ abs }) => {
          const text = readFileSync(abs, "utf8");
          const count = text.split(oldString).length - 1;
          if (count === 0) throw new Error("oldString was not found; read the file again and copy the text exactly");
          if (count > 1 && !replaceAll) throw new Error(`oldString matches ${count} places; add surrounding lines or set replaceAll`);
          writeFileSync(abs, replaceAll ? text.split(oldString).join(newString) : text.replace(oldString, () => newString));
          return `edited ${path} (${replaceAll ? count : 1} replacement${count > 1 && replaceAll ? "s" : ""})`;
        }),
    }),

    write: tool({
      description: "Create or overwrite a file with the given content. Parent directories are created.",
      inputSchema: z.object({ path: z.string(), content: z.string() }),
      execute: ({ path, content }) =>
        withPath(path, "edit", ({ abs }) => {
          mkdirSync(dirname(abs), { recursive: true });
          writeFileSync(abs, content);
          return `wrote ${path} (${content.length} characters)`;
        }),
    }),

    bash: tool({
      description: "Run a shell command in the working directory (bash). Output is cut at about 24 KB. Default timeout 120 s.",
      inputSchema: z.object({
        command: z.string(),
        timeoutSec: z.number().int().min(1).max(900).optional(),
      }),
      execute: ({ command, timeoutSec }) =>
        guarded("shell", command.trim(), async () => {
          const out = await run(shell, ["-c", command], root, (timeoutSec ?? shellTimeoutMs / 1000) * 1000);
          const head = out.timedOut ? "TIMED OUT (process killed)\n" : "";
          return `${head}${clip(out.text.trim() || "(no output)")}\nexit ${out.code}`;
        }),
    }),
    ...(extras
      ? {
          skill: tool({
            description: "Load a skill (a playbook from .opencode/skills) by name and return its full text. Load the matching skill before doing the work it covers.",
            inputSchema: z.object({ name: z.string() }),
            execute: ({ name }) =>
              guarded("skill", name, () => {
                const sk = findSkill(extras.skills, name);
                return sk ? `# ${sk.title}\n\n${sk.body}` : `No skill named "${name}". Available: ${Object.keys(extras.skills).join(", ")}`;
              }),
          }),
          command: tool({
            description: "Expand one of the project's slash commands (like /feedback or /gate) into its instructions, then follow them.",
            inputSchema: z.object({ name: z.string(), arguments: z.string().optional() }),
            execute: ({ name, arguments: args }) =>
              guarded("skill", name, () => expandCommand(extras.commands, `/${name.replace(/^\//, "")} ${args ?? ""}`) ?? `No command /${name}. Available: ${Object.keys(extras.commands).map((c) => `/${c}`).join(", ")}`),
          }),
        }
      : {}),
  };
}

/** Run a process, collecting stdout+stderr; kills it after timeoutMs. */
export function run(cmd, args, cwd, timeoutMs) {
  return new Promise((ok) => {
    const child = spawn(cmd, args, { cwd, stdio: ["ignore", "pipe", "pipe"] });
    let text = "";
    let timedOut = false;
    const grab = (b) => {
      if (text.length < MAX_OUTPUT * 4) text += b.toString();
    };
    child.stdout.on("data", grab);
    child.stderr.on("data", grab);
    const timer = setTimeout(() => {
      timedOut = true;
      child.kill("SIGKILL");
    }, timeoutMs);
    child.on("error", (e) => {
      clearTimeout(timer);
      ok({ text: `${text}${e.message}`, code: -1, timedOut });
    });
    child.on("close", (code) => {
      clearTimeout(timer);
      ok({ text, code: code ?? -1, timedOut });
    });
  });
}
