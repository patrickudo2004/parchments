const ALLOWED_ORIGIN_PATTERNS = [
    /^https:\/\/parchments-rust\.vercel\.app$/i,
    /^https:\/\/parchments-[a-z0-9-]+\.vercel\.app$/i,
    /^https?:\/\/localhost(?::\d+)?$/i,
    /^https?:\/\/127\.0\.0\.1(?::\d+)?$/i,
    /^tauri:\/\/localhost$/i,
    /^https?:\/\/tauri\.localhost$/i,
    /^capacitor:\/\/localhost$/i,
];

export function applyYouVersionCors(req, res) {
    const origin = req.headers?.origin || '';
    const isAllowed = !origin || ALLOWED_ORIGIN_PATTERNS.some((re) => re.test(origin));

    if (origin && isAllowed) {
        res.setHeader('Access-Control-Allow-Origin', origin);
        res.setHeader('Vary', 'Origin');
    } else if (!origin) {
        res.setHeader('Access-Control-Allow-Origin', '*');
    }

    res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Accept');
    res.setHeader('Access-Control-Max-Age', '86400');

    if (req.method === 'OPTIONS') {
        res.status(204).end();
        return { handled: true, allowed: true };
    }

    if (origin && !isAllowed) {
        res.status(403).json({ error: 'Origin not allowed' });
        return { handled: true, allowed: false };
    }

    return { handled: false, allowed: true };
}
