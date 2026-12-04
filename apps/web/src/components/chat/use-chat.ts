'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { TurnEvent } from '@/agent/events';
import type { MessagePart } from '@/db/types';
import type { ChatData, ChatMessage } from '@/lib/chat-types';

export type ActionChip = { label: string; state: 'running' | 'done' | 'failed' };

// Resposta do agent que ainda está chegando pelo stream.
export type PendingTurn = { chips: ActionChip[]; text: string; parts: MessagePart[] };

export type ChatNotice = { code: string; message: string } | null;

type ApiError = { error: { code: string; message: string } };

const POLL_MS = 3000;

async function readError(res: Response): Promise<{ code: string; message: string }> {
  const body = (await res.json().catch(() => null)) as ApiError | null;
  return body?.error ?? { code: 'INTERNAL', message: 'Erro inesperado. Tente de novo.' };
}

const localId = () => `local-${crypto.randomUUID()}`;

export function useChat(initial: ChatData) {
  const [data, setData] = useState(initial);
  const [pending, setPending] = useState<PendingTurn | null>(null);
  const [notice, setNotice] = useState<ChatNotice>(null);
  const busy = pending !== null;
  const busyRef = useRef(false);

  const refresh = useCallback(async () => {
    const res = await fetch('/api/conversation', { cache: 'no-store' });
    if (res.ok) setData((await res.json()) as ChatData);
  }, []);

  // Com a conversa nas mãos de um analista, as respostas chegam por polling.
  const status = data.conversation.status;
  useEffect(() => {
    if (status === 'agent') return;
    const timer = setInterval(() => void refresh(), POLL_MS);
    return () => clearInterval(timer);
  }, [status, refresh]);

  const append = (message: ChatMessage) => setData((d) => ({ ...d, messages: [...d.messages, message] }));

  const send = useCallback(async (text: string) => {
    const content = text.trim();
    if (!content || busyRef.current) return;
    busyRef.current = true;
    setNotice(null);
    append({ id: localId(), role: 'user', authorName: null, content, parts: [], createdAt: new Date().toISOString(), decision: null });

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ message: content }),
      });
      if (res.status === 202) {
        const body = (await res.json()) as { status: ChatData['conversation']['status']; userMessageCount: number };
        setData((d) => ({ ...d, conversation: { ...d.conversation, status: body.status, userMessageCount: body.userMessageCount } }));
        return;
      }
      if (!res.ok || !res.body) {
        const error = await readError(res);
        // A mensagem não foi guardada no servidor: some da tela.
        setData((d) => ({ ...d, messages: d.messages.slice(0, -1) }));
        setNotice(error);
        return;
      }

      setData((d) => ({ ...d, conversation: { ...d.conversation, userMessageCount: d.conversation.userMessageCount + 1 } }));
      let turn: PendingTurn = { chips: [], text: '', parts: [] };
      setPending(turn);
      const update = (next: PendingTurn) => {
        turn = next;
        setPending(next);
      };

      const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
      let buffer = '';
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += value;
        const frames = buffer.split('\n\n');
        buffer = frames.pop() ?? '';
        for (const frame of frames) {
          const line = frame.split('\n').find((l) => l.startsWith('data: '));
          if (!line) continue;
          const event = JSON.parse(line.slice(6)) as TurnEvent;
          switch (event.type) {
            case 'action': {
              const others = turn.chips.filter((c) => c.label !== event.label);
              update({ ...turn, chips: [...others, { label: event.label, state: event.state }] });
              break;
            }
            case 'text':
              update({ ...turn, text: turn.text + event.delta });
              break;
            case 'part':
              update({ ...turn, parts: [...turn.parts, event.part] });
              break;
            case 'status':
              setData((d) => ({ ...d, conversation: { ...d.conversation, status: event.status } }));
              break;
            case 'done':
              append({
                id: event.messageId,
                role: 'agent',
                authorName: 'Nexo Assist',
                content: turn.text,
                parts: turn.parts,
                createdAt: new Date().toISOString(),
                decision: event.decision,
              });
              setData((d) => ({ ...d, conversation: { ...d.conversation, userMessageCount: event.userMessageCount } }));
              break;
            case 'error':
              setNotice({ code: event.code, message: event.message });
              break;
          }
        }
      }
      // Rascunhos novos só existem no servidor: recarrega para ter o conteúdo do cartão.
      if (turn.parts.some((p) => p.type === 'draft') || turn.chips.some((c) => c.label.startsWith('transferiu'))) await refresh();
    } catch {
      setNotice({ code: 'NETWORK', message: 'Sem conexão com o servidor. Confira sua internet e tente de novo.' });
    } finally {
      busyRef.current = false;
      setPending(null);
    }
  }, [refresh]);

  const confirmDraft = useCallback(async (id: string) => {
    const res = await fetch(`/api/drafts/${id}/confirm`, { method: 'POST' });
    if (res.ok) {
      await refresh();
      return null;
    }
    const error = await readError(res);
    if (error.code === 'DRAFT_NOT_PENDING') await refresh();
    return error;
  }, [refresh]);

  const cancelDraft = useCallback(async (id: string) => {
    const res = await fetch(`/api/drafts/${id}/cancel`, { method: 'POST' });
    await refresh();
    return res.ok ? null : await readError(res);
  }, [refresh]);

  const post = useCallback(async (url: string) => {
    setNotice(null);
    const res = await fetch(url, { method: 'POST' });
    if (res.ok) setData((await res.json()) as ChatData);
    else setNotice(await readError(res));
  }, []);

  return {
    data,
    pending,
    busy,
    notice,
    send,
    confirmDraft,
    cancelDraft,
    newConversation: () => post('/api/conversation/new'),
    requestAnalyst: () => post('/api/conversation/handoff'),
    dismissNotice: () => setNotice(null),
  };
}
