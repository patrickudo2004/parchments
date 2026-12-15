/**
 * transformersCacheGuard.ts
 * Hardens `@huggingface/transformers` (v3.x) model loading & offline caching across
 * Web Workers and the main thread in SPA environments (Vite dev, Tauri, Vercel, Android WebView).
 *
 * Solves 3 critical failure modes:
 * 1. SPA HTML-as-JSON bug: If a static/SPA host returns `200 OK text/html` (`<!doctype html>`)
 *    for a missing `/models/*` path, converts it to `HTTP 404` BEFORE transformers.js can parse
 *    or cache it — making `Unexpected token '<', "<!doctype "... is not valid JSON` impossible.
 * 2. Poisoned Cache Self-Healing: Purges any `text/html` or stale `/models/<remote-repo>/`
 *    entries previously cached in `transformers-cache` before our fix.
 * 3. Offline Optional-File Crash: In transformers.js v3, `getModelFile()` throws unhandled
 *    `TypeError: Failed to fetch` while offline when probing optional HuggingFace files
 *    (e.g. `chat_template.json`, `added_tokens.json`, `normalizer.json` that 404 online and
 *    aren't cached). Returning `HTTP 404` when offline or when network egress is disabled lets
 *    transformers.js treat optional files as `null` while still serving cached files 100% offline
 *    and still throwing cleanly if a required (`fatal: true`) file is missing!
 */

let fetchGuardInstalled = false;
let allowRemoteNetwork = true;

export function setAllowRemoteNetwork(allow: boolean): void {
    allowRemoteNetwork = allow;
}

export function installTransformersFetchGuard(): void {
    if (fetchGuardInstalled || typeof globalThis === 'undefined' || typeof globalThis.fetch !== 'function') {
        return;
    }
    fetchGuardInstalled = true;

    const origFetch = globalThis.fetch.bind(globalThis);

    globalThis.fetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
        const rawUrl =
            typeof input === 'string'
                ? input
                : input instanceof URL
                    ? input.href
                    : (input as Request)?.url || '';

        const isHfRemote =
            rawUrl.startsWith('https://huggingface.co/') ||
            rawUrl.startsWith('https://hf.co/') ||
            rawUrl.includes('.hf.co/') ||
            rawUrl.includes('.huggingface.co/');

        if (isHfRemote) {
            const offline = typeof navigator !== 'undefined' && navigator.onLine === false;
            if (!allowRemoteNetwork || offline) {
                return new Response(null, {
                    status: 404,
                    statusText: 'Offline (cached files only)',
                });
            }
            try {
                return await origFetch(input, init);
            } catch {
                // Network dropped / unreachable: return 404 so optional probes (fatal=false) return null
                // instead of crashing already-cached models, while required files (fatal=true) still fail cleanly.
                return new Response(null, {
                    status: 404,
                    statusText: 'Network unavailable',
                });
            }
        }

        const res = await origFetch(input, init);

        // Guard local `/models/` fetches from SPA catch-all `index.html` responses
        if (rawUrl.includes('/models/') && res.status === 200) {
            const ct = (res.headers.get('content-type') || '').toLowerCase();
            if (ct.includes('text/html')) {
                return new Response(null, {
                    status: 404,
                    statusText: 'Model file not found locally (SPA HTML intercepted)',
                });
            }
        }

        return res;
    };
}

/**
 * Self-heals `transformers-cache` by removing:
 * - Any cached response whose `content-type` is `text/html` (poisoned SPA fallback HTML).
 * - Any local `/models/` entry belonging to a non-bundled remote HuggingFace repo.
 */
export async function purgePoisonedTransformersCache(remoteRepoSubstrings: string[] = []): Promise<number> {
    if (typeof caches === 'undefined') return 0;
    let purged = 0;
    try {
        const cache = await caches.open('transformers-cache');
        const keys = await cache.keys();
        for (const req of keys) {
            const url = req.url || '';
            const isLocalModelsPath = url.includes('/models/') && !url.startsWith('https://huggingface.co/');
            const matchesRemoteOnLocal =
                isLocalModelsPath && remoteRepoSubstrings.some((sub) => sub && url.includes(sub));

            if (matchesRemoteOnLocal) {
                await cache.delete(req);
                purged += 1;
                continue;
            }

            const res = await cache.match(req);
            const ct = (res?.headers?.get('content-type') || '').toLowerCase();
            if (ct.includes('text/html') || (res && !res.ok)) {
                await cache.delete(req);
                purged += 1;
            }
        }
    } catch {
        // Cache API unavailable
    }
    return purged;
}
