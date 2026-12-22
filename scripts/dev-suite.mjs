#!/usr/bin/env node
/**
 * Dev suite launcher for the AgentOS umbrella.
 *
 * Starts all three stitched apps together so the AgentOS shell can surface
 * AionUI and Agent Office from its "Apps" sidebar section:
 *
 *   - AgentOS (this repo, Next.js) ....... http://localhost:3010
 *   - Agent Office server (Colyseus) ..... ws://localhost:3000
 *   - Agent Office UI (Vite) ............. http://localhost:5173  -> embedded
 *   - AionUI WebUI (bun) ................. http://localhost:25809 -> embedded
 *
 * The sibling repos are consumed AS-IS — nothing here modifies them. Each app
 * runs its own dev command in its own working directory. If a repo is missing
 * or a command is unavailable, that app is skipped with a warning and the rest
 * still come up (its tab simply shows a "Connecting…" state until it is running).
 *
 * Override locations with env vars:
 *   AIONUI_DIR         (default ../AionUi)
 *   AGENT_OFFICE_DIR   (default ../agent-office)
 *   AGENTOS_PORT       (default 3010)
 */

import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const parentDir = resolve(repoRoot, "..");

const aionuiDir = process.env.AIONUI_DIR ? resolve(process.env.AIONUI_DIR) : resolve(parentDir, "AionUi");
const agentOfficeDir = process.env.AGENT_OFFICE_DIR
  ? resolve(process.env.AGENT_OFFICE_DIR)
  : resolve(parentDir, "agent-office");
const agentosPort = process.env.AGENTOS_PORT ?? "3010";

const COLORS = ["[36m", "[35m", "[32m", "[33m"];
const RESET = "[0m";

/** @type {{name: string, cwd: string, command: string, args: string[], required?: boolean}[]} */
const services = [
  {
    name: "agentos",
    cwd: repoRoot,
    command: "pnpm",
    args: ["exec", "next", "dev", "-p", agentosPort],
    required: true
  },
  {
    name: "agent-office",
    cwd: agentOfficeDir,
    command: "npm",
    args: ["run", "dev"]
  },
  {
    name: "aionui",
    cwd: aionuiDir,
    command: "bun",
    args: ["run", "webui"]
  }
];

const children = [];
let shuttingDown = false;

function log(name, color, line) {
  process.stdout.write(`${color}[${name}]${RESET} ${line}\n`);
}

function start(service, color) {
  if (!existsSync(service.cwd)) {
    log(service.name, color, `skipped — directory not found: ${service.cwd}`);
    if (service.required) {
      log(service.name, color, "this service is required; aborting.");
      shutdown(1);
    }
    return;
  }

  log(service.name, color, `starting: ${service.command} ${service.args.join(" ")} (cwd: ${service.cwd})`);

  const child = spawn(service.command, service.args, {
    cwd: service.cwd,
    env: process.env,
    shell: process.platform === "win32"
  });

  children.push(child);

  const pipe = (stream) => {
    let buffer = "";
    stream.setEncoding("utf8");
    stream.on("data", (chunk) => {
      buffer += chunk;
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";
      for (const line of lines) {
        log(service.name, color, line);
      }
    });
  };

  pipe(child.stdout);
  pipe(child.stderr);

  child.on("error", (error) => {
    log(service.name, color, `failed to launch (${error.message}). Is "${service.command}" installed?`);
    if (service.required) {
      shutdown(1);
    }
  });

  child.on("exit", (code, signal) => {
    if (shuttingDown) {
      return;
    }
    log(service.name, color, `exited (code=${code ?? "null"}, signal=${signal ?? "null"}).`);
    if (service.required) {
      shutdown(code ?? 1);
    }
  });
}

function shutdown(code) {
  if (shuttingDown) {
    return;
  }
  shuttingDown = true;
  for (const child of children) {
    if (!child.killed) {
      child.kill("SIGTERM");
    }
  }
  setTimeout(() => process.exit(code), 500);
}

process.on("SIGINT", () => shutdown(0));
process.on("SIGTERM", () => shutdown(0));

console.log("Starting AgentOS dev suite. Open the shell at:\n");
console.log(`  http://localhost:${agentosPort}\n`);
console.log("The AionUI and Agent Office tabs live under the sidebar 'Apps' section.\n");

services.forEach((service, index) => start(service, COLORS[index % COLORS.length]));
