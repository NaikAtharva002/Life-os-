import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { GET as getAiHealth } from '../api/ai/health';
import { POST as postAiChat } from '../api/ai/chat';
import { resetRateLimitsForTest, DEFAULT_NVIDIA_MODEL } from '../shared/nvidiaProxy';

describe('Vercel AI Serverless Routes', () => {
  const originalEnvKey = process.env.NVIDIA_API_KEY;
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    resetRateLimitsForTest();
    delete process.env.NVIDIA_API_KEY;
  });

  afterEach(() => {
    if (originalEnvKey === undefined) delete process.env.NVIDIA_API_KEY;
    else process.env.NVIDIA_API_KEY = originalEnvKey;
    globalThis.fetch = originalFetch;
  });

  it('reports health metadata without exposing secrets', async () => {
    const res = getAiHealth();
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.ok).toBe(true);
    expect(body.provider).toBe('nvidia-nim');
    expect(body.serverKeyConfigured).toBe(false);
    expect(body.defaultModel).toBe(DEFAULT_NVIDIA_MODEL);
  });

  it('rejects malformed chat payloads with 400 and missing keys with 503', async () => {
    const badJsonReq = new Request('https://example.com/api/ai/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-real-ip': '10.0.0.1' },
      body: '{invalid',
    });
    expect((await postAiChat(badJsonReq)).status).toBe(400);

    const noKeyReq = new Request('https://example.com/api/ai/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-real-ip': '10.0.0.2' },
      body: JSON.stringify({ messages: [{ role: 'user', content: 'Plan my day' }] }),
    });
    const noKeyRes = await postAiChat(noKeyReq);
    expect(noKeyRes.status).toBe(503);
    expect((await noKeyRes.json()).code).toBe('NO_API_KEY');
  });

  it('proxies validated chat requests using server env key', async () => {
    process.env.NVIDIA_API_KEY = 'nvapi-test-server-key-99999';
    globalThis.fetch = vi.fn().mockResolvedValueOnce(
      new Response(
        JSON.stringify({ choices: [{ message: { content: '### Focused\n- Ship CI safely.' } }] }),
        { status: 200 }
      )
    );

    const req = new Request('https://example.com/api/ai/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-real-ip': '10.0.0.3' },
      body: JSON.stringify({ messages: [{ role: 'user', content: 'Summarize today' }] }),
    });
    const res = await postAiChat(req);
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.provider).toBe('nvidia-nim');
    expect(data.reply).toContain('Ship CI safely');
  });
});
