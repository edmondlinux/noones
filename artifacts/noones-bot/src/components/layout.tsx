import React from "react";
import { Link, useLocation } from "wouter";
import { Activity, Settings, ListTree, Terminal } from "lucide-react";
import { useGetBotStatus, getGetBotStatusQueryKey } from "@workspace/api-client-react";
import { cn } from "@/lib/utils";

export function Layout({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();
  const { data: botStatus } = useGetBotStatus({
    query: {
      queryKey: getGetBotStatusQueryKey(),
      refetchInterval: 10000,
    }
  });

  const links = [
    { href: "/", label: "Terminal", icon: Terminal },
    { href: "/trades", label: "Trades Ledger", icon: ListTree },
    { href: "/config", label: "Bot Config", icon: Settings },
  ];

  return (
    <div className="flex h-screen w-full bg-background dark font-sans">
      <aside className="w-64 border-r border-border bg-card flex flex-col">
        <div className="p-6 border-b border-border flex items-center gap-3">
          <div className="h-8 w-8 bg-primary/20 text-primary rounded flex items-center justify-center border border-primary/50">
            <Activity size={18} />
          </div>
          <div>
            <h1 className="font-mono text-sm font-bold tracking-wider text-primary">NNS_BOT</h1>
            <p className="text-[10px] text-muted-foreground uppercase font-mono tracking-widest mt-0.5">Terminal v1.0.0</p>
          </div>
        </div>

        <nav className="flex-1 py-6 px-3 flex flex-col gap-1">
          {links.map((link) => {
            const Icon = link.icon;
            const active = location === link.href || (link.href !== "/" && location.startsWith(link.href));
            return (
              <Link key={link.href} href={link.href}>
                <div
                  className={cn(
                    "flex items-center gap-3 px-3 py-2.5 rounded-sm text-sm font-medium transition-colors cursor-pointer border border-transparent",
                    active
                      ? "bg-primary/10 text-primary border-primary/20"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground"
                  )}
                >
                  <Icon size={16} />
                  {link.label}
                </div>
              </Link>
            );
          })}
        </nav>

        <div className="p-4 border-t border-border">
          <div className="p-3 bg-muted rounded-sm border border-border">
            <div className="text-[10px] uppercase font-mono text-muted-foreground mb-2">Bot Status</div>
            <div className="flex items-center gap-2 mb-1">
              <div className={cn(
                "w-2 h-2 rounded-full",
                !botStatus
                  ? "bg-muted-foreground"
                  : botStatus.connectionStatus === "connected"
                    ? "bg-primary shadow-[0_0_8px_rgba(0,255,65,0.8)]"
                    : "bg-destructive shadow-[0_0_8px_rgba(255,0,60,0.8)]"
              )} />
              <span className="text-xs font-mono">
                {!botStatus
                  ? "CHECKING…"
                  : botStatus.connectionStatus === "connected"
                    ? "ONLINE"
                    : botStatus.connectionStatus === "auth_failed"
                      ? "AUTH FAILED"
                      : "NOT CONFIGURED"}
              </span>
            </div>
            {botStatus && botStatus.connectionStatus !== "connected" && (
              <p className="text-[10px] font-mono text-destructive mt-1 leading-snug">
                {botStatus.connectionStatus === "auth_failed"
                  ? "Invalid API credentials — check Client ID & Secret"
                  : "Set NOONES_CLIENT_ID and NOONES_CLIENT_SECRET"}
              </p>
            )}
            <div className="flex items-center justify-between text-xs font-mono mt-3 text-muted-foreground">
              <span>Active Trades</span>
              <span className="text-foreground">{botStatus?.activeTradeCount ?? 0}</span>
            </div>
          </div>
        </div>
      </aside>

      <main className="flex-1 overflow-auto flex flex-col relative">
        {/* Subtle grid pattern background for the terminal feel */}
        <div className="absolute inset-0 pointer-events-none opacity-[0.02]" 
          style={{ backgroundImage: "linear-gradient(to right, #ffffff 1px, transparent 1px), linear-gradient(to bottom, #ffffff 1px, transparent 1px)", backgroundSize: "40px 40px" }}></div>
        <div className="flex-1 relative z-10 p-6 md:p-8">
          {children}
        </div>
      </main>
    </div>
  );
}
