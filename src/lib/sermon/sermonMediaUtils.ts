/**
 * sermonMediaUtils.ts
 * Multi-platform media adapter parser, podcast RSS / Apple Podcasts resolver,
 * timestamp formatter, live player command bus, and note scripture collector.
 */

import { parseScriptureReference, scanScriptureReferences } from '@/lib/scriptureParser';
import { fetchFeedTextSmart } from '@/lib/window/miniWindowService';

export type SermonMediaType =
    | 'youtube'
    | 'vimeo'
    | 'hls'
    | 'direct-media'
    | 'sermonaudio'
    | 'spotify'
    | 'soundcloud'
    | 'twitch'
    | 'rumble'
    | 'external-stopwatch'
    | 'local-file';

export interface SermonMediaSource {
    type: SermonMediaType;
    url?: string;
    embedUrl?: string;
    videoId?: string;
    isLiveHint?: boolean;
    isAudioOnly?: boolean;
    localPath?: string;
    fileName?: string;
    title?: string;
    speaker?: string;
    lastPositionSeconds?: number;
    playbackRate?: number;
    addedAt?: number;
}

export interface PodcastEpisodeItem {
    title: string;
    audioUrl: string;
    pubDate?: string;
    duration?: string;
}

export interface CollectedPassageItem {
    key: string;
    label: string;
    book: string;
    chapter: number;
    verse: number | null;
    verseEnd: number | null;
    isParked: boolean;
    inNote: boolean;
}

export const SUPPORTED_LOCAL_VIDEO_EXTS = ['mp4', 'm4v', 'webm', 'mov', 'mkv'];
export const SUPPORTED_LOCAL_AUDIO_EXTS = ['mp3', 'm4a', 'aac', 'wav', 'ogg', 'opus', 'flac'];
export const SUPPORTED_LOCAL_MEDIA_EXTS = [...SUPPORTED_LOCAL_VIDEO_EXTS, ...SUPPORTED_LOCAL_AUDIO_EXTS];

export function isAudioFileExtension(nameOrPath: string): boolean {
    return /\.(mp3|m4a|aac|wav|ogg|opus|flac)(\?.*)?$/i.test(nameOrPath || '');
}

export function isVideoFileExtension(nameOrPath: string): boolean {
    return /\.(mp4|m4v|webm|mov|mkv)(\?.*)?$/i.test(nameOrPath || '');
}

export function formatSermonTimestamp(totalSeconds: number): string {
    const safe = Math.max(0, Math.floor(Number.isFinite(totalSeconds) ? totalSeconds : 0));
    const hrs = Math.floor(safe / 3600);
    const mins = Math.floor((safe % 3600) / 60);
    const secs = safe % 60;
    const pad = (n: number) => String(n).padStart(2, '0');
    return hrs > 0 ? `${hrs}:${pad(mins)}:${pad(secs)}` : `${mins}:${pad(secs)}`;
}

function parseYouTubeTimeParam(raw: string | null): number {
    if (!raw) return 0;
    const trimmed = raw.trim().toLowerCase();
    if (/^\d+$/.test(trimmed)) return parseInt(trimmed, 10);
    let total = 0;
    const h = trimmed.match(/(\d+)h/);
    const m = trimmed.match(/(\d+)m/);
    const s = trimmed.match(/(\d+)s/);
    if (h) total += parseInt(h[1], 10) * 3600;
    if (m) total += parseInt(m[1], 10) * 60;
    if (s) total += parseInt(s[1], 10);
    return total;
}

export function parseYouTubeUrl(
    input: string
): { videoId: string; startSeconds: number; canonicalUrl: string; isLiveHint: boolean } | null {
    const raw = input.trim();
    if (!raw) return null;

    if (/^[a-zA-Z0-9_-]{11}$/.test(raw)) {
        return {
            videoId: raw,
            startSeconds: 0,
            canonicalUrl: `https://www.youtube.com/watch?v=${raw}`,
            isLiveHint: false,
        };
    }

    let url: URL;
    try {
        url = new URL(raw.startsWith('http://') || raw.startsWith('https://') ? raw : `https://${raw}`);
    } catch {
        return null;
    }

    const host = url.hostname.replace(/^www\./, '').toLowerCase();
    let videoId: string | null = null;
    let isLiveHint = false;

    if (host === 'youtu.be') {
        videoId = url.pathname.split('/').filter(Boolean)[0] || null;
    } else if (
        host === 'youtube.com' ||
        host === 'm.youtube.com' ||
        host === 'music.youtube.com' ||
        host === 'youtube-nocookie.com'
    ) {
        if (url.pathname === '/watch' || url.pathname === '/watch/') {
            videoId = url.searchParams.get('v');
        } else {
            const parts = url.pathname.split('/').filter(Boolean);
            if (parts.length >= 2 && ['embed', 'live', 'shorts', 'v'].includes(parts[0])) {
                videoId = parts[1];
                if (parts[0] === 'live') isLiveHint = true;
            }
        }
    }

    if (!videoId || !/^[a-zA-Z0-9_-]{11}$/.test(videoId)) return null;

    const startSeconds =
        parseYouTubeTimeParam(url.searchParams.get('t')) ||
        parseYouTubeTimeParam(url.searchParams.get('start'));

    return {
        videoId,
        startSeconds,
        canonicalUrl: `https://www.youtube.com/watch?v=${videoId}`,
        isLiveHint,
    };
}

