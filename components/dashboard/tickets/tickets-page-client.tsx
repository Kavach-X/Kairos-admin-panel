"use client";

import { useEffect, useState, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Plus, Ticket, ArrowLeftRight, Loader2, AlertTriangle } from "@/components/icons";
import { EmptyTableRow, PageHeader, SearchBox, StatusTabs, countBy, ListToolbar } from "@/components/dashboard/list-page";
import { FlowStrip } from "@/components/dashboard/flow-strip";
import { TimeAgo } from "@/components/dashboard/overview/time-ago";
import { getTicketsAction } from "@/lib/actions/ticket.actions";
import { getCustomersAction } from "@/lib/actions/customer.actions";
import { getDevicesAction } from "@/lib/actions/device.actions";
import { CreateTicketModal } from "@/components/dashboard/tickets/create-ticket-modal";
import { TicketDetailsDialog } from "@/components/dashboard/tickets/ticket-details-dialog";
import { RmaSwapModal } from "@/components/dashboard/tickets/rma-swap-modal";
import type { TicketItem, CustomerItem, DeviceItem } from "@/lib/types";

const priorityBadges: Record<
  string,
  { label: string; variant: "default" | "secondary" | "outline" | "destructive" | "warning" | "info" }
> = {
  URGENT: { label: "Urgent", variant: "destructive" },
  HIGH: { label: "High", variant: "destructive" },
  MEDIUM: { label: "Medium", variant: "warning" },
  LOW: { label: "Low", variant: "info" },
};

const statusBadges: Record<
  string,
  { label: string; variant: "default" | "secondary" | "outline" | "success" | "warning" | "info" }
> = {
  OPEN: { label: "Open", variant: "info" },
  IN_PROGRESS: { label: "In Progress", variant: "warning" },
  RESOLVED: { label: "Resolved", variant: "success" },
  CLOSED: { label: "Closed", variant: "secondary" },
};

interface TicketsInitialData {
  tickets: TicketItem[];
  customers: CustomerItem[];
  devices: DeviceItem[];
}

const PRIORITY_RANK: Record<string, number> = { URGENT: 0, HIGH: 1, MEDIUM: 2, LOW: 3 };

