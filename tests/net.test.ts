/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { guardedFetch, networkMessage, OFFLINE_MSG, PAUSED_MSG, resetProbe } from '../src/lib/net.ts';

const fail = () => Promise.reject(new TypeError('Network request failed'));
const ok = (status = 200, body: string | null = null) => Promise.resolve(new Response(body, { status }));

test('servidor não responde mas a internet sim: banco pausado', async () => {
  resetProbe();
  const f = ((url: string) => (String(url).includes('generate_204') ? ok(204) : fail())) as unknown as typeof fetch;
  await assert.rejects(guardedFetch(f)('https://x.supabase.co/auth/v1/token'), { message: PAUSED_MSG });
});

test('sem internet: mantém o erro de rede (vira "Sem conexão")', async () => {
  resetProbe();
  const f = (() => fail()) as unknown as typeof fetch;
  await assert.rejects(guardedFetch(f)('https://x.supabase.co/rest/v1/groups'), (e: Error) => networkMessage(e.message) === OFFLINE_MSG);
});

test('resposta 540 ou "paused" do Supabase: banco pausado', async () => {
  resetProbe();
  await assert.rejects(guardedFetch((() => ok(540)) as unknown as typeof fetch)('https://x'), { message: PAUSED_MSG });
  await assert.rejects(guardedFetch((() => ok(503, 'Project is paused')) as unknown as typeof fetch)('https://x'), { message: PAUSED_MSG });
  const r = await guardedFetch((() => ok(400, '{"error":"invalid_grant"}')) as unknown as typeof fetch)('https://x');
  assert.equal(r.status, 400, 'erro normal passa direto');
});

test('mensagens: pausado vence o "fetch" do texto do supabase-js', () => {
  assert.equal(networkMessage(`TypeError: ${PAUSED_MSG}`), PAUSED_MSG);
  assert.equal(networkMessage('TypeError: Network request failed'), OFFLINE_MSG);
  assert.equal(networkMessage('Lançamento não encontrado'), null);
});
