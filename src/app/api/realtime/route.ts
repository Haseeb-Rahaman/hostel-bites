import { getCurrentSession } from '@/lib/auth/session';
import { getDemoEmitter } from '@/lib/data/demo-store';

interface RealtimeEventPayload {
  channel?: string;
  payload?: {
    sellerId?: string;
    customerId?: string;
    [key: string]: unknown;
  };
  timestamp?: string;
}

export async function GET(req: Request) {
  const session = await getCurrentSession();
  const emitter = getDemoEmitter();
  const encoder = new TextEncoder();

  let cleanup: (() => void) | null = null;

  const stream = new ReadableStream({
    start(controller) {
      const send = (data: unknown) => {
        try {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify(data)}\n\n`));
        } catch {
          // stream closed
        }
      };

      send({ channel: 'system', payload: { connected: true } });

      const onEvent = (evt: RealtimeEventPayload) => {
        if (evt.channel === 'orders') {
          if (!session.user) return;
          const isAdmin = session.user.role === 'platform_admin';
          const isBuyer = evt.payload?.customerId === session.user.id;
          const isSellerOwner = Boolean(session.store?.id && evt.payload?.sellerId === session.store.id);
          if (!isAdmin && !isBuyer && !isSellerOwner) return;
        }
        send(evt);
      };

      const heartbeat = setInterval(() => {
        try {
          controller.enqueue(encoder.encode(`: ping\n\n`));
        } catch {
          clearInterval(heartbeat);
        }
      }, 20000);

      emitter.on('realtime', onEvent);

      cleanup = () => {
        clearInterval(heartbeat);
        emitter.off('realtime', onEvent);
      };

      req.signal.addEventListener('abort', () => {
        cleanup?.();
      });
    },
    cancel() {
      if (cleanup) cleanup();
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
    },
  });
}

