"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ExternalLink, RotateCw } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * Full-height frame that embeds a sibling application (AionUI, Agent Office)
 * inside the AgentOS shell. The embedded app runs as-is on its own dev server
 * or origin; this component only hosts it in an <iframe> and surfaces a small
 * chrome bar so operators can reload it or pop it out into a new tab.
 */
export function EmbeddedAppFrame({
  title,
  description,
  src
}: {
  title: string;
  description?: string;
  src: string;
}) {
  const frameRef = useRef<HTMLIFrameElement>(null);
  const [loaded, setLoaded] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  // If the embedded origin never responds, surface a hint rather than an
  // indefinitely blank frame.
  const [slow, setSlow] = useState(false);

  const reload = useCallback(() => {
    setLoaded(false);
    setSlow(false);
    setReloadKey((current) => current + 1);
  }, []);

  useEffect(() => {
    if (loaded) {
      return;
    }

    const timer = setTimeout(() => setSlow(true), 6_000);
    return () => clearTimeout(timer);
  }, [loaded, reloadKey]);

  return (
    <section className="flex min-h-[calc(100dvh-96px)] flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#050b16] shadow-[0_18px_60px_rgba(0,0,0,0.4)]">
      <header className="flex items-center justify-between gap-3 border-b border-white/10 bg-white/[0.03] px-4 py-3">
        <div className="flex flex-col">
          <span className="text-sm font-semibold text-slate-100">{title}</span>
          {description ? (
            <span className="text-xs text-slate-400">{description}</span>
          ) : null}
        </div>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={reload}
            aria-label={`Reload ${title}`}
          >
            <RotateCw className="mr-1.5 h-4 w-4" />
            Reload
          </Button>
          <Button asChild variant="secondary" size="sm">
            <a href={src} target="_blank" rel="noreferrer" aria-label={`Open ${title} in a new tab`}>
              <ExternalLink className="mr-1.5 h-4 w-4" />
              Open
            </a>
          </Button>
        </div>
      </header>

      <div className="relative flex-1 bg-[#030814]">
        {!loaded ? (
          <div className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 text-center">
            <span className="text-sm text-slate-300">Connecting to {title}…</span>
            <span className={cn("max-w-md px-6 text-xs text-slate-500", !slow && "opacity-0")}>
              Still connecting. Make sure {title} is running and reachable at{" "}
              <code className="text-slate-300">{src}</code>.
            </span>
          </div>
        ) : null}
        <iframe
          key={reloadKey}
          ref={frameRef}
          src={src}
          title={title}
          onLoad={() => setLoaded(true)}
          className="absolute inset-0 h-full w-full border-0 bg-transparent"
          allow="clipboard-read; clipboard-write; microphone; camera; fullscreen"
        />
      </div>
    </section>
  );
}
