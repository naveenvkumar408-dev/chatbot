import { Suspense } from "react";
import { redirect } from "next/navigation";

import { ChatContainer } from "@/features/chat/components/chat-container";
import { auth } from "@/lib/auth/server";

async function ConversationContent({
  params,
}: {
  params: Promise<{ conversationId: string }>;
}) {
  const [{ data: session }, { conversationId }] = await Promise.all([
    auth.getSession(),
    params,
  ]);

  if (!session?.user) {
    redirect("/login");
  }

  return <ChatContainer conversationId={conversationId} />;
}

export default function ConversationPage({
  params,
}: {
  params: Promise<{ conversationId: string }>;
}) {
  return (
    <Suspense fallback={null}>
      <ConversationContent params={params} />
    </Suspense>
  );
}
