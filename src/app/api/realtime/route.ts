import { getDemoEmitter } from '@/lib/data/demo-store';

export async function GET() {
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

      const onEvent = (evt: unknown) => {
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