export interface ParsedMediaUrlOutcome {
    kind: 'source' | 'podcast-rss' | 'apple-podcast';
    source?: SermonMediaSource;
    feedUrl?: string;
    appleShowId?: string;
    originalUrl?: string;
}

/**
 * Universal Sermon & Podcast URL auto-detector:
 * Supports YouTube (VOD + Live), Vimeo, HLS (.m3u8), direct MP3/M4A/MP4/WebM streams,
 * SermonAudio, Apple Podcasts (auto-resolved to open RSS), Podcast RSS feeds,
 * Spotify (embed + companion stopwatch), Twitch / Facebook Live / generic church portals.
 */
export function parseAnySermonMediaUrl(input: string): ParsedMediaUrlOutcome | null {
    const raw = input.trim();
    if (!raw) return null;

    // 1. YouTube VOD / Live
    const yt = parseYouTubeUrl(raw);
    if (yt) {
        return {
            kind: 'source',
            source: {
                type: 'youtube',
                url: yt.canonicalUrl,
                videoId: yt.videoId,
                isLiveHint: yt.isLiveHint,
                lastPositionSeconds: yt.startSeconds,
                playbackRate: 1,
                addedAt: Date.now(),
            },
        };
    }

    let url: URL;
    try {
        url = new URL(raw.startsWith('http://') || raw.startsWith('https://') ? raw : `https://${raw}`);
    } catch {
        return null;
    }

    const host = url.hostname.replace(/^www\./, '').toLowerCase();
    const pathLower = url.pathname.toLowerCase();

    // 2. Vimeo (public videos, channels, events, manage links, and unlisted privacy hashes)
    if (host === 'vimeo.com' || host === 'player.vimeo.com') {
        const match = url.pathname.match(
            /\/(?:video\/|event\/|manage\/videos\/|channels\/[^/]+\/)?(\d{5,12})(?:\/([a-f0-9]{6,16}))?/i
        );
        if (match) {
            const vimeoId = match[1];
            const privacyHash = match[2] || url.searchParams.get('h') || '';
            const embedUrl = privacyHash
                ? `https://player.vimeo.com/video/${vimeoId}?h=${encodeURIComponent(privacyHash)}`
                : `https://player.vimeo.com/video/${vimeoId}`;
            return {
                kind: 'source',
                source: {
                    type: 'vimeo',
                    url: privacyHash ? `https://vimeo.com/${vimeoId}/${privacyHash}` : `https://vimeo.com/${vimeoId}`,
                    embedUrl,
                    videoId: vimeoId,
                    lastPositionSeconds: 0,
                    playbackRate: 1,
                    addedAt: Date.now(),
                },
            };
        }
    }

    // 3. Direct HLS (.m3u8) church livestream (BoxCast, Resi, Subsplash, CloudFront, etc.)
    if (pathLower.endsWith('.m3u8') || url.search.toLowerCase().includes('.m3u8')) {
        return {
            kind: 'source',
            source: {
                type: 'hls',
                url: url.toString(),
                title: 'HLS Live / Video Stream',
                isLiveHint: true,
                lastPositionSeconds: 0,
                playbackRate: 1,
                addedAt: Date.now(),
            },
        };
    }

    // 4. Direct Audio / Video stream URL (podcast MP3/M4A enclosure or direct MP4/WebM)
    if (isAudioFileExtension(url.pathname) || isVideoFileExtension(url.pathname)) {
        const rawSegment = url.pathname.split('/').pop() || 'Online Sermon Media';
        let fileName = rawSegment;
        try {
            fileName = decodeURIComponent(rawSegment);
        } catch {}
        return {
            kind: 'source',
            source: {
                type: 'direct-media',
                url: url.toString(),
                title: fileName,
                isAudioOnly: isAudioFileExtension(url.pathname),
                lastPositionSeconds: 0,
                playbackRate: 1,
                addedAt: Date.now(),
            },
        };
    }

    // 5. SermonAudio (standard sermon pages, SID query links, and audio/video embed links)
    if (host.endsWith('sermonaudio.com')) {
        const embedMatch = url.pathname.match(/\/player\/([av])\/(\d{6,18})/i);
        const sid =
            embedMatch?.[2] ||
            url.searchParams.get('SID') ||
            url.searchParams.get('sid') ||
            url.pathname.match(/\/sermons?\/(\d{6,18})/)?.[1];
        if (sid) {
            const isVideoEmbed = embedMatch?.[1]?.toLowerCase() === 'v';
            return {
                kind: 'source',
                source: {
                    type: 'sermonaudio',
                    url: url.toString(),
                    videoId: sid,
                    embedUrl: `https://embed.sermonaudio.com/player/${isVideoEmbed ? 'v' : 'a'}/${sid}/`,
                    title: `SermonAudio #${sid}`,
                    isAudioOnly: !isVideoEmbed,
                    lastPositionSeconds: 0,
                    playbackRate: 1,
                    addedAt: Date.now(),
                },
            };
        }
    }

    // 6. Apple Podcasts -> Resolve to Open RSS Feed via free iTunes Lookup API!
    if (host === 'podcasts.apple.com') {
        const showMatch = url.pathname.match(/id(\d{5,15})/);
        if (showMatch) {
            return {
                kind: 'apple-podcast',
                appleShowId: showMatch[1],
                originalUrl: url.toString(),
            };
        }
    }

    // 7. Spotify Episode / Show / Track (including localized /intl-xx/ links)
    if (host === 'open.spotify.com') {
        const epMatch = url.pathname.match(/\/(episode|show|track)\/([a-zA-Z0-9]+)/);
        if (epMatch) {
            return {
                kind: 'source',
                source: {
                    type: 'spotify',
                    url: url.toString(),
                    embedUrl: `https://open.spotify.com/embed/${epMatch[1]}/${epMatch[2]}?utm_source=generator`,
                    videoId: epMatch[2],
                    title:
                        epMatch[1] === 'episode'
                            ? 'Spotify Episode'
                            : epMatch[1] === 'track'
                                ? 'Spotify Audio'
                                : 'Spotify Podcast',
                    isAudioOnly: true,
                    lastPositionSeconds: 0,
                    playbackRate: 1,
                    addedAt: Date.now(),
                },
            };
        }
    }

    // 8. Podcast RSS XML Feed (checked before SoundCloud so SoundCloud RSS feeds parse as episodes!)
    if (
        pathLower.endsWith('.xml') ||
        pathLower.endsWith('.rss') ||
        pathLower.includes('/feed') ||
        pathLower.includes('/rss') ||
        host.includes('feeds.') ||
        host.includes('anchor.fm') ||
        host.includes('libsyn.com') ||
        host.includes('podbean.com') ||
        host.includes('buzzsprout.com') ||
        host.includes('transistor.fm') ||
        host.includes('simplecast.com') ||
        host.includes('megaphone.fm') ||
        host.includes('captivate.fm') ||
        host.includes('spreaker.com') ||
        host.includes('castos.com') ||
        host.includes('blubrry.com') ||
        host.includes('acast.com') ||
        host.includes('omnycontent.com') ||
        host.includes('fireside.fm') ||
        host.includes('feedburner.com') ||
        host.includes('podomatic.com')
    ) {
        return {
            kind: 'podcast-rss',
            feedUrl: url.toString(),
        };
    }

    // 9. SoundCloud (track / playlist / sermon audio embeds via official widget)
    if ((host === 'soundcloud.com' || host === 'm.soundcloud.com') && url.pathname.split('/').filter(Boolean).length >= 2) {
        const canonicalScUrl = `https://soundcloud.com${url.pathname}`;
        return {
            kind: 'source',
            source: {
                type: 'soundcloud',
                url: canonicalScUrl,
                embedUrl: `https://w.soundcloud.com/player/?url=${encodeURIComponent(canonicalScUrl)}&color=%23d97706&auto_play=false&hide_related=true&show_comments=false&show_user=true&show_reposts=false&show_teaser=false`,
                title: 'SoundCloud Audio',
                isAudioOnly: true,
                lastPositionSeconds: 0,
                playbackRate: 1,
                addedAt: Date.now(),
            },
        };
    }

    // 10. Twitch (live channels & VODs — embeds live on HTTPS/localhost, falls back to Companion Timer on desktop HTTP)
    if (host === 'twitch.tv' || host === 'm.twitch.tv') {
        const parts = url.pathname.split('/').filter(Boolean);
        if (parts.length >= 2 && parts[0].toLowerCase() === 'videos' && /^\d+$/.test(parts[1])) {
            return {
                kind: 'source',
                source: {
                    type: 'twitch',
                    url: `https://www.twitch.tv/videos/${parts[1]}`,
                    videoId: `video:${parts[1]}`,
                    title: `Twitch VOD #${parts[1]}`,
                    isLiveHint: false,
                    lastPositionSeconds: 0,
                    playbackRate: 1,
                    addedAt: Date.now(),
                },
            };
        }
        if (parts.length >= 1 && !['directory', 'downloads', 'jobs', 'turbo', 'settings'].includes(parts[0].toLowerCase())) {
            const channel = parts[0];
            return {
                kind: 'source',
                source: {
                    type: 'twitch',
                    url: `https://www.twitch.tv/${channel}`,
                    videoId: `channel:${channel}`,
                    title: `Twitch · ${channel}`,
                    isLiveHint: true,
                    lastPositionSeconds: 0,
                    playbackRate: 1,
                    addedAt: Date.now(),
                },
            };
        }
    }

    // 11. Rumble direct embed links (https://rumble.com/embed/v.../)
    if (host === 'rumble.com' && pathLower.startsWith('/embed/')) {
        return {
            kind: 'source',
            source: {
                type: 'rumble',
                url: url.toString(),
                embedUrl: url.toString(),
                title: 'Rumble Video',
                isAudioOnly: false,
                lastPositionSeconds: 0,
                playbackRate: 1,
                addedAt: Date.now(),
            },
        };
    }

    // 12. Walled-garden live platforms (Facebook Live, Rumble watch pages, church web portals) ->
    // Clean Companion Stopwatch + 1-click "Open Externally & Float Mini Mode"!
    return {
        kind: 'source',
        source: {
            type: 'external-stopwatch',
            url: url.toString(),
            title: `${host} Stream / Companion`,
            isLiveHint:
                host.includes('twitch.tv') ||
                host.includes('facebook.com') ||
                host === 'fb.watch' ||
                host.includes('rumble.com'),
            lastPositionSeconds: 0,
            playbackRate: 1,
            addedAt: Date.now(),
        },
    };
}

