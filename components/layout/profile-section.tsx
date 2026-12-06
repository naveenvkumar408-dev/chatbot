"use client";

import { useState } from "react";
import {
  User,
  Palette,
  KeyRound,
  Settings,
  LogOut,
  Trash2,
} from "lucide-react";

import { authClient } from "@/lib/auth/client";
import {
  clearProfileCache,
  useProfile,
} from "@/features/profile/hooks/use-profile";
import type { SettingsSection } from "./sidebar";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface SidebarProfileProps {
  collapsed?: boolean;
  settingsMode?: boolean;
  activeSettingsSection?: SettingsSection;
  onSelectSettingsSection?: (section: SettingsSection) => void;
  onCloseMobileSidebar?: () => void;
  dropdownCloseKey?: number;
}

function getInitials(name?: string | null, email?: string | null): string {
  const source = (name && name.trim()) || (email && email.trim()) || "U";
  const parts = source.split(/\s+/).filter(Boolean);

  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }

  return source.slice(0, 2).toUpperCase();
}

export function SidebarProfile({
  collapsed = false,
  settingsMode = false,
  activeSettingsSection = "profile",
  onSelectSettingsSection,
  onCloseMobileSidebar,
  dropdownCloseKey,
}: SidebarProfileProps) {
  const { profile, loading } = useProfile();
  const [menuOpen, setMenuOpen] = useState(false);
  const [prevCloseKey, setPrevCloseKey] = useState(dropdownCloseKey);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [isDeletingAccount, setIsDeletingAccount] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [actionError, setActionError] = useState("");

  if (dropdownCloseKey !== prevCloseKey) {
    setPrevCloseKey(dropdownCloseKey);
    setMenuOpen(false);
  }

  const displayName =
    profile.fullName.trim() ||
    profile.email.split("@")[0] ||
    "User";
  const displayEmail = profile.email;
  const avatarUrl = profile.avatarUrl || undefined;
  const initials = getInitials(profile.fullName, profile.email);
  const showSkeleton = loading && !profile.id;

  function handleOpenSettings(section: SettingsSection) {
    setMenuOpen(false);
    onSelectSettingsSection?.(section);
    onCloseMobileSidebar?.();
  }

  async function handleLogout() {
    if (isLoggingOut) return;

    setIsLoggingOut(true);
    setActionError("");

    try {
      clearProfileCache();
      await authClient.signOut();
      window.location.replace("/login");
    } catch (error) {
      console.error("[SidebarProfile] Logout failed:", error);
      setActionError("Could not log out. Please try again.");
      setIsLoggingOut(false);
    }
  }

  async function handleDeleteAccount() {
    if (isDeletingAccount) return;

    setIsDeletingAccount(true);
    setActionError("");

    try {
      const response = await fetch("/api/account", {
        method: "DELETE",
        credentials: "same-origin",
      });

      if (!response.ok) {
        const data = (await response.json().catch(() => ({}))) as {
          error?: string;
        };
        throw new Error(data.error || "Failed to delete account.");
      }

      clearProfileCache();
      await authClient.signOut().catch(() => undefined);
      window.location.replace("/login");
    } catch (error) {
      console.error("[SidebarProfile] Account deletion failed:", error);
      setActionError(
        error instanceof Error
          ? error.message
          : "Could not delete account. Please try again.",
      );
      setIsDeletingAccount(false);
    }
  }

  if (settingsMode) {
    const navItems: Array<{
      id: SettingsSection;
      label: string;
      icon: typeof User;
    }> = [
      { id: "profile", label: "Profile", icon: User },
      { id: "appearance", label: "Appearance", icon: Palette },
      { id: "api", label: "API Keys", icon: KeyRound },
    ];

    return (
      <nav aria-label="Settings sections" className="flex flex-col gap-1">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeSettingsSection === item.id;

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleOpenSettings(item.id)}
              className={
                collapsed
                  ? `flex size-10 items-center justify-center rounded-lg transition-colors ${
                      isActive
                        ? "bg-accent font-medium text-accent-foreground"
                        : "text-muted-foreground hover:bg-accent/60 hover:text-foreground"
                    }`
                  : `flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm transition-colors ${
                      isActive
                        ? "bg-accent font-medium text-accent-foreground"
                        : "text-muted-foreground hover:bg-accent/60 hover:text-foreground"
                    }`
              }
            >
              <Icon className="size-4 shrink-0" />
              {!collapsed && <span className="truncate">{item.label}</span>}
            </button>
          );
        })}
      </nav>
    );
  }

  return (
    <>
      <DropdownMenu open={menuOpen} onOpenChange={setMenuOpen}>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            aria-label="Open profile menu"
            className={
              collapsed
                ? "flex size-10 items-center justify-center rounded-lg transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                : "flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            }
          >
            {showSkeleton ? (
              <>
                <div className="size-8 shrink-0 animate-pulse rounded-full bg-muted" />
                {!collapsed && (
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="h-3.5 w-24 animate-pulse rounded bg-muted" />
                    <div className="h-3 w-32 animate-pulse rounded bg-muted" />
                  </div>
                )}
              </>
            ) : (
              <>
                <Avatar className="size-8 shrink-0">
                  {avatarUrl && (
                    <AvatarImage src={avatarUrl} alt={displayName} />
                  )}
                  <AvatarFallback className="text-xs font-medium">
                    {initials}
                  </AvatarFallback>
                </Avatar>

                {!collapsed && (
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium leading-tight">
                      {displayName}
                    </p>
                    {displayEmail && (
                      <p className="truncate text-xs text-muted-foreground">
                        {displayEmail}
                      </p>
                    )}
                  </div>
                )}
              </>
            )}
          </button>
        </DropdownMenuTrigger>

        <DropdownMenuContent
          side="top"
          align="start"
          sideOffset={8}
          className="w-60"
        >
          <DropdownMenuLabel className="font-normal">
            <div className="flex flex-col space-y-1">
              <p className="truncate text-sm font-medium leading-none">
                {displayName}
              </p>
              {displayEmail && (
                <p className="truncate text-xs leading-none text-muted-foreground">
                  {displayEmail}
                </p>
              )}
            </div>
          </DropdownMenuLabel>

          <DropdownMenuSeparator />

          <DropdownMenuGroup>
            <DropdownMenuItem onClick={() => handleOpenSettings("profile")}>
              <User className="mr-2 size-4" />
              Profile
            </DropdownMenuItem>

            <DropdownMenuItem onClick={() => handleOpenSettings("appearance")}>
              <Palette className="mr-2 size-4" />
              Appearance
            </DropdownMenuItem>

            <DropdownMenuItem onClick={() => handleOpenSettings("api")}>
              <KeyRound className="mr-2 size-4" />
              API Keys &amp; Usage
            </DropdownMenuItem>

            <DropdownMenuItem onClick={() => handleOpenSettings("profile")}>
              <Settings className="mr-2 size-4" />
              Settings
            </DropdownMenuItem>
          </DropdownMenuGroup>

          <DropdownMenuSeparator />

          <DropdownMenuItem
            disabled={isLoggingOut}
            onClick={() => void handleLogout()}
          >
            <LogOut className="mr-2 size-4" />
            {isLoggingOut ? "Logging out..." : "Log out"}
          </DropdownMenuItem>

          <DropdownMenuItem
            className="text-destructive focus:text-destructive"
            onClick={() => {
              setMenuOpen(false);
              setActionError("");
              setDeleteDialogOpen(true);
            }}
          >
            <Trash2 className="mr-2 size-4" />
            Delete account
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete account</DialogTitle>
            <DialogDescription>
              This will permanently delete your account, profile, API keys, and
              all conversation history. This action cannot be undone.
            </DialogDescription>
          </DialogHeader>

          {actionError && (
            <p role="alert" className="text-sm text-destructive">
              {actionError}
            </p>
          )}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={isDeletingAccount}
              onClick={() => setDeleteDialogOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={isDeletingAccount}
              onClick={() => void handleDeleteAccount()}
            >
              {isDeletingAccount ? "Deleting..." : "Delete account"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}