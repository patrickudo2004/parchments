import { applyYouVersionCors } from './_cors.js';

const YVP_BASE = 'https://api.youversion.com/v1';

// Lightweight in-memory metadata cache per warm serverless instance (only title/copyright, never verse text)
const metaCache = new Map();

async function getBibleMeta(bibleId, headers) {
    const cached = metaCache.get(bibleId);
    if (cached && Date.now() - cached.fetchedAt < 6 * 60 * 60 * 1000) {
        return cached.data;
    }
    try {
        const res = await fetch(`${YVP_BASE}/bibles/${bibleId}`, { headers });
        if (!res.ok) return null;
        const raw = await res.json();
        const data = {
            abbreviation: raw?.localized_abbreviation || raw?.abbreviation || String(bibleId),
            title: raw?.localized_title || raw?.title || '',
            copyright: raw?.copyright || '',
            publisherName: raw?.publisher_name || '',
            publisherUrl: raw?.publisher_url || '',
        };
        metaCache.set(bibleId, { data, fetchedAt: Date.now() });
        return data;
    } catch {
        return null;
    }
}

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

    const rawBibleId = Array.isArray(req.query?.bibleId) ? req.query.bibleId[0] : req.query?.bibleId;
    const rawPassage = Array.isArray(req.query?.passage) ? req.query.passage[0] : req.query?.passage;
    const rawFormat = Array.isArray(req.query?.format) ? req.query.format[0] : (req.query?.format || 'html');

    if (!rawBibleId || !/^\d{1,6}$/.test(String(rawBibleId))) {
        return res.status(400).json({ error: 'Invalid or missing bibleId' });
    }

    // Strict USFM passage validation: e.g. JHN.3, JHN.3.16, 1CO.13, SNG.8.6-7
    const passage = String(rawPassage || '').trim().toUpperCase();
    if (!/^[A-Z0-9]{3}\.\d{1,3}(?:\.\d{1,3}(?:-\d{1,3})?)?$/.test(passage)) {
        return res.status(400).json({ error: 'Invalid USFM passage reference' });
    }

    const format = rawFormat === 'text' ? 'text' : 'html';
    const headers = {
        'X-YVP-App-Key': apiKey,
        'Accept': 'application/json',
    };

    try {
        const passageUrl = `${YVP_BASE}/bibles/${rawBibleId}/passages/${encodeURIComponent(passage)}?format=${format}&include_headings=true`;
        const [passageRes, meta] = await Promise.all([
            fetch(passageUrl, { headers }),
            getBibleMeta(String(rawBibleId), headers),
        ]);

        const body = await passageRes.json().catch(() => ({}));
        if (!passageRes.ok) {
            return res.status(passageRes.status).json({
                error: body?.message || 'Unable to fetch passage from YouVersion',
                status: passageRes.status,
            });
        }

        // Never persistently cache licensed scripture text on edge CDN
        res.setHeader('Cache-Control', 'private, no-store, max-age=0');
        return res.status(200).json({
            id: body?.id || passage,
            reference: body?.reference || passage,
            content: body?.content || '',
            bibleId: Number(rawBibleId),
            abbreviation: meta?.abbreviation || '',
            title: meta?.title || '',
            copyright: meta?.copyright || '',
            publisherName: meta?.publisherName || '',
            publisherUrl: meta?.publisherUrl || '',
        });
    } catch (err) {
        console.error('[api/youversion/passages] Proxy error:', err);
        return res.status(502).json({ error: 'Unable to reach YouVersion Platform API.' });
    }
}
