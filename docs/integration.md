# AgentOS integration: AionUI + Agent Office

AgentOS is the umbrella shell. Two sibling apps are stitched in **as-is** and
surfaced from the sidebar's **Apps** section — no forking, no rewrites:

| Sidebar tab     | App                              | How it is hosted                    |
| --------------- | -------------------------------- | ----------------------------------- |
| **Agent Office** | [`agent-office`](https://github.com/governancemanners-coder/agent-office) | `iframe` at `NEXT_PUBLIC_AGENT_OFFICE_URL` |
| **AionUI**       | [`AionUi`](https://github.com/governancemanners-coder/AionUi)             | `iframe` at `NEXT_PUBLIC_AIONUI_URL`       |

Everything else in the sidebar (Mission Control, Agents, Tasks, Files,
Accounts, Models, Integrations, Settings) is native AgentOS, still driven by
its existing **OpenClaw** backend — that wiring is untouched.

## How the stitch works

- Each tab is a normal Next.js route (`app/agent-office/page.tsx`,
  `app/aionui/page.tsx`) that renders the shared `OperationsShell` (so the
  sidebar and top bar stay in place) with an `EmbeddedAppFrame` in the content
  area (`components/apps/embedded-app-frame.tsx`).
- `EmbeddedAppFrame` embeds the target origin in an `<iframe>` with a slim
  chrome bar (reload + open-in-new-tab) and a "Connecting…" hint if the app is
  not yet reachable.
- Target origins are read from environment variables with local-dev defaults
  (`components/apps/embedded-apps.config.ts`). Copy `.env.example` to
  `.env.local` to point them elsewhere.

The sibling repos are consumed exactly as cloned; the only integration code
lives in this repo.

## Running everything locally

The three apps use three different toolchains (pnpm / npm / bun), so they run
as separate processes. A launcher starts them together:

```bash
# from the AgentOS repo root, with AionUi/ and agent-office/ as siblings
pnpm install
pnpm dev:suite
```

Then open **http://localhost:3010**.

### Port map

| App                     | URL                       | Notes                                   |
| ----------------------- | ------------------------- | --------------------------------------- |
| AgentOS shell           | `http://localhost:3010`   | The umbrella you open in the browser    |
| Agent Office server     | `ws://localhost:3000`     | Colyseus, its own default               |
| Agent Office UI         | `http://localhost:5173`   | Vite dev server, embedded in AgentOS    |
| AionUI WebUI            | `http://localhost:25809`  | `bun run webui`, embedded in AgentOS    |

AgentOS runs on **3010** so it does not collide with Agent Office's server on
`:3000`. Override with `AGENTOS_PORT`, `AIONUI_DIR`, `AGENT_OFFICE_DIR` when
invoking `dev:suite`.

### Running an app on its own

You can also start each app with its own dev command and just point AgentOS at
it via the `NEXT_PUBLIC_*` variables. Any app that is not running simply shows
a "Connecting…" state in its tab; the rest of AgentOS is unaffected.

## Prerequisites

- **AgentOS / Agent Office**: Node + pnpm / npm.
- **AionUI WebUI**: [Bun](https://bun.sh) and the `aioncore` backend the WebUI
  expects (see AionUi's README). Until that backend is present the AionUI tab
  will show its own loading/login state — that is the app talking, not the
  embed.
