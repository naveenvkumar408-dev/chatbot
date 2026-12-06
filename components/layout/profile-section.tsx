"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  KeyRound,
  LoaderCircle,
  LogOut,
  Palette,
  Settings,
  Trash2,
  User,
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
  const router = useRouter();
  const { profile, loading } = useProfile();
  const [menuOpen, setMenuOpen] = useState(false);
  const [prevCloseKey, setPrevCloseKey] = useState(dropdownCloseKey);
  const containerRef = useRef<HTMLDivElement>(null);

  // Two-step confirmation state for Log out (0 = closed, 1 = step 1, 2 = step 2)
  const [logoutStep, setLogoutStep] = useState<0 | 1 | 2>(0);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  // Two-step confirmation state for Delete account (0 = closed, 1 = step 1, 2 = step 2)
  const [deleteStep, setDeleteStep] = useState<0 | 1 | 2>(0);
  const [isDeletingAccount, setIsDeletingAccount] = useState(false);
  const [actionError, setActionError] = useState("");

  if (dropdownCloseKey !== prevCloseKey) {
    setPrevCloseKey(dropdownCloseKey);
    setMenuOpen(false);
  }

  useEffect(() => {
    if (!menuOpen) return;

    function handleClickOutside(event: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setMenuOpen(false);
      }
    }

    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setMenuOpen(false);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [menuOpen]);

  const displayName =
    profile.fullName.trim() ||
    profile.email.split("@")[0] ||
    "User";
  const displayEmail = profile.email;
  const avatarUrl = profile.avatarUrl || undefined;
  const initials = getInitials(profile.fullName, profile.email);
  const showSkeleton = loading && !profile.id;

  function handleOpenSettings() {
    setMenuOpen(false);
    if (onSelectSettingsSection) {
      onSelectSettingsSection("profile");
    } else {
      const currentPath = window.location.pathname.startsWith("/chat")
        ? window.location.pathname
        : "/chat";
      router.push(`${currentPath}?view=settings&section=profile`);
    }
    onCloseMobileSidebar?.();
  }

  async function handleConfirmLogout() {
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

  async function handleConfirmDeleteAccount() {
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

  const confirmationDialogs = (
    <>
      {/* TWO-STEP LOG OUT CONFIRMATION DIALOG */}
      <Dialog
        open={logoutStep !== 0}
        onOpenChange={(open) => {
          if (!open && !isLoggingOut) {
            setLogoutStep(0);
            setActionError("");
          }
        }}
      >
        <DialogContent>
          {logoutStep === 1 ? (
            <>
              <DialogHeader>
                <DialogTitle>Log out of your account?</DialogTitle>
                <DialogDescription>
                  You are currently signed in as{" "}
                  <span className="font-medium text-foreground">
                    {displayEmail || displayName}
                  </span>
                  . Logging out will end your active session on this browser.
                </DialogDescription>
              </DialogHeader>

              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setLogoutStep(0)}
                >
                  Cancel
                </Button>
                <Button type="button" onClick={() => setLogoutStep(2)}>
                  Continue
                </Button>
              </DialogFooter>
            </>
          ) : (
            <>
              <DialogHeader>
                <DialogTitle>Final confirmation: Log out now?</DialogTitle>
                <DialogDescription>
                  Are you completely sure you want to log out? You will need to
                  sign in again to access your chats and saved settings.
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
                  disabled={isLoggingOut}
                  onClick={() => setLogoutStep(0)}
                >
                  Stay signed in
                </Button>
                <Button
                  type="button"
                  variant="destructive"
                  disabled={isLoggingOut}
                  onClick={() => void handleConfirmLogout()}
                >
                  {isLoggingOut ? (
                    <>
                      <LoaderCircle className="mr-2 size-4 animate-spin" />
                      Logging out...
                    </>
                  ) : (
                    <>
                      <LogOut className="mr-2 size-4" />
                      Yes, log me out
                    </>
                  )}
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* TWO-STEP DELETE ACCOUNT CONFIRMATION DIALOG */}
      <Dialog
        open={deleteStep !== 0}
        onOpenChange={(open) => {
          if (!open && !isDeletingAccount) {
            setDeleteStep(0);
            setActionError("");
          }
        }}
      >
        <DialogContent>
          {deleteStep === 1 ? (
            <>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2 text-destructive">
                  <AlertTriangle className="size-5" />
                  Delete your account?
                </DialogTitle>
                <DialogDescription>
                  Deleting your account will permanently remove your profile
                  details, saved Gemini API keys, usage logs, and every chat
                  conversation you have created.
                </DialogDescription>
              </DialogHeader>

              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setDeleteStep(0)}
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  variant="destructive"
                  onClick={() => setDeleteStep(2)}
                >
                  I understand, continue
                </Button>
              </DialogFooter>
            </>
          ) : (
            <>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2 text-destructive">
                  <AlertTriangle className="size-5" />
                  Final warning: Permanent deletion
                </DialogTitle>
                <DialogDescription>
                  This action is permanent and cannot be undone. All data for{" "}
                  <span className="font-medium text-foreground">
                    {displayEmail || "this account"}
                  </span>{" "}
                  will be erased immediately. Are you sure you want to
                  permanently delete your account?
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
                  onClick={() => setDeleteStep(0)}
                >
                  Keep my account
                </Button>
                <Button
                  type="button"
                  variant="destructive"
                  disabled={isDeletingAccount}
                  onClick={() => void handleConfirmDeleteAccount()}
                >
                  {isDeletingAccount ? (
                    <>
                      <LoaderCircle className="mr-2 size-4 animate-spin" />
                      Deleting account...
                    </>
                  ) : (
                    <>
                      <Trash2 className="mr-2 size-4" />
                      Permanently delete account
                    </>
                  )}
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  );

  if (settingsMode) {
    const navItems: Array<{
      id: SettingsSection;
      label: string;
      icon: typeof User;
    }> = [
      { id: "profile", label: "Profile", icon: User },
      { id: "appearance", label: "Appearance", icon: Palette },
      { id: "api", label: "API Configure", icon: KeyRound },
    ];

    return (
      <>
        <nav aria-label="Settings sections" className="flex flex-col gap-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeSettingsSection === item.id;

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSelectSettingsSection?.(item.id);
                  onCloseMobileSidebar?.();
                }}
                className={
                  collapsed
                    ? `flex size-10 items-center justify-center rounded-full transition-colors ${
                        isActive
                          ? "bg-accent font-medium text-accent-foreground"
                          : "text-muted-foreground hover:bg-accent/60 hover:text-foreground"
                      }`
                    : `flex w-full items-center gap-3 rounded-full px-3.5 py-2.5 text-left text-sm transition-colors ${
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

          <div className="my-3 border-t border-border" />

          <button
            type="button"
            onClick={() => {
              setActionError("");
              setLogoutStep(1);
            }}
            className={
              collapsed
                ? "flex size-10 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                : "flex w-full items-center gap-3 rounded-full px-3.5 py-2.5 text-left text-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
            }
          >
            <LogOut className="size-4 shrink-0" />
            {!collapsed && <span className="truncate">Log out</span>}
          </button>

          <button
            type="button"
            onClick={() => {
              setActionError("");
              setDeleteStep(1);
            }}
            className={
              collapsed
                ? "flex size-10 items-center justify-center rounded-full text-destructive transition-colors hover:bg-destructive/10"
                : "flex w-full items-center gap-3 rounded-full px-3.5 py-2.5 text-left text-sm font-medium text-destructive transition-colors hover:bg-destructive/10"
            }
          >
            <Trash2 className="size-4 shrink-0" />
            {!collapsed && <span className="truncate">Delete account</span>}
          </button>
        </nav>

        {confirmationDialogs}
      </>
    );
  }

  return (
    <>
      <div ref={containerRef} className="relative w-full">
        {menuOpen && (
          <div
            role="menu"
            className={
              collapsed
                ? "fixed bottom-16 left-4 z-50 w-48 overflow-hidden rounded-2xl border bg-popover text-popover-foreground shadow-lg"
                : "absolute bottom-full left-0 right-0 z-50 mb-2 w-full overflow-hidden rounded-2xl border bg-popover text-popover-foreground shadow-lg"
            }
          >
            <button
              type="button"
              role="menuitem"
              onClick={handleOpenSettings}
              className="flex w-full items-center gap-3 px-4 py-3 text-left text-sm font-medium transition-colors hover:bg-accent"
            >
              <Settings className="size-4 shrink-0 text-muted-foreground" />
              <span>Settings</span>
            </button>

            <div className="h-px bg-border" />

            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setMenuOpen(false);
                setActionError("");
                setLogoutStep(1);
              }}
              className="flex w-full items-center gap-3 px-4 py-3 text-left text-sm font-medium text-destructive transition-colors hover:bg-destructive/10"
            >
              <LogOut className="size-4 shrink-0" />
              <span>Log out</span>
            </button>
          </div>
        )}

        <button
          type="button"
          aria-expanded={menuOpen}
          aria-label="Open profile menu"
          onClick={() => setMenuOpen((prev) => !prev)}
          className={
            collapsed
              ? "mx-auto flex size-10 items-center justify-center rounded-2xl transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              : `flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                  menuOpen ? "bg-accent/70" : ""
                }`
          }
        >
          {showSkeleton ? (
            <>
              <div className="size-9 shrink-0 animate-pulse rounded-full bg-muted" />
              {!collapsed && (
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="h-3.5 w-24 animate-pulse rounded bg-muted" />
                  <div className="h-3 w-32 animate-pulse rounded bg-muted" />
                </div>
              )}
            </>
          ) : (
            <>
              <Avatar className="size-9 shrink-0 border">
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
      </div>

      {confirmationDialogs}
    </>
  );
}