/**
 * Parses a Podcast RSS XML feed string into episode audio enclosures.
 */
export function parsePodcastRssXml(xmlText: string): { podcastTitle: string; episodes: PodcastEpisodeItem[] } {
    const parser = new DOMParser();
    const doc = parser.parseFromString(xmlText, 'text/xml');
    const podcastTitle = doc.querySelector('channel > title')?.textContent?.trim() || 'Podcast Feed';
    const items = Array.from(doc.querySelectorAll('channel > item')).slice(0, 20);
    const episodes: PodcastEpisodeItem[] = [];

    for (const item of items) {
        const title = item.querySelector('title')?.textContent?.trim() || 'Untitled Episode';
        const enclosureUrl = item.querySelector('enclosure')?.getAttribute('url')?.trim();
        if (!enclosureUrl) continue;
        const pubDate = item.querySelector('pubDate')?.textContent?.trim();
        const duration =
            item.getElementsByTagName('itunes:duration')[0]?.textContent?.trim() ||
            item.querySelector('duration')?.textContent?.trim();
        episodes.push({ title, audioUrl: enclosureUrl, pubDate, duration });
    }

    return { podcastTitle, episodes };
}

/**
 * Resolves an Apple Podcasts show ID into its open RSS feed via Apple's free iTunes Lookup API,
 * then fetches and parses the latest episodes for full native HTML5 playback & Alt+T timestamps.
 */
