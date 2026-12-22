/**
 * Origins for the sibling applications embedded inside the AgentOS shell.
 *
 * Each app runs as-is on its own server; AgentOS only hosts it in an iframe.
 * Override per environment with the matching NEXT_PUBLIC_* variable so the
 * same build can point at local dev servers or deployed origins.
 */

export const AGENT_OFFICE_URL =
  process.env.NEXT_PUBLIC_AGENT_OFFICE_URL ?? "http://localhost:5173";

export const AIONUI_URL =
  process.env.NEXT_PUBLIC_AIONUI_URL ?? "http://localhost:25809";
