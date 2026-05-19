import { useParams, Link } from "wouter";
import { format } from "date-fns";
import { ArrowLeft, ExternalLink, MessageSquare, Image as ImageIcon, User, Check, Clock } from "lucide-react";
import { 
  useGetTrade, getGetTradeQueryKey,
  useGetTradeEvents, getGetTradeEventsQueryKey,
  useGetTradeEvidence, getGetTradeEvidenceQueryKey
} from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";
import { stateColors } from "./dashboard";

const TIMELINE_STEPS = [
  { state: "STARTED", label: "Trade Started" },
  { state: "PAYMENT_DETAILS_SENT", label: "Details Sent" },
  { state: "PAID_MARKED", label: "Marked Paid" },
  { state: "EVIDENCE_REQUESTED", label: "Evidence Req" },
  { state: "EVIDENCE_RECEIVED", label: "Evidence Recv" }
];

export default function TradeDetail() {
  const { hash } = useParams<{ hash: string }>();

  const { data: trade, isLoading: tradeLoading } = useGetTrade(hash, {
    query: {
      enabled: !!hash,
      queryKey: getGetTradeQueryKey(hash),
      refetchInterval: 15000
    }
  });

  const { data: events, isLoading: eventsLoading } = useGetTradeEvents(hash, {
    query: {
      enabled: !!hash,
      queryKey: getGetTradeEventsQueryKey(hash),
      refetchInterval: 15000
    }
  });

  const { data: evidence, isLoading: evidenceLoading } = useGetTradeEvidence(hash, {
    query: {
      enabled: !!hash,
      queryKey: getGetTradeEvidenceQueryKey(hash),
      refetchInterval: 15000
    }
  });

  if (tradeLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-32" />
        <Skeleton className="h-32 w-full" />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <Skeleton className="h-64" />
          <Skeleton className="h-64" />
        </div>
      </div>
    );
  }

  if (!trade) {
    return (
      <div className="flex flex-col items-center justify-center h-64 text-center">
        <div className="text-destructive mb-2">Trade not found</div>
        <p className="text-muted-foreground text-sm font-mono mb-4">Hash: {hash}</p>
        <Link href="/trades" className="text-primary hover:underline text-sm font-mono flex items-center gap-1">
          <ArrowLeft size={14} /> Back to Ledger
        </Link>
      </div>
    );
  }

  // Determine current step index
  const currentStepIndex = TIMELINE_STEPS.findIndex(s => s.state === trade.botState);
  
  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <div className="flex items-center gap-4">
        <Link href="/trades" className="p-2 rounded-md hover:bg-muted text-muted-foreground hover:text-foreground transition-colors">
          <ArrowLeft size={16} />
        </Link>
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold tracking-tight font-mono">{trade.tradeHash}</h1>
            <a 
              href={`https://noones.com/trade/${trade.tradeHash}`} 
              target="_blank" 
              rel="noreferrer"
              className="text-primary hover:text-primary/80 transition-colors"
              title="View on Noones"
            >
              <ExternalLink size={16} />
            </a>
          </div>
          <p className="text-muted-foreground text-sm font-mono mt-1">
            Opened {format(new Date(trade.createdAt), "PPpp")}
          </p>
        </div>
        <div className="ml-auto">
          <Badge variant="outline" className="font-mono bg-card px-3 py-1">
            {trade.noonesStatus}
          </Badge>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card className="bg-card/50 border-border">
          <CardContent className="p-4 flex flex-col gap-1">
            <span className="text-xs font-mono text-muted-foreground uppercase tracking-wider">Buyer</span>
            <span className="font-bold font-mono text-lg">{trade.buyerUsername}</span>
          </CardContent>
        </Card>
        <Card className="bg-card/50 border-border">
          <CardContent className="p-4 flex flex-col gap-1">
            <span className="text-xs font-mono text-muted-foreground uppercase tracking-wider">Fiat</span>
            <span className="font-bold font-mono text-lg">{trade.fiatAmount} <span className="text-muted-foreground text-sm">{trade.fiatCurrency}</span></span>
          </CardContent>
        </Card>
        <Card className="bg-card/50 border-border">
          <CardContent className="p-4 flex flex-col gap-1">
            <span className="text-xs font-mono text-muted-foreground uppercase tracking-wider">Crypto</span>
            <span className="font-bold font-mono text-lg">{trade.cryptoAmount} <span className="text-muted-foreground text-sm">{trade.cryptoCurrency}</span></span>
          </CardContent>
        </Card>
        <Card className="bg-card/50 border-border">
          <CardContent className="p-4 flex flex-col gap-1">
            <span className="text-xs font-mono text-muted-foreground uppercase tracking-wider">Method</span>
            <span className="font-bold font-mono text-lg truncate" title={trade.paymentMethod || "Unknown"}>
              {trade.paymentMethod || "N/A"}
            </span>
          </CardContent>
        </Card>
      </div>

      <Card className="border-border overflow-hidden">
        <CardHeader className="bg-card/30 border-b border-border pb-4">
          <CardTitle className="text-sm font-mono uppercase tracking-wider">Bot Execution State</CardTitle>
        </CardHeader>
        <CardContent className="p-6 md:p-8">
          <div className="relative">
            {/* Timeline track */}
            <div className="absolute left-0 top-1/2 -translate-y-1/2 w-full h-0.5 bg-border -z-10 hidden sm:block"></div>
            
            <div className="flex flex-col sm:flex-row justify-between gap-6 sm:gap-0">
              {TIMELINE_STEPS.map((step, idx) => {
                const isCompleted = idx <= currentStepIndex;
                const isCurrent = idx === currentStepIndex;
                
                return (
                  <div key={step.state} className="flex flex-row sm:flex-col items-center gap-4 sm:gap-3 relative">
                    {/* Vertical track for mobile */}
                    {idx !== TIMELINE_STEPS.length - 1 && (
                      <div className="absolute left-4 top-10 w-0.5 h-full bg-border -z-10 sm:hidden"></div>
                    )}
                    
                    <div className={cn(
                      "w-8 h-8 rounded-full flex items-center justify-center shrink-0 border-2 bg-background z-10 transition-colors",
                      isCompleted ? "border-primary text-primary" : "border-muted text-muted-foreground",
                      isCurrent && "shadow-[0_0_10px_rgba(0,255,65,0.3)] bg-primary/10"
                    )}>
                      {isCompleted ? <Check size={14} /> : <Clock size={14} />}
                    </div>
                    <div className="sm:text-center">
                      <div className={cn(
                        "font-mono text-xs font-bold",
                        isCompleted ? "text-foreground" : "text-muted-foreground"
                      )}>
                        {step.label}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Card className="border-border flex flex-col h-[500px]">
          <CardHeader className="bg-card/30 border-b border-border pb-4 shrink-0">
            <CardTitle className="text-sm font-mono uppercase tracking-wider">Event Log</CardTitle>
          </CardHeader>
          <CardContent className="p-0 overflow-auto flex-1">
            {eventsLoading ? (
              <div className="p-4 space-y-4">
                <Skeleton className="h-12 w-full" />
                <Skeleton className="h-12 w-full" />
              </div>
            ) : events && events.length > 0 ? (
              <div className="divide-y divide-border/50">
                {events.map((event) => (
                  <div key={event.id} className="p-4 hover:bg-muted/30 transition-colors">
                    <div className="flex items-start justify-between mb-1">
                      <div className="font-mono text-xs font-bold text-primary">
                        {event.eventType}
                      </div>
                      <div className="font-mono text-[10px] text-muted-foreground">
                        {format(new Date(event.createdAt), "MMM d, HH:mm:ss")}
                      </div>
                    </div>
                    {event.data && (
                      <div className="mt-2 text-xs font-mono bg-background border border-border/50 p-2 rounded text-muted-foreground break-all whitespace-pre-wrap">
                        {event.data}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <div className="h-full flex items-center justify-center text-muted-foreground font-mono text-sm p-4">
                No events recorded.
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="border-border flex flex-col h-[500px]">
          <CardHeader className="bg-card/30 border-b border-border pb-4 shrink-0">
            <CardTitle className="text-sm font-mono uppercase tracking-wider">Payment Evidence</CardTitle>
            <CardDescription className="text-xs font-mono mt-1">Data collected from buyer chat</CardDescription>
          </CardHeader>
          <CardContent className="p-4 overflow-auto flex-1 flex flex-col gap-4">
            {evidenceLoading ? (
              <div className="space-y-4">
                <Skeleton className="h-20 w-full" />
                <Skeleton className="h-40 w-full" />
              </div>
            ) : evidence && evidence.length > 0 ? (
              evidence.map((ev) => (
                <div key={ev.id} className="space-y-4">
                  {(ev.senderName || ev.messageText) && (
                    <div className="bg-muted/50 rounded-md p-4 border border-border">
                      {ev.senderName && (
                        <div className="flex items-center gap-2 mb-2">
                          <User size={14} className="text-primary" />
                          <span className="text-xs font-mono text-muted-foreground uppercase">Extracted Name:</span>
                          <span className="font-mono text-sm font-bold bg-background px-2 py-0.5 rounded border border-border/50">{ev.senderName}</span>
                        </div>
                      )}
                      
                      {ev.senderName && ev.messageText && <Separator className="my-3 opacity-50" />}
                      
                      {ev.messageText && (
                        <div className="flex items-start gap-2">
                          <MessageSquare size={14} className="text-primary mt-1 shrink-0" />
                          <div className="flex-1">
                            <span className="text-xs font-mono text-muted-foreground uppercase block mb-1">Message:</span>
                            <p className="text-sm bg-background p-2 rounded border border-border/50 font-mono text-foreground/90 whitespace-pre-wrap">{ev.messageText}</p>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                  
                  {ev.screenshotUrl && (
                    <div className="border border-border rounded-md overflow-hidden bg-card/50">
                      <div className="p-2 border-b border-border bg-muted/30 flex items-center gap-2">
                        <ImageIcon size={14} className="text-primary" />
                        <span className="text-xs font-mono uppercase tracking-wider">Screenshot Attached</span>
                      </div>
                      <div className="p-2">
                        <img 
                          src={ev.screenshotUrl} 
                          alt="Payment Evidence" 
                          className="w-full h-auto rounded border border-border/50"
                          loading="lazy"
                        />
                      </div>
                    </div>
                  )}
                  
                  {/* If the record exists but has no visual data, show a marker */}
                  {!ev.senderName && !ev.messageText && !ev.screenshotUrl && (
                    <div className="text-xs font-mono text-muted-foreground p-2 border border-dashed border-border rounded-sm text-center">
                      Evidence record logged without data payload
                    </div>
                  )}
                </div>
              ))
            ) : (
              <div className="h-full flex flex-col items-center justify-center text-muted-foreground p-4">
                <ImagePlaceholder />
                <p className="font-mono text-sm mt-4 text-center">Waiting for buyer to provide evidence.</p>
                <p className="font-mono text-xs mt-1 opacity-50 text-center max-w-[250px]">Bot automatically extracts images and names from chat after 'PAID_MARKED' state.</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function ImagePlaceholder() {
  return (
    <div className="w-16 h-16 rounded-md border-2 border-dashed border-border flex items-center justify-center opacity-20">
      <ImageIcon size={24} />
    </div>
  );
}