export async function resolveApplePodcastEpisodes(showId: string): Promise<{
    podcastTitle: string;
    feedUrl: string;
    episodes: PodcastEpisodeItem[];
}> {
    const lookupJson = await fetchFeedTextSmart(`https://itunes.apple.com/lookup?id=${encodeURIComponent(showId)}&entity=podcast`);
    const parsed = JSON.parse(lookupJson);
    const feedUrl: string | undefined = parsed?.results?.[0]?.feedUrl;
    if (!feedUrl) {
        throw new Error('Could not find a public RSS feed for this Apple Podcast.');
    }
    const xml = await fetchFeedTextSmart(feedUrl);
    const rss = parsePodcastRssXml(xml);
    return {
        podcastTitle: rss.podcastTitle || parsed?.results?.[0]?.collectionName || 'Podcast',
        feedUrl,
        episodes: rss.episodes,
    };
}

export async function resolvePodcastRssEpisodes(feedUrl: string): Promise<{
    podcastTitle: string;
    feedUrl: string;
    episodes: PodcastEpisodeItem[];
}> {
    const xml = await fetchFeedTextSmart(feedUrl);
    const rss = parsePodcastRssXml(xml);
    if (rss.episodes.length === 0) {
        throw new Error('No playable audio episodes found in this RSS feed.');
    }
    return { podcastTitle: rss.podcastTitle, feedUrl, episodes: rss.episodes };
}

