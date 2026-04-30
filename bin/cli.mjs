#!/usr/bin/env node
// opencode-nj-kit — installer CLI
// Copies skills/, agents/, commands/, AGENTS.md from template/ into the user's
// OpenCode config directory.

import { promises as fs } from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";
import prompts from "prompts";
import pc from "picocolors";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PKG_ROOT = path.resolve(__dirname, "..");
const TEMPLATE_DIR = path.join(PKG_ROOT, "template");

// ---------- helpers ----------

const argv = process.argv.slice(2);
const flags = {
  dryRun: argv.includes("--dry-run"),
  yes: argv.includes("--yes") || argv.includes("-y"),
  force: argv.includes("--force"),
  skip: argv.includes("--skip-existing"),
  backup: argv.includes("--backup"),
  help: argv.includes("--help") || argv.includes("-h"),
  version: argv.includes("--version") || argv.includes("-v"),
};
const cmd = argv.find((a) => !a.startsWith("-")) || "init";

function help() {
  console.log(`
${pc.bold("opencode-nj-kit")} — install skills, agents, and commands into OpenCode

${pc.bold("Usage:")}
  bunx opencode-nj-kit [command] [options]
  npx  opencode-nj-kit [command] [options]

${pc.bold("Commands:")}
  init      Install everything into ~/.config/opencode (default)
  update    Re-copy from template (same as init with merge prompts)
  list      Show what's bundled in the kit
  uninstall Remove kit-installed files (backups kept)

${pc.bold("Options:")}
  --yes, -y         Non-interactive, accept all defaults
  --force           Overwrite existing files without asking
  --skip-existing   Skip any file that already exists
  --backup          Backup existing files to *.bak before overwriting
  --dry-run         Show what would happen, don't write
  --help, -h        Show this message
  --version, -v     Show version

${pc.bold("Examples:")}
  bunx opencode-nj-kit
  bunx opencode-nj-kit init --yes --backup
  bunx opencode-nj-kit list
`);
}

async function readPkgVersion() {
  const pkg = JSON.parse(
    await fs.readFile(path.join(PKG_ROOT, "package.json"), "utf8"),
  );
  return pkg.version;
}

function defaultConfigDir() {
  // OpenCode honors XDG_CONFIG_HOME, else ~/.config/opencode
  const xdg = process.env.XDG_CONFIG_HOME;
  if (xdg) return path.join(xdg, "opencode");
  return path.join(os.homedir(), ".config", "opencode");
}

async function pathExists(p) {
  try {
    await fs.access(p);
    return true;
  } catch {
    return false;
  }
}

async function* walk(dir) {
  for (const entry of await fs.readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) yield* walk(full);
    else if (entry.isFile()) yield full;
  }
}

async function copyFile(src, dest, mode) {
  if (flags.dryRun) return { action: mode };
  await fs.mkdir(path.dirname(dest), { recursive: true });
  if (mode === "backup" && (await pathExists(dest))) {
    await fs.copyFile(dest, `${dest}.bak`);
  }
  await fs.copyFile(src, dest);
  return { action: mode };
}

async function countItems(subdir) {
  const root = path.join(TEMPLATE_DIR, subdir);
  if (!(await pathExists(root))) return 0;
  let count = 0;
  for await (const _ of walk(root)) count++;
  return count;
}

// ---------- commands ----------

async function listCommand() {
  const v = await readPkgVersion();
  console.log(`\n${pc.bold("opencode-nj-kit")} v${v}\n`);
  const counts = {
    AGENTS: (await pathExists(path.join(TEMPLATE_DIR, "AGENTS.md"))) ? 1 : 0,
    Agents: await countItems("agents"),
    Skills: await countItems("skills"),
    Commands: await countItems("commands"),
  };
  console.log(`  ${pc.cyan("AGENTS.md")}      ${counts.AGENTS} file`);
  console.log(`  ${pc.cyan("agents/")}        ${counts.Agents} files`);
  console.log(`  ${pc.cyan("skills/")}        ${counts.Skills} files`);
  console.log(`  ${pc.cyan("commands/")}      ${counts.Commands} files`);
  console.log("");
}

