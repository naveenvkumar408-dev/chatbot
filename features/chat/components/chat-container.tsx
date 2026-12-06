"use client";

import {
    useCallback,
    useEffect,
    useRef,
    useState,
    useSyncExternalStore,
} from "react";
import dynamic from "next/dynamic";
import { useRouter, useSearchParams } from "next/navigation";
import type { PointerEvent as ReactPointerEvent } from "react";
import { Menu, Sparkles, Moon, Sun, ArrowLeft } from "lucide-react";
import { useTheme } from "next-themes";

import { Button } from "@/components/ui/button";
import { Sidebar, type SettingsSection } from "@/components/layout/sidebar";
import { LoadingSpinner } from "@/components/shared/loading-spinner";
import { ChatInput } from "./chat-input";
import { MessageList } from "./message-list";
import { useChat } from "../hooks/use-chat";
import { useConversations } from "@/features/conversation/hooks/use-conversations";
import { DEFAULT_GEMINI_MODEL, type GeminiModelId } from "@/lib/models";

const ProfileCompletionForm = dynamic(
    () =>
        import("@/features/profile/components/profile-completion-form").then(
            (mod) => mod.ProfileCompletionForm,
        ),
    {
        loading: () => (
            <div className="flex justify-center py-12">
                <LoadingSpinner text="Loading profile..." compact />
            </div>
        ),
    },
);

const ApiConfigForm = dynamic(
    () =>
        import("@/features/settings/components/api-config-form").then(
            (mod) => mod.ApiConfigForm,
        ),
    {
        loading: () => (
            <div className="flex justify-center py-12">
                <LoadingSpinner text="Loading API settings..." compact />
            </div>
        ),
    },
);

interface ChatContainerProps {
    conversationId?: string;
}

const SIDEBAR_COLLAPSED_KEY = "chat_sidebar_collapsed_v1";
const SIDEBAR_COLLAPSED_EVENT = "chat-sidebar-collapsed-change";
const emptySubscribe = () => () => {};

function subscribeSidebarCollapsed(callback: () => void) {
    window.addEventListener("storage", callback);
    window.addEventListener(SIDEBAR_COLLAPSED_EVENT, callback);
    return () => {
        window.removeEventListener("storage", callback);
        window.removeEventListener(SIDEBAR_COLLAPSED_EVENT, callback);
    };
}

function getSidebarCollapsedSnapshot(): boolean {
    try {
        return window.localStorage.getItem(SIDEBAR_COLLAPSED_KEY) === "true";
    } catch {
        return false;
    }
}

function getSidebarCollapsedServerSnapshot(): boolean {
    return false;
}

