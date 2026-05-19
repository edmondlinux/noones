import { useState } from "react";
import { Link } from "wouter";
import { format } from "date-fns";
import { useListTrades, getListTradesQueryKey } from "@workspace/api-client-react";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Filter, Search } from "lucide-react";
import { cn } from "@/lib/utils";
import { stateColors } from "./dashboard";

export default function Trades() {
  const [filterState, setFilterState] = useState<string>("ALL");
  const [filterStatus, setFilterStatus] = useState<string>("ALL");

  const queryParams: any = {};
  if (filterState !== "ALL") queryParams.botState = filterState;
  if (filterStatus !== "ALL") queryParams.status = filterStatus;

  const { data: trades, isLoading } = useListTrades(queryParams, {
    query: {
      queryKey: getListTradesQueryKey(queryParams),
      refetchInterval: 15000,
    }
  });

  return (
    <div className="space-y-6 flex flex-col h-full">
      <div className="flex flex-col sm:flex-row gap-4 sm:items-center justify-between shrink-0">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Trades Ledger</h1>
          <p className="text-muted-foreground text-sm font-mono mt-1">Complete historical record of all bot interactions.</p>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <Filter size={14} className="text-muted-foreground" />
            <Select value={filterStatus} onValueChange={setFilterStatus}>
              <SelectTrigger className="w-[140px] h-9 text-xs font-mono bg-card">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All Status</SelectItem>
                <SelectItem value="ACTIVE">Active</SelectItem>
                <SelectItem value="COMPLETED">Completed</SelectItem>
                <SelectItem value="CANCELLED">Cancelled</SelectItem>
                <SelectItem value="DISPUTED">Disputed</SelectItem>
              </SelectContent>
            </Select>
          </div>
          
          <Select value={filterState} onValueChange={setFilterState}>
            <SelectTrigger className="w-[180px] h-9 text-xs font-mono bg-card">
              <SelectValue placeholder="Bot State" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All Bot States</SelectItem>
              <SelectItem value="STARTED">Started</SelectItem>
              <SelectItem value="PAYMENT_DETAILS_SENT">Details Sent</SelectItem>
              <SelectItem value="PAID_MARKED">Paid Marked</SelectItem>
              <SelectItem value="EVIDENCE_REQUESTED">Evidence Requested</SelectItem>
              <SelectItem value="EVIDENCE_RECEIVED">Evidence Received</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <Card className="flex-1 flex flex-col min-h-0 border-border bg-card/50 overflow-hidden">
        <div className="flex-1 overflow-auto">
          <Table>
            <TableHeader className="sticky top-0 bg-card z-10 shadow-[0_1px_0_hsl(var(--border))]">
              <TableRow className="hover:bg-transparent border-none">
                <TableHead className="w-[120px] font-mono text-xs">Hash</TableHead>
                <TableHead className="font-mono text-xs">Buyer</TableHead>
                <TableHead className="font-mono text-xs">Amount</TableHead>
                <TableHead className="font-mono text-xs">Status</TableHead>
                <TableHead className="font-mono text-xs">Bot State</TableHead>
                <TableHead className="text-right font-mono text-xs">Created At</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <TableRow key={i}>
                    <TableCell><Skeleton className="h-4 w-16" /></TableCell>
                    <TableCell><Skeleton className="h-4 w-24" /></TableCell>
                    <TableCell><Skeleton className="h-4 w-20" /></TableCell>
                    <TableCell><Skeleton className="h-6 w-16 rounded-full" /></TableCell>
                    <TableCell><Skeleton className="h-6 w-24 rounded-full" /></TableCell>
                    <TableCell align="right"><Skeleton className="h-4 w-32 ml-auto" /></TableCell>
                  </TableRow>
                ))
              ) : trades && trades.length > 0 ? (
                trades.map((trade) => (
                  <TableRow key={trade.id} className="hover:bg-muted/50 border-border group">
                    <TableCell className="font-mono text-xs">
                      <Link href={`/trades/${trade.tradeHash}`} className="hover:underline text-primary cursor-pointer block">
                        {trade.tradeHash.substring(0, 8)}
                      </Link>
                    </TableCell>
                    <TableCell className="font-mono text-xs text-muted-foreground group-hover:text-foreground transition-colors">
                      {trade.buyerUsername}
                    </TableCell>
                    <TableCell className="font-mono text-xs">
                      {trade.fiatAmount} {trade.fiatCurrency}
                      <div className="text-[10px] text-muted-foreground mt-0.5">
                        {trade.cryptoAmount} {trade.cryptoCurrency}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className="font-mono text-[10px] bg-background">
                        {trade.noonesStatus}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className={cn("font-mono text-[10px]", stateColors[trade.botState] || "bg-secondary text-secondary-foreground")}>
                        {trade.botState.replace(/_/g, " ")}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right font-mono text-xs text-muted-foreground">
                      {format(new Date(trade.createdAt), "MMM d, yyyy HH:mm")}
                    </TableCell>
                  </TableRow>
                ))
              ) : (
                <TableRow className="hover:bg-transparent">
                  <TableCell colSpan={6} className="h-32 text-center text-muted-foreground">
                    <div className="flex flex-col items-center justify-center">
                      <Search size={32} className="mb-3 opacity-20" />
                      <p className="font-mono text-sm">No trades found matching criteria.</p>
                    </div>
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      </Card>
    </div>
  );
}
