import { Link } from "wouter";
import { format } from "date-fns";
import { ArrowRight, Activity, Clock, CheckCircle2, TrendingUp, AlertCircle } from "lucide-react";
import { useGetStats, getGetStatsQueryKey, useListTrades, getListTradesQueryKey } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";

export const stateColors: Record<string, string> = {
  STARTED: "border-blue-500/50 bg-blue-500/10 text-blue-500",
  PAYMENT_DETAILS_SENT: "border-cyan-500/50 bg-cyan-500/10 text-cyan-500",
  PAID_MARKED: "border-amber-500/50 bg-amber-500/10 text-amber-500",
  EVIDENCE_REQUESTED: "border-orange-500/50 bg-orange-500/10 text-orange-500",
  EVIDENCE_RECEIVED: "border-green-500/50 bg-green-500/10 text-green-500",
};

export default function Dashboard() {
  const { data: stats, isLoading: statsLoading } = useGetStats({
    query: {
      queryKey: getGetStatsQueryKey(),
      refetchInterval: 10000,
    }
  });

  const { data: activeTrades, isLoading: tradesLoading } = useListTrades(
    { status: "ACTIVE" },
    {
      query: {
        queryKey: getListTradesQueryKey({ status: "ACTIVE" }),
        refetchInterval: 15000,
      }
    }
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Overview</h1>
          <p className="text-muted-foreground text-sm font-mono mt-1">Real-time trading metrics and active ledger.</p>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <StatCard 
          title="Active Trades" 
          value={stats?.activeTrades} 
          icon={Activity} 
          loading={statsLoading}
          color="text-primary"
        />
        <StatCard 
          title="Paid Pending Release" 
          value={stats?.paidPendingRelease} 
          icon={Clock} 
          loading={statsLoading}
          color="text-amber-500"
        />
        <StatCard 
          title="Evidence Received" 
          value={stats?.evidenceReceived} 
          icon={CheckCircle2} 
          loading={statsLoading}
          color="text-green-500"
        />
        <StatCard 
          title="Today's Volume" 
          value={stats?.todayTrades} 
          icon={TrendingUp} 
          loading={statsLoading}
        />
      </div>

      <Card className="border-border bg-card/50">
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-lg">Live Active Ledger</CardTitle>
          <Link href="/trades" className="text-sm font-mono text-primary hover:underline flex items-center gap-1">
            View All <ArrowRight size={14} />
          </Link>
        </CardHeader>
        <CardContent>
          {tradesLoading ? (
            <div className="space-y-2">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : activeTrades && activeTrades.length > 0 ? (
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent border-border">
                  <TableHead className="w-[120px] font-mono text-xs">Hash</TableHead>
                  <TableHead className="font-mono text-xs">Buyer</TableHead>
                  <TableHead className="font-mono text-xs">Amount</TableHead>
                  <TableHead className="font-mono text-xs">Bot State</TableHead>
                  <TableHead className="text-right font-mono text-xs">Time</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {activeTrades.map((trade) => (
                  <TableRow key={trade.id} className="hover:bg-muted/50 border-border group cursor-pointer">
                    <TableCell className="font-mono text-xs">
                      <Link href={`/trades/${trade.tradeHash}`} className="hover:underline text-primary">
                        {trade.tradeHash.substring(0, 8)}
                      </Link>
                    </TableCell>
                    <TableCell className="font-mono text-xs text-muted-foreground group-hover:text-foreground transition-colors">
                      {trade.buyerUsername}
                    </TableCell>
                    <TableCell className="font-mono text-xs">
                      {trade.fiatAmount} {trade.fiatCurrency}
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className={cn("font-mono text-[10px]", stateColors[trade.botState] || "bg-secondary text-secondary-foreground")}>
                        {trade.botState.replace(/_/g, " ")}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right font-mono text-xs text-muted-foreground">
                      {format(new Date(trade.createdAt), "HH:mm:ss")}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <div className="text-center py-12 text-muted-foreground flex flex-col items-center">
              <AlertCircle size={32} className="mb-3 opacity-20" />
              <p className="font-mono text-sm">No active trades in the ledger.</p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function StatCard({ 
  title, 
  value, 
  icon: Icon, 
  loading,
  color = "text-muted-foreground"
}: { 
  title: string; 
  value?: number; 
  icon: any; 
  loading: boolean;
  color?: string;
}) {
  return (
    <Card className="border-border bg-card/50 overflow-hidden relative group">
      <div className="absolute inset-0 bg-gradient-to-br from-primary/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
      <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0 relative z-10">
        <CardTitle className="text-xs font-mono text-muted-foreground font-medium uppercase tracking-wider">
          {title}
        </CardTitle>
        <Icon className={cn("h-4 w-4", color)} />
      </CardHeader>
      <CardContent className="relative z-10">
        {loading ? (
          <Skeleton className="h-8 w-16" />
        ) : (
          <div className="text-2xl font-bold font-mono tracking-tight">{value?.toLocaleString() ?? 0}</div>
        )}
      </CardContent>
    </Card>
  );
}