async function initCommand() {
  const version = await readPkgVersion();
  console.log(
    `\n${pc.bold(pc.cyan("opencode-nj-kit"))} ${pc.dim("v" + version)}\n`,
  );

  // 1. Choose config dir
  const defaultDir = defaultConfigDir();
  let targetDir = defaultDir;
  if (!flags.yes) {
    const a = await prompts({
      type: "text",
      name: "dir",
      message: "OpenCode config directory:",
      initial: defaultDir,
    });
    if (!a.dir) return console.log(pc.red("Cancelled."));
    targetDir = a.dir;
  }

  // 2. Pick what to install
  const allParts = [
    {
      title: `AGENTS.md ${pc.dim("(global routing instructions)")}`,
      value: "AGENTS.md",
      selected: true,
    },
    { title: `agents/ ${pc.dim("(20 specialist subagents)")}`, value: "agents", selected: true },
    { title: `skills/ ${pc.dim("(37 skills)")}`, value: "skills", selected: true },
    {
      title: `commands/ ${pc.dim("(10 slash commands)")}`,
      value: "commands",
      selected: true,
    },
  ];
  let parts = allParts.map((p) => p.value);
  if (!flags.yes) {
    const a = await prompts({
      type: "multiselect",
      name: "parts",
      message: "What to install?",
      choices: allParts,
      hint: "Space to toggle, Enter to confirm",
      instructions: false,
    });
    if (!a.parts || a.parts.length === 0)
      return console.log(pc.red("Nothing selected. Cancelled."));
    parts = a.parts;
  }

  // 3. Conflict strategy
  let strategy = "ask";
  if (flags.force) strategy = "overwrite";
  else if (flags.skip) strategy = "skip";
  else if (flags.backup) strategy = "backup";
  else if (flags.yes) strategy = "backup"; // safe default in non-interactive
  else {
    const a = await prompts({
      type: "select",
      name: "strategy",
      message: "If a file already exists:",
      choices: [
        {
          title: `Backup to .bak then overwrite ${pc.dim("(recommended)")}`,
          value: "backup",
        },
        { title: "Overwrite without backup", value: "overwrite" },
        { title: "Skip existing files", value: "skip" },
        { title: "Ask per file", value: "ask" },
      ],
      initial: 0,
    });
    if (!a.strategy) return console.log(pc.red("Cancelled."));
    strategy = a.strategy;
  }

  // 4. Build copy plan
  const plan = [];
  for (const part of parts) {
    const src = path.join(TEMPLATE_DIR, part);
    if (!(await pathExists(src))) continue;
    const stat = await fs.stat(src);
    if (stat.isFile()) {
      plan.push({ src, dest: path.join(targetDir, part) });
    } else {
      for await (const file of walk(src)) {
        const rel = path.relative(TEMPLATE_DIR, file);
        plan.push({ src: file, dest: path.join(targetDir, rel) });
      }
    }
  }

  // 5. Execute
  console.log(
    `\n${pc.dim("→")} target: ${pc.cyan(targetDir)}  ${pc.dim("(" + plan.length + " files)")}\n`,
  );
  let written = 0,
    skipped = 0,
    backedUp = 0;
  for (const { src, dest } of plan) {
    const exists = await pathExists(dest);
    let action = "write";
    if (exists) {
      if (strategy === "skip") action = "skip";
      else if (strategy === "overwrite") action = "overwrite";
      else if (strategy === "backup") action = "backup";
      else if (strategy === "ask") {
        const a = await prompts({
          type: "select",
          name: "a",
          message: `Exists: ${path.relative(targetDir, dest)}`,
          choices: [
            { title: "Backup + overwrite", value: "backup" },
            { title: "Overwrite", value: "overwrite" },
            { title: "Skip", value: "skip" },
          ],
        });
        action = a.a || "skip";
      }
    }
    const rel = path.relative(targetDir, dest);
    if (action === "skip") {
      skipped++;
      console.log(`  ${pc.yellow("skip")}     ${rel}`);
      continue;
    }
    if (flags.dryRun) {
      console.log(`  ${pc.dim("dry-run")}  ${rel} ${pc.dim("(" + action + ")")}`);
      continue;
    }
    await copyFile(src, dest, action);
    if (action === "backup") backedUp++;
    written++;
    const tag = action === "backup" ? pc.green("write+bak") : pc.green("write    ");
    console.log(`  ${tag} ${rel}`);
  }

  // 6. Update opencode.json `instructions`
  if (!flags.dryRun && parts.includes("AGENTS.md")) {
    await ensureInstructionsEntry(targetDir);
  }

  console.log(
    `\n${pc.green("✔")} Done. ${pc.bold(written)} written${
      backedUp ? `, ${backedUp} backed up` : ""
    }${skipped ? `, ${skipped} skipped` : ""}.\n`,
  );
  console.log(`Try it:  ${pc.cyan("opencode")}  →  ${pc.cyan("/agents")}\n`);
}

