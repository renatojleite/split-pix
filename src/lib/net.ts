// Diferencia "sem internet" de "banco de dados pausado" (Supabase grátis pausa após ~7 dias sem uso).

export const PAUSED_MSG = 'Banco de dados pausado. Tente de novo em alguns minutos.';
export const OFFLINE_MSG = 'Sem conexão. Tente de novo.';

const PROBE = 'https://clients3.google.com/generate_204';
let probe: { at: number; ok: boolean } | null = null;

async function withTimeout(f: typeof fetch, url: string, ms: number): Promise<Response | null> {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), ms);
  try {
    return await f(url, { signal: ctl.signal });
  } catch {
    return null;
  } finally {
    clearTimeout(t);
  }
}

/** A internet do celular funciona? (guardado por 30 s) */
export async function internetOk(f: typeof fetch = fetch, now = Date.now()): Promise<boolean> {
  if (probe && now - probe.at < 30_000) return probe.ok;
  const r = await withTimeout(f, PROBE, 4000);
  probe = { at: now, ok: !!r && r.status < 500 };
  return probe.ok;
}

export function resetProbe() {
  probe = null;
}

/**
 * fetch do Supabase: se o servidor responde "pausado" (540 ou texto "paused") ou não responde
 * enquanto a internet funciona, falha com PAUSED_MSG em vez do genérico "Network request failed".
 */
export function guardedFetch(f: typeof fetch = fetch): typeof fetch {
  return async (input, init) => {
    let res: Response;
    try {
      res = await f(input, init);
    } catch (e) {
      if (init?.signal?.aborted) throw e;
      if (await internetOk(f)) throw new TypeError(PAUSED_MSG);
      throw e;
    }
    if (res.status === 540) throw new TypeError(PAUSED_MSG);
    if (res.status >= 500) {
      const body = await res.clone().text().catch(() => '');
      if (/paused|pausad/i.test(body)) throw new TypeError(PAUSED_MSG);
    }
    return res;
  };
}

/** Mensagem amigável para erros de rede vindos do Supabase. */
export function networkMessage(m: string): string | null {
  if (/pausado/i.test(m)) return PAUSED_MSG;
  if (/fetch|network/i.test(m)) return OFFLINE_MSG;
  return null;
}
