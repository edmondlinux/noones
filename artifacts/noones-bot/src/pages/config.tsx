import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Save, Power, PowerOff, CheckCircle2 } from "lucide-react";
import { useGetConfig, getGetConfigQueryKey, useUpdateConfig } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

const formSchema = z.object({
  paymentDetails: z.string().min(1, "Payment details are required").max(1000),
  evidenceRequestMessage: z.string().min(1, "Evidence request message is required").max(1000),
  isActive: z.boolean()
});

type FormValues = z.infer<typeof formSchema>;

export default function Config() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  
  const { data: config, isLoading } = useGetConfig({
    query: {
      queryKey: getGetConfigQueryKey()
    }
  });

  const updateMutation = useUpdateConfig();

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      paymentDetails: "",
      evidenceRequestMessage: "",
      isActive: false
    }
  });

  // Update form when data loads
  useEffect(() => {
    if (config) {
      form.reset({
        paymentDetails: config.paymentDetails,
        evidenceRequestMessage: config.evidenceRequestMessage,
        isActive: config.isActive ?? false
      });
    }
  }, [config, form]);

  function onSubmit(data: FormValues) {
    updateMutation.mutate(
      { data },
      {
        onSuccess: (updatedConfig) => {
          // Update cache locally instead of invalidating to prevent jitter
          queryClient.setQueryData(getGetConfigQueryKey(), updatedConfig);
          toast({
            title: "Configuration Saved",
            description: "Bot settings have been updated successfully.",
            variant: "default",
          });
        },
        onError: (error) => {
          toast({
            title: "Error saving configuration",
            description: "Failed to update bot settings.",
            variant: "destructive",
          });
          console.error(error);
        }
      }
    );
  }

  // Toggle active state immediately
  const toggleActive = (checked: boolean) => {
    form.setValue("isActive", checked);
    updateMutation.mutate(
      { data: { isActive: checked } },
      {
        onSuccess: (updatedConfig) => {
          queryClient.setQueryData(getGetConfigQueryKey(), updatedConfig);
          toast({
            title: checked ? "Bot Activated" : "Bot Paused",
            description: checked 
              ? "The bot is now actively monitoring and responding to trades." 
              : "The bot has been paused and will ignore new trade events.",
          });
        }
      }
    );
  };

  const paymentDetailsVal = form.watch("paymentDetails");
  const evidenceRequestVal = form.watch("evidenceRequestMessage");

  if (isLoading) {
    return (
      <div className="space-y-6 max-w-4xl">
        <div>
          <Skeleton className="h-8 w-48 mb-2" />
          <Skeleton className="h-4 w-96" />
        </div>
        <Card className="border-border">
          <CardHeader>
            <Skeleton className="h-6 w-32 mb-2" />
            <Skeleton className="h-4 w-64" />
          </CardHeader>
          <CardContent className="space-y-4">
            <Skeleton className="h-[150px] w-full" />
            <Skeleton className="h-[150px] w-full" />
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-4xl mx-auto md:mx-0">
      <div className="flex flex-col sm:flex-row gap-4 sm:items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Bot Configuration</h1>
          <p className="text-muted-foreground text-sm font-mono mt-1">Manage automated responses and operating state.</p>
        </div>
        
        <Card className="bg-card/50 border-border inline-flex p-3 items-center gap-4">
          <div className="flex flex-col">
            <span className="text-xs font-mono uppercase text-muted-foreground font-semibold tracking-wider">Master Switch</span>
            <span className="text-sm font-mono font-bold text-foreground">
              {form.watch("isActive") ? "ACTIVE" : "PAUSED"}
            </span>
          </div>
          <Switch 
            checked={form.watch("isActive")} 
            onCheckedChange={toggleActive}
            disabled={updateMutation.isPending}
            className="data-[state=checked]:bg-primary"
          />
        </Card>
      </div>

      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="space-y-6">
              <Card className="border-border bg-card/50">
                <CardHeader>
                  <CardTitle className="text-base font-mono uppercase tracking-wider">Message Templates</CardTitle>
                  <CardDescription className="font-mono text-xs">Configure exactly what the bot says in chat.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-6">
                  <FormField
                    control={form.control}
                    name="paymentDetails"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="font-mono text-xs uppercase text-muted-foreground flex justify-between">
                          Payment Details <span className="text-primary">Sent on start</span>
                        </FormLabel>
                        <FormControl>
                          <Textarea 
                            placeholder="Enter payment instructions, bank details, etc."
                            className="font-mono text-sm min-h-[160px] bg-background resize-y"
                            {...field}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="evidenceRequestMessage"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="font-mono text-xs uppercase text-muted-foreground flex justify-between">
                          Evidence Request <span className="text-orange-500">Sent on paid marked</span>
                        </FormLabel>
                        <FormControl>
                          <Textarea 
                            placeholder="Please provide receipt and sender name..."
                            className="font-mono text-sm min-h-[120px] bg-background resize-y"
                            {...field}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </CardContent>
                <CardFooter className="border-t border-border bg-card p-4">
                  <Button 
                    type="submit" 
                    className="w-full font-mono font-bold tracking-widest text-primary-foreground"
                    disabled={updateMutation.isPending}
                  >
                    {updateMutation.isPending ? (
                      <span className="flex items-center gap-2">SAVING...</span>
                    ) : (
                      <span className="flex items-center gap-2"><Save size={16} /> SAVE CONFIGURATION</span>
                    )}
                  </Button>
                </CardFooter>
              </Card>
            </div>

            <div>
              <Card className="border-border bg-background sticky top-6 shadow-2xl">
                <CardHeader className="border-b border-border/50 bg-card/50">
                  <CardTitle className="text-sm font-mono flex items-center gap-2 text-muted-foreground">
                    <TerminalIcon size={16} /> Chat Preview
                  </CardTitle>
                </CardHeader>
                <CardContent className="p-4 space-y-6 font-mono text-sm h-[480px] overflow-auto">
                  <div className="flex flex-col gap-1">
                    <div className="text-[10px] text-muted-foreground text-center mb-2">Trade Started (System)</div>
                    <div className="bg-card border border-border p-3 rounded-md rounded-tl-none self-start max-w-[85%] relative">
                      <div className="absolute -top-4 -left-1 text-[10px] text-primary font-bold">Bot</div>
                      <p className="whitespace-pre-wrap text-foreground/90">{paymentDetailsVal || "No payment details configured"}</p>
                    </div>
                  </div>

                  <div className="flex flex-col gap-1 mt-8">
                    <div className="text-[10px] text-muted-foreground text-center mb-2">Buyer marked as paid (System)</div>
                    <div className="bg-card border border-border p-3 rounded-md rounded-tl-none self-start max-w-[85%] relative mt-2">
                      <div className="absolute -top-4 -left-1 text-[10px] text-primary font-bold">Bot</div>
                      <p className="whitespace-pre-wrap text-foreground/90">{evidenceRequestVal || "No evidence request configured"}</p>
                    </div>
                  </div>
                  
                  <div className="flex flex-col gap-1 mt-8 opacity-50">
                    <div className="bg-muted border border-border p-3 rounded-md rounded-tr-none self-end max-w-[85%] relative mt-2">
                      <div className="absolute -top-4 -right-1 text-[10px] text-muted-foreground font-bold">Buyer</div>
                      <p className="whitespace-pre-wrap text-foreground/90">Sent from John Doe. Here is the screenshot.</p>
                      <div className="mt-2 w-full h-24 border border-dashed border-border rounded flex items-center justify-center">
                        Image Attachment
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </form>
      </Form>
    </div>
  );
}

function TerminalIcon({ size }: { size: number }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinelinejoin="round">
      <polyline points="4 17 10 11 4 5"></polyline>
      <line x1="12" y1="19" x2="20" y2="19"></line>
    </svg>
  );
}
