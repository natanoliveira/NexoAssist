import type { Metadata } from 'next';
import { AppSidebar, MobileBar } from '@/components/app-sidebar';
import { ChatView } from '@/components/chat/chat-view';
import { currentConversation, loadConversation } from '@/lib/conversation';
import { requireSession } from '@/lib/session';

export const metadata: Metadata = { title: 'Atendimento · Nexo Assist' };

export default async function ChatPage() {
  const session = await requireSession('employee');
  const initial = await loadConversation(await currentConversation(session));
  return (
    <div className="flex h-svh bg-background">
      <AppSidebar session={session} area="Atendimento" />
      <main className="flex min-w-0 flex-1 flex-col">
        <MobileBar session={session} />
        <div className="min-h-0 flex-1">
          <ChatView initial={initial} firstName={session.name.split(' ')[0] ?? session.name} />
        </div>
      </main>
    </div>
  );
}
