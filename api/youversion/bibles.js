import { applyYouVersionCors } from './_cors.js';

const YVP_BASE = 'https://api.youversion.com/v1';

export default async function handler(req, res) {
    const { handled } = applyYouVersionCors(req, res);
    if (handled) return;

    if (req.method !== 'GET') {
        return res.status(405).json({ error: 'Method not allowed' });
    }

    const apiKey = process.env.YOUVERSION_API_KEY;
    if (!apiKey) {
        return res.status(503).json({ error: 'YouVersion API key is not configured on the server.' });
    }

    try {
        const headers = {
            'X-YVP-App-Key': apiKey,
            'Accept': 'application/json',
        };

        const rawId = Array.isArray(req.query?.id) ? req.query.id[0] : req.query?.id;
        if (rawId) {
            if (!/^\d{1,6}$/.test(String(rawId))) {
                return res.status(400).json({ error: 'Invalid bible id' });
            }
            const upstream = await fetch(`${YVP_BASE}/bibles/${rawId}`, { headers });
            const body = await upstream.json().catch(() => ({}));
            if (!upstream.ok) {
                return res.status(upstream.status).json({ error: body?.message || 'Upstream YouVersion error' });
            }
            res.setHeader('Cache-Control', 'public, s-maxage=3600, stale-while-revalidate=86400');
            return res.status(200).json(body);
        }

        const rawLang = Array.isArray(req.query?.lang) ? req.query.lang[0] : (req.query?.lang || 'en');
        const lang = /^[a-zA-Z0-9*-]{1,12}$/.test(String(rawLang)) ? String(rawLang) : 'en';
        const rawPageSize = Array.isArray(req.query?.page_size) ? req.query.page_size[0] : (req.query?.page_size || '99');
        const pageSize = Math.min(99, Math.max(1, parseInt(String(rawPageSize), 10) || 99));
        const rawToken = Array.isArray(req.query?.page_token) ? req.query.page_token[0] : req.query?.page_token;

        const params = new URLSearchParams();
        params.append('language_ranges[]', lang);
        params.append('page_size', String(pageSize));
        if (rawToken && typeof rawToken === 'string' && rawToken.length <= 512) {
            params.append('page_token', rawToken);
        }

        const upstream = await fetch(`${YVP_BASE}/bibles?${params.toString()}`, { headers });
        const body = await upstream.json().catch(() => ({}));

        if (!upstream.ok) {
            return res.status(upstream.status).json({ error: body?.message || 'Failed to fetch YouVersion catalog' });
        }

        res.setHeader('Cache-Control', 'public, s-maxage=3600, stale-while-revalidate=86400');
        return res.status(200).json(body);
    } catch (err) {
        console.error('[api/youversion/bibles] Proxy error:', err);
        return res.status(502).json({ error: 'Unable to reach YouVersion Platform API.' });
    }
}