async function ensureInstructionsEntry(targetDir) {
  const cfgPath = path.join(targetDir, "opencode.json");
  const altPath = path.join(targetDir, "opencode.jsonc");
  const file = (await pathExists(cfgPath))
    ? cfgPath
    : (await pathExists(altPath))
      ? altPath
      : null;
  if (!file) return; // user has no config yet, that's fine
  try {
    const raw = await fs.readFile(file, "utf8");
    if (/"instructions"\s*:/.test(raw)) {
      if (!/AGENTS\.md/.test(raw)) {
        console.log(
          `  ${pc.yellow("note")}  ${path.basename(file)} has 'instructions' but no AGENTS.md entry — leaving as-is`,
        );
      }
      return;
    }
    // Insert "instructions": ["./AGENTS.md"], after the opening {
    const patched = raw.replace(
      /^\s*\{\s*\n/,
      (m) => m + '  "instructions": ["./AGENTS.md"],\n',
    );
    if (patched !== raw) {
      await fs.writeFile(file, patched);
      console.log(
        `  ${pc.green("patch")}    ${path.basename(file)} — added "instructions": ["./AGENTS.md"]`,
      );
    }
  } catch (e) {
    console.log(`  ${pc.yellow("warn")}     could not patch ${file}: ${e.message}`);
  }
}

async function uninstallCommand() {
  const targetDir = defaultConfigDir();
  if (!flags.yes) {
    const a = await prompts({
      type: "confirm",
      name: "ok",
      message: `Remove kit files from ${targetDir}? (Backups *.bak kept.)`,
      initial: false,
    });
    if (!a.ok) return console.log(pc.red("Cancelled."));
  }
  const parts = ["AGENTS.md", "agents", "skills", "commands"];
  for (const part of parts) {
    const src = path.join(TEMPLATE_DIR, part);
    if (!(await pathExists(src))) continue;
    const stat = await fs.stat(src);
    if (stat.isFile()) {
      const dest = path.join(targetDir, part);
      if (await pathExists(dest)) {
        if (!flags.dryRun) await fs.rm(dest);
        console.log(`  ${pc.red("remove")} ${part}`);
      }
    } else {
      for await (const file of walk(src)) {
        const rel = path.relative(TEMPLATE_DIR, file);
        const dest = path.join(targetDir, rel);
        if (await pathExists(dest)) {
          if (!flags.dryRun) await fs.rm(dest);
          console.log(`  ${pc.red("remove")} ${rel}`);
        }
      }
    }
  }
  console.log(`\n${pc.green("✔")} Uninstalled.\n`);
}

// ---------- entry ----------

(async () => {
  if (flags.help) return help();
  if (flags.version) return console.log(await readPkgVersion());
  try {
    if (cmd === "list") await listCommand();
    else if (cmd === "uninstall") await uninstallCommand();
    else if (cmd === "init" || cmd === "update") await initCommand();
    else {
      console.log(pc.red(`Unknown command: ${cmd}`));
      help();
      process.exit(1);
    }
  } catch (err) {
    console.error(pc.red("Error:"), err.message);
    process.exit(1);
  }
})();