function TicketsPageContent({ initial }: { initial: TicketsInitialData }) {
  const searchParams = useSearchParams();
  const selectedParam = searchParams.get("selected");

  const [tickets, setTickets] = useState<TicketItem[]>(initial.tickets);
  const [customers, setCustomers] = useState<CustomerItem[]>(initial.customers);
  const [devices, setDevices] = useState<DeviceItem[]>(initial.devices);
  const [loading, setLoading] = useState(false);

  // Filters (all in the browser: the full ticket list is loaded)
  const [search, setSearch] = useState("");
  // Open on the tickets someone has to work on, most urgent first, when there are any
  const [statusFilter, setStatusFilter] = useState<string>(() => (initial.tickets.some((t) => t.status === "OPEN" || t.status === "IN_PROGRESS") ? "ACTION" : "ALL"));
  const [priorityFilter, setPriorityFilter] = useState("ALL");

  // Dialogs
  const [createOpen, setCreateOpen] = useState(false);
  const [rmaOpen, setRmaOpen] = useState(false);
  const [selectedTicket, setSelectedTicket] = useState<TicketItem | null>(null);
  const [detailsOpen, setDetailsOpen] = useState(false);

  // Auto-open ticket from URL query param (?selected=...)
  useEffect(() => {
    if (selectedParam && tickets.length > 0) {
      const match = tickets.find((t) => t.id === selectedParam);
      if (match) {
        setSelectedTicket(match);
        setDetailsOpen(true);
      }
    }
  }, [selectedParam, tickets]);

  const loadData = async () => {
    setLoading(true);
    try {
      const [ticketRes, customerRes, deviceRes] = await Promise.all([
        getTicketsAction({}),
        getCustomersAction(),
        getDevicesAction({ limit: 250 }),
      ]);

      if (ticketRes.success && ticketRes.data) {
        setTickets(ticketRes.data);
      }
      if (customerRes.success && customerRes.data) {
        setCustomers(customerRes.data);
      }
      if (deviceRes.success && deviceRes.data?.items) {
        setDevices(deviceRes.data.items);
      }
    } finally {
      setLoading(false);
    }
  };

  // Filter in memory: instant, and the tab counts below always match the list.
  const filteredTickets = tickets.filter((t) => {
    if (statusFilter === "ACTION" ? t.status !== "OPEN" && t.status !== "IN_PROGRESS" : statusFilter !== "ALL" && t.status !== statusFilter) return false;
    if (priorityFilter !== "ALL" && t.priority !== priorityFilter) return false;
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      t.id.toLowerCase().includes(q) ||
      t.title.toLowerCase().includes(q) ||
      t.customerAccount?.name.toLowerCase().includes(q) ||
      t.assignedVendor?.name.toLowerCase().includes(q)
    );
  });

  // In the work queue: most urgent first, then the oldest
  if (statusFilter === "ACTION") filteredTickets.sort((a, b) => (PRIORITY_RANK[a.priority] ?? 9) - (PRIORITY_RANK[b.priority] ?? 9) || a.createdAt.localeCompare(b.createdAt));

  const openCount = tickets.filter((t) => t.status === "OPEN").length;
  const inProgressCount = tickets.filter((t) => t.status === "IN_PROGRESS").length;
  // Urgent = high/urgent priority and still being worked on (resolved and closed don't count).
  const urgentCount = tickets.filter(
    (t) => (t.priority === "URGENT" || t.priority === "HIGH") && (t.status === "OPEN" || t.status === "IN_PROGRESS")
  ).length;
  const statusCounts = countBy(tickets, (t) => t.status);
  const urgentIn = (st: string) => tickets.some((t) => t.status === st && (t.priority === "URGENT" || t.priority === "HIGH"));
  const openTickets = tickets.filter((t) => t.status === "OPEN");
  const oldestOpen = openTickets.reduce<string | null>((a, t) => (!a || t.createdAt < a ? t.createdAt : a), null);
  const unassignedOpen = openTickets.filter((t) => !t.assignedVendor).length;

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Tickets" count={tickets.length}
        subtitle="Customer issues, hardware faults and technician visits."
        actions={
          <>
            <Button
              variant="outline"
              size="sm"
              className="h-8 gap-1.5 border-amber-500/30 text-xs font-normal text-amber-700 hover:bg-amber-500/10 dark:text-amber-400"
              onClick={() => {
                setSelectedTicket(null);
                setRmaOpen(true);
              }}
            >
              <ArrowLeftRight className="size-3.5 text-amber-500" />
              Hardware Swap (RMA)
            </Button>
            <Button size="sm" className="h-8 gap-1.5 text-xs font-normal" onClick={() => setCreateOpen(true)}>
              <Plus className="size-3.5" />
              Create Ticket
            </Button>
          </>
        }
      />

      {/* A ticket's life, left to right. Click a stage to list its tickets. */}
      <FlowStrip
        label="Ticket lifecycle"
        active={statusFilter}
        onSelect={setStatusFilter}
        steps={[
          {
            value: "OPEN",
            label: "Open",
            count: openCount,
            alert: urgentIn("OPEN") || unassignedOpen > 0,
            note: oldestOpen ? (
              <>
                Oldest <TimeAgo iso={oldestOpen} />
                {unassignedOpen > 0 ? ` · ${unassignedOpen} without a vendor` : ""}
              </>
            ) : (
              "Queue is empty"
            ),
          },
          { value: "IN_PROGRESS", label: "In progress", count: inProgressCount, alert: urgentIn("IN_PROGRESS"), note: "A technician is on it" },
          { value: "RESOLVED", label: "Resolved", count: statusCounts.RESOLVED ?? 0, note: "Fixed, waiting to close" },
          { value: "CLOSED", label: "Closed", count: statusCounts.CLOSED ?? 0, note: "Done" },
        ]}
      />
      {urgentCount > 0 && (
        <button
          type="button"
          onClick={() => {
            setStatusFilter("ACTION");
            setPriorityFilter("ALL");
          }}
          className="flex items-center gap-2 rounded-lg border border-red-500/25 bg-red-500/5 px-3 py-2 text-left text-xs text-foreground hover:bg-red-500/10"
        >
          <AlertTriangle className="size-4 shrink-0 text-red-600 dark:text-red-400" />
          <span>
            <strong>{urgentCount}</strong> high or urgent {urgentCount === 1 ? "ticket is" : "tickets are"} still open. They are at the top of Needs action.
          </span>
        </button>
      )}

      <div className="flex flex-col gap-3">
        
        <div className="flex flex-wrap items-center gap-2">

          {loading && <Loader2 className="size-3.5 animate-spin text-muted-foreground" aria-label="Refreshing" />}
        </div>
      </div>

      {/* Tickets Table */}
      <div className="overflow-hidden rounded-lg border border-border/80 bg-card">
        <ListToolbar tabs={<StatusTabs
          label="Ticket status"
          tabs={[
            { value: "ALL", label: "All", count: tickets.length },
            { value: "ACTION", label: "Needs action", count: openCount + inProgressCount },
            { value: "OPEN", label: "Open", count: statusCounts.OPEN ?? 0 },
            { value: "IN_PROGRESS", label: "In progress", count: statusCounts.IN_PROGRESS ?? 0 },
            { value: "RESOLVED", label: "Resolved", count: statusCounts.RESOLVED ?? 0 },
            { value: "CLOSED", label: "Closed", count: statusCounts.CLOSED ?? 0 },
          ]}
          active={statusFilter}
          onChange={setStatusFilter}
        />}>
          <SearchBox value={search} onChange={setSearch} placeholder="Search ticket #, title, customer or vendor..." />
          <select
            aria-label="Priority"
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            className="h-8 rounded-md border border-border/50 bg-card px-2.5 text-xs text-foreground/90 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
          >
            <option value="ALL">All priorities</option>
            <option value="URGENT">Urgent</option>
            <option value="HIGH">High</option>
            <option value="MEDIUM">Medium</option>
            <option value="LOW">Low</option>
          </select>
        </ListToolbar>
        <div className={`overflow-x-auto transition-opacity ${loading ? "opacity-60" : ""}`}>
            <table className="w-full text-left text-xs">
              <thead className="border-b border-border bg-muted/30 text-[12px] font-medium text-muted-foreground">
                <tr>
                  <th className="px-4 py-2.5 font-medium">Ticket ID</th>
                  <th className="px-4 py-2.5 font-medium">Issue Summary</th>
                  <th className="px-4 py-2.5 font-medium">Customer Site</th>
                  <th className="px-4 py-2.5 font-medium">Assigned Vendor</th>
                  <th className="px-4 py-2.5 font-medium">Priority</th>
                  <th className="px-4 py-2.5 font-medium">Status</th>
                  <th className="px-4 py-2.5 font-medium">Opened</th>
                  <th className="px-4 py-2.5 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/40">
                {filteredTickets.length === 0 && (
                  <EmptyTableRow
                    colSpan={8}
                    icon={Ticket}
                    title={tickets.length === 0 ? "No tickets yet" : "No matching tickets"}
                    hint={tickets.length === 0 ? "Create a ticket when a customer reports a problem." : "Try another tab, priority or search."}
                  />
                )}
                {filteredTickets.map((t) => {
                  const pBadge = priorityBadges[t.priority] || {
                    label: t.priority,
                    variant: "outline",
                  };
                  const sBadge = statusBadges[t.status] || {
                    label: t.status,
                    variant: "outline",
                  };
                  return (
                    <tr
                      key={t.id}
                      className="cursor-pointer transition-colors hover:bg-muted/20"
                      onClick={() => {
                        setSelectedTicket(t);
                        setDetailsOpen(true);
                      }}
                    >
                      <td className="px-4 py-3 font-mono text-xs font-medium">
                        {t.id.slice(0, 8)}...
                      </td>
                      <td className="px-4 py-3 font-medium text-foreground max-w-xs truncate">
                        {t.title}
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">
                        {t.customerAccount?.name || "Direct Customer"}
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">
                        {t.assignedVendor?.name || "Unassigned"}
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant={pBadge.variant}>{pBadge.label}</Badge>
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant={sBadge.variant}>{sBadge.label}</Badge>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-muted-foreground">
                        <TimeAgo iso={t.createdAt} />
                      </td>
                      <td className="px-4 py-3 text-right" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center justify-end gap-1.5">
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-8 w-8 p-0 text-amber-600 hover:text-amber-700 hover:bg-amber-500/10"
                            title="Hardware Swap"
                            onClick={() => {
                              setSelectedTicket(t);
                              setRmaOpen(true);
                            }}
                          >
                            <ArrowLeftRight className="size-3.5" />
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            className="h-8 text-xs"
                            onClick={() => {
                              setSelectedTicket(t);
                              setDetailsOpen(true);
                            }}
                          >
                            Manage
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
        </div>
      </div>

      {/* Modals */}
      <CreateTicketModal
        open={createOpen}
        onOpenChange={setCreateOpen}
        customers={customers}
        onSuccess={loadData}
      />

      <TicketDetailsDialog
        open={detailsOpen}
        onOpenChange={setDetailsOpen}
        ticket={selectedTicket}
        onOpenRma={(ticket) => {
          setSelectedTicket(ticket);
          setRmaOpen(true);
        }}
        onSuccess={loadData}
      />

      <RmaSwapModal
        open={rmaOpen}
        onOpenChange={setRmaOpen}
        ticket={selectedTicket}
        customers={customers}
        devices={devices}
        onSuccess={loadData}
      />
    </div>
  );
}

export function TicketsPageClient({ initial }: { initial: TicketsInitialData }) {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center min-h-[400px]">
          <Skeleton className="h-8 w-48" />
        </div>
      }
    >
      <TicketsPageContent initial={initial} />
    </Suspense>
  );
}