export function ChatContainer({ conversationId }: ChatContainerProps) {
    const router = useRouter();
    const searchParams = useSearchParams();
    const isSettingsView = searchParams.get("view") === "settings";
    const { theme, setTheme } = useTheme();
    const mounted = useSyncExternalStore(
        emptySubscribe,
        () => true,
        () => false,
    );
    const [selectedModel, setSelectedModel] =
        useState<GeminiModelId>(DEFAULT_GEMINI_MODEL);

    const {
        conversations,
        activeConversationId,
        isLoaded: conversationsLoaded,
        error: conversationError,
        createConversation,
        selectConversation,
        deleteConversation,
        updateConversationTitle,
    } = useConversations(conversationId);

    useEffect(() => {
        if (conversationError) {
            console.error(
                "[ChatContainer] Conversation loading error:",
                conversationError,
            );
        }
    }, [conversationError]);

    const currentConversationId = conversationId ?? activeConversationId;
    const returnToParam = searchParams.get("returnTo");

    const sectionParam = searchParams.get("section");
    const settingsSection: SettingsSection =
        sectionParam === "appearance"
            ? "appearance"
            : sectionParam === "api"
                ? "api"
                : "profile";

    function selectSettingsSection(section: SettingsSection) {
        const targetConversationId = currentConversationId ?? returnToParam;
        const basePath = targetConversationId
            ? `/chat/${targetConversationId}`
            : "/chat";
        router.push(`${basePath}?view=settings&section=${section}`);
    }

    function handleBackToChat() {
        const targetConversationId = currentConversationId ?? returnToParam;
        router.push(
            targetConversationId ? `/chat/${targetConversationId}` : "/chat",
        );
    }

    const chatId = currentConversationId ?? "new-chat";

    const {
        messages,
        isLoading,
        isLoaded: messagesLoaded,
        error: chatError,
        sendMessage,
    } = useChat(chatId);

    const activeConversation = conversations.find(
        (conversation) => conversation.id === chatId,
    );

    const conversationTitle = activeConversation?.title ?? "New chat";

    const [sidebarOpen, setSidebarOpen] = useState(false);

    const sidebarCollapsed = useSyncExternalStore(
        subscribeSidebarCollapsed,
        getSidebarCollapsedSnapshot,
        getSidebarCollapsedServerSnapshot,
    );

    const setSidebarCollapsed = useCallback(
        (value: boolean | ((prev: boolean) => boolean)) => {
            const current = getSidebarCollapsedSnapshot();
            const next = typeof value === "function" ? value(current) : value;
            try {
                window.localStorage.setItem(SIDEBAR_COLLAPSED_KEY, String(next));
                window.dispatchEvent(new Event(SIDEBAR_COLLAPSED_EVENT));
            } catch {
                // Ignore storage errors
            }
        },
        [],
    );

    const [sidebarWidth, setSidebarWidth] = useState(288);
    const [dropdownCloseKey, setDropdownCloseKey] = useState(0);

    const resizeStartRef = useRef<{
        pointerId: number;
        startX: number;
        startWidth: number;
    } | null>(null);

    function handleResizeStart(event: ReactPointerEvent<HTMLDivElement>) {
        event.preventDefault();

        resizeStartRef.current = {
            pointerId: event.pointerId,
            startX: event.clientX,
            startWidth: sidebarWidth,
        };

        event.currentTarget.setPointerCapture(event.pointerId);
        setDropdownCloseKey((previous) => previous + 1);
    }

    function handleResizeMove(event: ReactPointerEvent<HTMLDivElement>) {
        const start = resizeStartRef.current;

        if (!start || start.pointerId !== event.pointerId) return;

        const isMobile = window.innerWidth < 768;
        const maxWidth = isMobile ? Math.min(480, window.innerWidth * 0.85) : 480;

        const nextWidth = start.startWidth + (event.clientX - start.startX);

        setSidebarWidth(Math.min(maxWidth, Math.max(240, nextWidth)));
    }

    function handleResizeEnd(event: ReactPointerEvent<HTMLDivElement>) {
        if (resizeStartRef.current?.pointerId !== event.pointerId) return;

        resizeStartRef.current = null;

        if (event.currentTarget.hasPointerCapture(event.pointerId)) {
            event.currentTarget.releasePointerCapture(event.pointerId);
        }
    }

    async function handleNewChat() {
        if (!conversationsLoaded) return;

        try {
            const conversation = await createConversation();

            router.push(`/chat/${conversation.id}`);
            setSidebarOpen(false);
        } catch (error) {
            console.error("Could not create conversation:", error);
        }
    }

    function handleSelectConversation(id: string) {
        selectConversation(id);
        router.push(`/chat/${id}`);
        setSidebarOpen(false);
    }

    async function handleDeleteConversation(id: string) {
        try {
            const success = await deleteConversation(id);

            if (!success) {
                console.error("[ChatContainer] Conversation deletion failed:", id);
                return;
            }

            if (id === currentConversationId) {
                router.push("/chat");
            }
        } catch (error) {
            console.error("[ChatContainer] Could not delete conversation:", error);
        }
    }

    async function handleSendMessage(content: string) {
        if (!conversationsLoaded || !messagesLoaded || isLoading) return;

        try {
            let targetId = currentConversationId;
            let isNewConversation = false;

            if (!targetId) {
                const conversation = await createConversation();
                targetId = conversation.id;
                isNewConversation = true;
            }

            if (messages.length === 0) {
                const title = content.trim().replace(/\s+/g, " ").slice(0, 40);

                if (title) {
                    void updateConversationTitle(targetId, title);
                }
            }

            await sendMessage(content, targetId, selectedModel);

            if (isNewConversation) {
                router.push(`/chat/${targetId}`);
            }
        } catch (error) {
            console.error("Could not send message:", error);
        }
    }

    const sidebarProps = {
        conversations,
        activeConversationId: currentConversationId,
        isConversationsLoading: !conversationsLoaded,
        onNewChat: handleNewChat,
        onSelectConversation: handleSelectConversation,
        onDeleteConversation: handleDeleteConversation,
        onRenameConversation: updateConversationTitle,
        settingsMode: isSettingsView,
        activeSettingsSection: settingsSection,
        onSelectSettingsSection: selectSettingsSection,
        width: sidebarWidth,
        dropdownCloseKey,
    };

    return (
        <main className="flex h-dvh overflow-hidden bg-background">
            {/* Desktop resizable sidebar */}
            <div
                className="relative hidden h-full shrink-0 md:block"
                style={{
                    width: sidebarCollapsed ? 68 : sidebarWidth,
                }}
            >
                <Sidebar
                    {...sidebarProps}
                    collapsed={sidebarCollapsed}
                    onToggle={() => {
                        setDropdownCloseKey((previous) => previous + 1);
                        setSidebarCollapsed((previous) => !previous);
                    }}
                />

                {!sidebarCollapsed && (
                    <div
                        role="separator"
                        aria-label="Resize sidebar"
                        aria-orientation="vertical"
                        aria-valuemin={240}
                        aria-valuemax={480}
                        aria-valuenow={sidebarWidth}
                        tabIndex={0}
                        onPointerDown={handleResizeStart}
                        onPointerMove={handleResizeMove}
                        onPointerUp={handleResizeEnd}
                        onPointerCancel={handleResizeEnd}
                        onDoubleClick={() => setSidebarWidth(288)}
                        className="group absolute -right-1 top-0 z-30 flex h-full w-2 cursor-col-resize touch-none items-center justify-center"
                    >
                        <div className="h-full w-0.5 bg-transparent transition-colors group-hover:bg-primary/50 group-active:bg-primary" />
                    </div>
                )}
            </div>

            {/* Mobile sidebar overlay */}
            {sidebarOpen && (
                <div className="fixed inset-0 z-100 md:hidden">
                    <button
                        type="button"
                        aria-label="Close sidebar"
                        onClick={() => setSidebarOpen(false)}
                        className="absolute inset-0 size-full cursor-default bg-black/30 backdrop-blur-md"
                    />

                    <div
                        className="absolute inset-y-0 left-0 z-10 h-dvh max-w-[85vw] shadow-2xl"
                        style={{
                            width: `min(${sidebarWidth}px, 85vw)`,
                        }}
                    >
                        <Sidebar
                            {...sidebarProps}
                            collapsed={false}
                            onToggle={() => setSidebarOpen(false)}
                            onClose={() => setSidebarOpen(false)}
                        />

                        <div
                            role="separator"
                            aria-label="Resize sidebar"
                            aria-orientation="vertical"
                            onPointerDown={handleResizeStart}
                            onPointerMove={handleResizeMove}
                            onPointerUp={handleResizeEnd}
                            onPointerCancel={handleResizeEnd}
                            className="absolute -right-1 top-0 z-20 h-full w-2 cursor-col-resize touch-none"
                        />
                    </div>
                </div>
            )}

            {/* Main panel: shared header and switchable content */}
            <section className="flex min-w-0 flex-1 flex-col">
                <header className="flex h-14 w-full shrink-0 items-center border-b px-4">
                    <div className="flex min-w-0 flex-1 items-center gap-2">
                        <Button
                            variant="ghost"
                            size="icon"
                            className="md:hidden"
                            aria-label="Open sidebar"
                            onClick={() => setSidebarOpen(true)}
                        >
                            <Menu className="size-5" />
                        </Button>

                        {isSettingsView ? (
                            <Button
                                type="button"
                                variant="ghost"
                                className="-ml-2 gap-2"
                                onClick={handleBackToChat}
                            >
                                <ArrowLeft className="size-4" />
                                Back to chat
                            </Button>
                        ) : (
                            <span className="truncate font-medium">{conversationTitle}</span>
                        )}
                    </div>

                    <div className="ml-auto flex shrink-0 items-center justify-end">
                        <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            aria-label="Toggle theme"
                            onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
                        >
                            {mounted ? (
                                theme === "dark" ? (
                                    <Sun className="size-5" />
                                ) : (
                                    <Moon className="size-5" />
                                )
                            ) : (
                                <span className="size-5" />
                            )}
                        </Button>
                    </div>
                </header>

                {isSettingsView ? (
                    <div className="min-h-0 flex-1 overflow-y-auto">
                        {settingsSection === "profile" ? (
                            <ProfileCompletionForm />
                        ) : settingsSection === "api" ? (
                            <ApiConfigForm />
                        ) : (
                            <div className="mx-auto w-full max-w-3xl space-y-6 p-6 sm:p-10">
                                <div>
                                    <p className="text-sm text-muted-foreground">
                                        PERSONALIZATION
                                    </p>
                                    <h1 className="mt-2 text-2xl font-semibold">Appearance</h1>
                                    <p className="mt-2 text-sm text-muted-foreground">
                                        Customize how AI Chat looks on your device.
                                    </p>
                                </div>

                                <div className="rounded-xl border p-5">
                                    <h2 className="font-medium">Theme</h2>
                                    <p className="mt-1 text-sm text-muted-foreground">
                                        Choose your preferred appearance.
                                    </p>

                                    <div className="mt-4 flex flex-wrap gap-3">
                                        <Button
                                            type="button"
                                            variant={theme === "light" ? "secondary" : "outline"}
                                            onClick={() => setTheme("light")}
                                        >
                                            <Sun className="mr-2 size-4" />
                                            Light
                                        </Button>

                                        <Button
                                            type="button"
                                            variant={theme === "dark" ? "secondary" : "outline"}
                                            onClick={() => setTheme("dark")}
                                        >
                                            <Moon className="mr-2 size-4" />
                                            Dark
                                        </Button>

                                        <Button
                                            type="button"
                                            variant={theme === "system" ? "secondary" : "outline"}
                                            onClick={() => setTheme("system")}
                                        >
                                            System
                                        </Button>
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>
                ) : (
                    <div className="flex min-h-0 flex-1 flex-col">
                        {!messagesLoaded ? (
                            <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-5 px-4 py-6">
                                <div className="ml-auto h-10 w-48 animate-pulse rounded-2xl bg-muted" />
                                <div className="h-24 w-3/4 animate-pulse rounded-2xl bg-muted" />
                                <div className="ml-auto h-10 w-64 animate-pulse rounded-2xl bg-muted" />
                                <div className="h-16 w-2/3 animate-pulse rounded-2xl bg-muted" />
                            </div>
                        ) : messages.length === 0 && !isLoading ? (
                            <div className="flex flex-1 flex-col items-center justify-center px-4 text-center">
                                <Sparkles className="mb-5 size-8 text-muted-foreground" />

                                <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
                                    What can I help with?
                                </h1>

                                <p className="mt-3 max-w-md text-sm text-muted-foreground">
                                    Ask questions, explore ideas, or get help with your next
                                    project.
                                </p>
                            </div>
                        ) : (
                            <div className="min-h-0 flex-1 overflow-y-auto">
                                <MessageList messages={messages} isLoading={isLoading} />
                            </div>
                        )}

                        <div className="shrink-0">
                            {chatError && (
                                <p
                                    role="alert"
                                    className="mx-auto mb-2 max-w-3xl px-4 text-sm text-destructive"
                                >
                                    {chatError}
                                </p>
                            )}

                            <ChatInput
                                onSend={handleSendMessage}
                                disabled={!messagesLoaded || isLoading}
                                selectedModel={selectedModel}
                                onModelChange={setSelectedModel}
                            />
                        </div>
                    </div>
                )}
            </section>
        </main>
    );
}