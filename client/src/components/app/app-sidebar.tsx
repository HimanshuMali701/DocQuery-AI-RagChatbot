import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { AnimatePresence, motion } from "motion/react";
import {
  Database,
  Folder,
  LayoutDashboard,
  LogOut,
  MessageSquare,
  PanelLeftClose,
  PanelLeftOpen,
  Pin,
  PinOff,
  Plus,
  Search,
  Settings,
  Trash2,
  User,
  Loader2,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";

import { BrandWordmark } from "@/components/app/brand-mark";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useApp } from "@/context/app-context";
import { cn } from "@/lib/utils";
import { groupByRecency, relativeTime } from "@/utils/format";

const navItems = [
  { to: "/workspace", label: "Workspace", icon: LayoutDashboard, exact: true },
];

export function AppSidebar({
  collapsed,
  onToggle,
  onNavigate,
}: {
  collapsed: boolean;
  onToggle: () => void;
  onNavigate?: () => void;
}) {
  const { conversations, user, togglePinned, deleteConversation, logoutUser, createConversation } = useApp();
  if (!user) return null;
  const [query, setQuery] = useState("");
  const [width, setWidth] = useState(288);
  const [creating, setCreating] = useState(false);
  const dragging = useRef(false);
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  const handleNewConversation = async () => {
    if (creating) return;
    setCreating(true);
    try {
      const conv = await createConversation("New Chat");
      if (onNavigate) onNavigate();
      navigate({
        to: "/workspace/chat/$conversationId",
        params: { conversationId: conv.id },
      });
    } catch (err: any) {
      console.error(err);
      toast.error("Failed to create new conversation");
    } finally {
      setCreating(false);
    }
  };

  const onMouseMove = useCallback((e: MouseEvent) => {
    if (!dragging.current) return;
    setWidth(Math.min(420, Math.max(232, e.clientX)));
  }, []);

  useEffect(() => {
    const stop = () => {
      dragging.current = false;
      document.body.style.userSelect = "";
    };
    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("mouseup", stop);
    return () => {
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseup", stop);
    };
  }, [onMouseMove]);

  const filtered = useMemo(
    () => conversations.filter((c) => c.title.toLowerCase().includes(query.trim().toLowerCase())),
    [conversations, query],
  );
  const pinned = filtered.filter((c) => c.pinned);
  const groups = groupByRecency(filtered.filter((c) => !c.pinned));

  const renderRow = (id: string, title: string, updatedAt: string, isPinned: boolean) => (
    <div key={id} className="group/item relative">
      <Link
        to="/workspace/chat/$conversationId"
        params={{ conversationId: id }}
        onClick={onNavigate}
        className={cn(
          "flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-sm text-sidebar-foreground/85 transition-colors hover:bg-sidebar-accent",
          pathname.includes(id) && "bg-sidebar-accent text-sidebar-accent-foreground",
        )}
      >
        <MessageSquare className="size-4 shrink-0 text-muted-foreground" strokeWidth={1.7} />
        <span className="min-w-0 flex-1 truncate">{title}</span>
        <span className="shrink-0 text-[10px] text-muted-foreground opacity-0 transition-opacity group-hover/item:opacity-0 sm:opacity-100">
          {relativeTime(updatedAt)}
        </span>
      </Link>
      <div className="absolute top-1/2 right-1.5 flex -translate-y-1/2 items-center gap-0.5 opacity-0 transition-opacity group-hover/item:opacity-100">
        <Button
          variant="ghost"
          size="icon"
          className="size-7 bg-sidebar-accent"
          aria-label={isPinned ? "Unpin conversation" : "Pin conversation"}
          onClick={() => togglePinned(id)}
        >
          {isPinned ? <PinOff className="size-3.5" /> : <Pin className="size-3.5" />}
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className="size-7 bg-sidebar-accent text-destructive"
          aria-label="Delete conversation"
          onClick={() => {
            deleteConversation(id);
            if (pathname.includes(id)) navigate({ to: "/workspace" });
          }}
        >
          <Trash2 className="size-3.5" />
        </Button>
      </div>
    </div>
  );

  return (
    <motion.aside
      animate={{ width: collapsed ? 68 : width }}
      transition={{ type: "spring", stiffness: 320, damping: 34 }}
      className="relative z-30 flex h-dvh shrink-0 flex-col border-r border-sidebar-border bg-sidebar"
    >
      <div className="flex items-center justify-between gap-7 px-2.5 py-4">
        {collapsed ? <BrandWordmark collapsed /> : <BrandWordmark />}
        <Button
          variant="ghost"
          size="icon"
          className="size-8 shrink-0 text-muted-foreground"
          onClick={onToggle}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          {collapsed ? <PanelLeftOpen className="size-8" /> : <PanelLeftClose className="size-8" />}
        </Button>
      </div>  

      <div className="px-3">
        <Button
          className={cn("w-full justify-start gap-2", collapsed && "justify-center px-0")}
          onClick={handleNewConversation}
          disabled={creating}
        >
          {creating ? <Loader2 className="size-4 animate-spin" /> : <Plus className="size-4" />}
          {!collapsed && (creating ? "Creating..." : "New conversation")}
        </Button>
      </div>

      {!collapsed && (
        <div className="relative mt-3 px-3">
          <Search className="pointer-events-none absolute top-1/2 left-6 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search conversations"
            className="h-9 bg-sidebar-accent/50 pl-9 text-sm"
          />
        </div>
      )}

      <nav className="mt-3 space-y-0.5 px-3">
        {navItems.map((item) => {
          const active = item.exact ? pathname === item.to : pathname.startsWith(item.to);
          const link = (
            <Link
              key={item.to}
              to={item.to}
              onClick={onNavigate}
              className={cn(
                "flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-sm text-sidebar-foreground/85 transition-colors hover:bg-sidebar-accent",
                collapsed && "justify-center px-0",
                active && "bg-sidebar-accent text-sidebar-accent-foreground",
              )}
            >
              <item.icon className="size-4 shrink-0" strokeWidth={1.7} />
              {!collapsed && item.label}
            </Link>
          );
          return collapsed ? (
            <Tooltip key={item.to}>
              <TooltipTrigger asChild>{link}</TooltipTrigger>
              <TooltipContent side="right">{item.label}</TooltipContent>
            </Tooltip>
          ) : (
            link
          );
        })}
      </nav>

      <div className="mt-4 min-h-0 flex-1 overflow-y-auto px-3 pb-4">
        <AnimatePresence initial={false}>
          {!collapsed && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="space-y-5"
            >
              {pinned.length > 0 && (
                <section>
                  <p className="px-2.5 pb-1.5 text-[11px] font-medium tracking-wider text-muted-foreground uppercase">
                    Pinned
                  </p>
                  <div className="space-y-0.5">
                    {pinned.map((c) => renderRow(c.id, c.title, c.updatedAt, true))}
                  </div>
                </section>
              )}

              {groups.map((group) => (
                <section key={group.label}>
                  <p className="px-2.5 pb-1.5 text-[11px] font-medium tracking-wider text-muted-foreground uppercase">
                    {group.label}
                  </p>
                  <div className="space-y-0.5">
                    {group.items.map((c) => renderRow(c.id, c.title, c.updatedAt, false))}
                  </div>
                </section>
              ))}

              {filtered.length === 0 && (
                <p className="px-2.5 py-6 text-center text-xs text-muted-foreground">
                  No conversations match “{query}”.
                </p>
              )}

              {/* <section>
                <p className="px-2.5 pb-1.5 text-[11px] font-medium tracking-wider text-muted-foreground uppercase">
                  Folders
                </p>
                <div className="flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-sm text-muted-foreground">
                  <Folder className="size-4" strokeWidth={1.7} />
                  Coming soon
                </div>
              </section> */}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <div className="border-t border-sidebar-border p-3">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              className={cn(
                "flex w-full items-center gap-2.5 rounded-xl p-2 text-left transition-colors hover:bg-sidebar-accent",
                collapsed && "justify-center",
              )}
            >
              <span
                className="grid size-8 shrink-0 place-items-center rounded-full text-xs font-semibold text-primary-foreground"
                style={{ background: "var(--gradient-brand)" }}
              >
                {user.initials}
              </span>
              {!collapsed && (
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">{user.name}</span>
                  <span className="block truncate text-xs text-muted-foreground">{}</span>
                </span>
              )}
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" side="top" className="w-56">
            <DropdownMenuItem asChild>
              <Link to="/profile">
                <User className="size-4" /> Profile
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link to="/settings">
                <Settings className="size-4" /> Settings
              </Link>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              className="text-destructive focus:text-destructive cursor-pointer"
              onSelect={() => {
                logoutUser();
                navigate({ to: "/" });
              }}
            >
              <LogOut className="size-4" /> Log out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {!collapsed && (
        <div
          onMouseDown={() => {
            dragging.current = true;
            document.body.style.userSelect = "none";
          }}
          className="absolute top-0 -right-1 hidden h-full w-2 cursor-col-resize lg:block"
          aria-hidden
        >
          <div className="mx-auto h-full w-px bg-transparent transition-colors hover:bg-primary/40" />
        </div>
      )}
    </motion.aside>
  );
}