export function formatCanonicalRef(book: string, chapter: number, verse?: number | null, verseEnd?: number | null): string {
    const displayBook = book === 'Psalms' ? 'Psalm' : book;
    if (!verse) return `${displayBook} ${chapter}`;
    if (verseEnd && verseEnd > verse) return `${displayBook} ${chapter}:${verse}-${verseEnd}`;
    return `${displayBook} ${chapter}:${verse}`;
}

export function extractUniqueNotePassages(
    html: string | null | undefined,
    parkedVerses: string[] = []
): CollectedPassageItem[] {
    const map = new Map<string, CollectedPassageItem>();

    const plainText = (html || '')
        .replace(/<br\s*\/?>/gi, '\n')
        .replace(/<\/(p|div|li|h[1-6]|blockquote)>/gi, '\n')
        .replace(/<[^>]+>/g, ' ')
        .replace(/&nbsp;/g, ' ')
        .replace(/&amp;/g, '&');

    if (plainText.trim()) {
        const matches = scanScriptureReferences(plainText);
        for (const m of matches) {
            const { book, chapter, verse, verseEnd } = m.ref;
            const key = `${book}|${chapter}|${verse ?? ''}|${verseEnd ?? ''}`;
            if (!map.has(key)) {
                map.set(key, {
                    key,
                    label: formatCanonicalRef(book, chapter, verse, verseEnd),
                    book,
                    chapter,
                    verse,
                    verseEnd,
                    isParked: false,
                    inNote: true,
                });
            }
        }
    }

    for (const rawRef of parkedVerses || []) {
        const parsed = parseScriptureReference(rawRef);
        if (!parsed) continue;
        const { book, chapter, verse, verseEnd } = parsed;
        const key = `${book}|${chapter}|${verse ?? ''}|${verseEnd ?? ''}`;
        const existing = map.get(key);
        if (existing) {
            existing.isParked = true;
        } else {
            map.set(key, {
                key,
                label: formatCanonicalRef(book, chapter, verse, verseEnd),
                book,
                chapter,
                verse,
                verseEnd,
                isParked: true,
                inNote: false,
            });
        }
    }

    return Array.from(map.values());
}

export interface SermonMediaController {
    getCurrentTime: () => number;
    seekTo: (seconds: number) => void;
    seekRelative: (deltaSeconds: number) => void;
    togglePlay: () => void;
    pause: () => void;
    isPlaying: () => boolean;
}

let activeController: SermonMediaController | null = null;

export const sermonMediaBus = {
    register(ctrl: SermonMediaController | null) {
        activeController = ctrl;
    },
    getController(): SermonMediaController | null {
        return activeController;
    },
    getCurrentTime(): number {
        return activeController ? activeController.getCurrentTime() : 0;
    },
    seekTo(seconds: number): boolean {
        if (!activeController) return false;
        activeController.seekTo(seconds);
        return true;
    },
    seekRelative(delta: number): boolean {
        if (!activeController) return false;
        activeController.seekRelative(delta);
        return true;
    },
    togglePlay(): boolean {
        if (!activeController) return false;
        activeController.togglePlay();
        return true;
    },
    pause(): void {
        activeController?.pause();
    },
    notifyPlaybackStarted(source: 'sermon-media' | 'audio-bible') {
        if (typeof window === 'undefined') return;
        window.dispatchEvent(new CustomEvent('parchments:media-playback-started', { detail: { source } }));
    },
};
