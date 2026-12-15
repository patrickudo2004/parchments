import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
    Play,
    Pause,
    RotateCcw,
    RotateCw,
    Clock,
    Youtube,
    FolderOpen,
    X,
    ChevronDown,
    ChevronUp,
    ExternalLink,
    Volume2,
    WifiOff,
    Trash2,
    Radio,
    Podcast,
    Timer,
    AlertCircle,
    Loader2,
    PanelLeft,
    PanelTop,
    FilePlus2,
} from 'lucide-react';
import { convertFileSrc } from '@tauri-apps/api/core';
import { useNoteStore } from '@/stores/noteStore';
import { useUIStore } from '@/stores/uiStore';
import {
    formatSermonTimestamp,
    isAudioFileExtension,
    parseAnySermonMediaUrl,
    resolveApplePodcastEpisodes,
    resolvePodcastRssEpisodes,
    resolveYouTubePlaylistItems,
    sermonMediaBus,
    SUPPORTED_LOCAL_MEDIA_EXTS,
    type PodcastEpisodeItem,
    type SermonMediaSource,
    type SermonPlaylistItem,
} from '@/lib/sermon/sermonMediaUtils';
import { SermonStudioTabs } from '@/components/sermon/SermonStudioTabs';
import {
    allowLocalMediaFile,
    isTauriDesktop,
    openExternalUrlSafe,
    openLocalFileInOsPlayer,
} from '@/lib/window/miniWindowService';

declare global {
    interface Window {
        YT?: any;
        onYouTubeIframeAPIReady?: () => void;
    }
}

let ytApiLoadPromise: Promise<any> | null = null;

function loadYouTubeIframeApi(): Promise<any> {
    if (typeof window === 'undefined') return Promise.reject(new Error('No window'));
    if (window.YT && window.YT.Player) return Promise.resolve(window.YT);
    if (ytApiLoadPromise) return ytApiLoadPromise;

    ytApiLoadPromise = new Promise((resolve, reject) => {
        if (!navigator.onLine) {
            ytApiLoadPromise = null;
            reject(new Error('OFFLINE'));
            return;
        }
        const existingCallback = window.onYouTubeIframeAPIReady;
        const timeout = window.setTimeout(() => {
            ytApiLoadPromise = null;
            reject(new Error('YouTube Player API timed out'));
        }, 12000);

        window.onYouTubeIframeAPIReady = () => {
            window.clearTimeout(timeout);
            existingCallback?.();
            resolve(window.YT);
        };

        const script = document.createElement('script');
        script.src = 'https://www.youtube.com/iframe_api';
        script.async = true;
        script.onerror = () => {
            window.clearTimeout(timeout);
            ytApiLoadPromise = null;
            reject(new Error('Failed to load YouTube Player API'));
        };
        document.head.appendChild(script);
    });

    return ytApiLoadPromise;
}

interface SermonMediaDockProps {
    compact?: boolean;
    placement?: 'top' | 'left';
    isSidebarResizing?: boolean;
}

const PLAYBACK_RATES = [1, 1.25, 1.5, 1.75, 2];
const MEDIA_DOCK_HEIGHT_MIN = 120;
const MEDIA_DOCK_HEIGHT_MAX = 560;

function getDockHeightStorageKey(compact: boolean, placement: 'top' | 'left'): string {
    if (compact) return 'parchments-media-dock-height-mini';
    return placement === 'left' ? 'parchments-media-dock-height-left' : 'parchments-media-dock-height-desktop';
}

function clampDockVideoHeight(height: number): number {
    const winH = typeof window !== 'undefined' && window.innerHeight > 0 ? window.innerHeight : 800;
    const viewportCap = Math.max(200, Math.min(MEDIA_DOCK_HEIGHT_MAX, Math.floor(winH * 0.62)));
    return Math.max(MEDIA_DOCK_HEIGHT_MIN, Math.min(viewportCap, Math.round(height)));
}

function readPersistedDockHeight(compact: boolean, placement: 'top' | 'left'): number {
    const fallback = compact ? 225 : placement === 'left' ? 205 : 280;
    if (typeof window === 'undefined') return fallback;
    try {
        const raw = Number(localStorage.getItem(getDockHeightStorageKey(compact, placement)));
        if (Number.isFinite(raw) && raw >= MEDIA_DOCK_HEIGHT_MIN) {
            return clampDockVideoHeight(raw);
        }
    } catch {}
    return clampDockVideoHeight(fallback);
}

function buildTwitchEmbedUrl(videoId?: string): string | null {
    if (!videoId || typeof window === 'undefined') return null;
    const proto = window.location.protocol;
    const host = window.location.hostname;
    // Twitch's embed parent policy allows any HTTPS origin or HTTP localhost (rejects raw IP / tauri:// HTTP)
    const canEmbed = proto === 'https:' || (proto === 'http:' && host === 'localhost');
    if (!canEmbed || !host) return null;

    if (videoId.startsWith('video:')) {
        const id = videoId.slice('video:'.length);
        return `https://player.twitch.tv/?video=${encodeURIComponent(id)}&parent=${encodeURIComponent(host)}&autoplay=false`;
    }
    if (videoId.startsWith('channel:')) {
        const channel = videoId.slice('channel:'.length);
        return `https://player.twitch.tv/?channel=${encodeURIComponent(channel)}&parent=${encodeURIComponent(host)}&autoplay=false`;
    }
    return null;
}

export const SermonMediaDock: React.FC<SermonMediaDockProps> = ({
    compact = false,
    placement = 'top',
    isSidebarResizing = false,
}) => {
    const { currentNote, updateCurrentNoteMetadata, createNote } = useNoteStore();
    const {
        isSermonMediaDockOpen,
        setSermonMediaDockOpen,
        setSermonMediaPlacement,
        setSermonMediaPlaybackTelemetry,
        pendingMediaSeekSeconds,
        requestMediaSeek,
        activeEditor,
        showToast,
        isMiniMode,
        isMobile,
        enterMiniMode,
    } = useUIStore();

    const isLeftPanel = placement === 'left' && !compact && !isMiniMode && !isMobile;
    const sermonMedia: SermonMediaSource | null = currentNote?.metadata?.sermonMedia || null;

    const [urlInput, setUrlInput] = useState('');
    const [urlError, setUrlError] = useState<string | null>(null);
    const [isResolvingFeed, setIsResolvingFeed] = useState(false);
    const [podcastPicker, setPodcastPicker] = useState<{
        title: string;
        episodes: PodcastEpisodeItem[];
    } | null>(null);

    const [isCollapsed, setIsCollapsed] = useState(false);
    const [isPlaying, setIsPlaying] = useState(false);
    const [currentTime, setCurrentTime] = useState<number>(sermonMedia?.lastPositionSeconds || 0);
    const [duration, setDuration] = useState<number>(0);
    const [playbackRate, setPlaybackRate] = useState<number>(sermonMedia?.playbackRate || 1);
    const [mediaError, setMediaError] = useState<string | null>(null);
    const [localObjectUrl, setLocalObjectUrl] = useState<string | null>(null);
    const [localFileBlob, setLocalFileBlob] = useState<Blob | null>(null);
    const [localIsAudioOnly, setLocalIsAudioOnly] = useState(false);
    const [videoHeight, setVideoHeight] = useState<number>(() => readPersistedDockHeight(compact, placement));
    const [isResizingVideo, setIsResizingVideo] = useState(false);

    const dockContainerRef = useRef<HTMLDivElement | null>(null);
    const resizeCleanupRef = useRef<(() => void) | null>(null);
    const ytMountRef = useRef<HTMLDivElement | null>(null);
    const ytPlayerRef = useRef<any>(null);
    const vimeoMountRef = useRef<HTMLDivElement | null>(null);
    const vimeoPlayerRef = useRef<any>(null);
    const hlsInstanceRef = useRef<any>(null);
    const htmlMediaRef = useRef<HTMLVideoElement | HTMLAudioElement | null>(null);
    const fileInputRef = useRef<HTMLInputElement | null>(null);
    const blobUrlToRevokeRef = useRef<string | null>(null);
    const activeLocalMediaOwnerRef = useRef<{ noteId: string; fileName: string; localPath?: string } | null>(null);

    const lastSavedPosRef = useRef<number>(0);
    const currentTimeRef = useRef<number>(0);
    const isPlayingRef = useRef<boolean>(false);

    currentTimeRef.current = currentTime;
    isPlayingRef.current = isPlaying;

    const revokePreviousBlob = useCallback(() => {
        if (blobUrlToRevokeRef.current) {
            try {
                URL.revokeObjectURL(blobUrlToRevokeRef.current);
            } catch {}
            blobUrlToRevokeRef.current = null;
        }
    }, []);

    useEffect(() => () => revokePreviousBlob(), [revokePreviousBlob]);

    // Broadcast live playing state + clock to uiStore so Left ActivityBar shows live playing indicator!
    useEffect(() => {
        setSermonMediaPlaybackTelemetry(isPlaying && Boolean(sermonMedia), currentTime);
    }, [isPlaying, currentTime, sermonMedia, setSermonMediaPlaybackTelemetry]);

    useEffect(() => {
        return () => {
            setSermonMediaPlaybackTelemetry(false, 0);
        };
    }, [setSermonMediaPlaybackTelemetry]);

    // Sync persisted height when switching between Desktop Top, Left Panel & Mini Mode and keep clamped on window resize
    useEffect(() => {
        setVideoHeight(readPersistedDockHeight(compact, placement));
        const onWindowResize = () => {
            setVideoHeight((cur) => clampDockVideoHeight(cur));
        };
        window.addEventListener('resize', onWindowResize);
        return () => {
            window.removeEventListener('resize', onWindowResize);
            resizeCleanupRef.current?.();
            resizeCleanupRef.current = null;
        };
    }, [compact, placement]);

    const persistDockHeight = useCallback(
        (h: number) => {
            const clamped = clampDockVideoHeight(h);
            setVideoHeight(clamped);
            try {
                localStorage.setItem(getDockHeightStorageKey(compact, placement), String(clamped));
            } catch {}
        },
        [compact, placement]
    );

    const handleSnap16By9 = useCallback(() => {
        const width = dockContainerRef.current?.clientWidth || (compact ? 420 : placement === 'left' ? 360 : 640);
        const natural16x9 = Math.round((width * 9) / 16);
        persistDockHeight(natural16x9);
    }, [compact, placement, persistDockHeight]);

    const handleVideoResizePointerDown = useCallback(
        (e: React.PointerEvent<HTMLDivElement>) => {
            e.preventDefault();
            resizeCleanupRef.current?.();

            const startY = e.clientY;
            const startH = videoHeight;
            let latestH = startH;
            setIsResizingVideo(true);

            const onMove = (ev: PointerEvent) => {
                latestH = clampDockVideoHeight(startH + (ev.clientY - startY));
                setVideoHeight(latestH);
            };
            const finish = () => {
                setIsResizingVideo(false);
                persistDockHeight(latestH);
                window.removeEventListener('pointermove', onMove);
                window.removeEventListener('pointerup', finish);
                window.removeEventListener('pointercancel', finish);
                if (resizeCleanupRef.current === finish) resizeCleanupRef.current = null;
            };
            resizeCleanupRef.current = finish;
            window.addEventListener('pointermove', onMove);
            window.addEventListener('pointerup', finish);
            window.addEventListener('pointercancel', finish);
        },
        [videoHeight, persistDockHeight]
    );

    const persistPosition = useCallback(
        (seconds: number, expectedNoteId?: string) => {
            const activeId = useNoteStore.getState().currentNote?.id;
            if (!sermonMedia || !activeId) return;
            // Prevent writing Note A's video timestamp into Note B when switching notes!
            if (expectedNoteId && activeId !== expectedNoteId) return;
            const rounded = Math.max(0, Math.floor(seconds));
            if (Math.abs(rounded - lastSavedPosRef.current) < 3) return;
            lastSavedPosRef.current = rounded;
            updateCurrentNoteMetadata({
                sermonMedia: {
                    ...sermonMedia,
                    lastPositionSeconds: rounded,
                },
            });
        },
        [sermonMedia, updateCurrentNoteMetadata]
    );

    // Cleanly reset transient state & stale blob URLs whenever switching notes or media sources
    useEffect(() => {
        setMediaError(null);
        setDuration(0);
        setCurrentTime(sermonMedia?.lastPositionSeconds || 0);
        setPlaybackRate(sermonMedia?.playbackRate || 1);
        setIsPlaying(false);
        setPodcastPicker(null);
        lastSavedPosRef.current = sermonMedia?.lastPositionSeconds || 0;

        const owner = activeLocalMediaOwnerRef.current;
        const isSameLocalMedia =
            sermonMedia?.type === 'local-file' &&
            owner &&
            owner.noteId === (currentNote?.id || '') &&
            owner.fileName === (sermonMedia.fileName || '') &&
            (owner.localPath || '') === (sermonMedia.localPath || '');

        if (!isSameLocalMedia) {
            revokePreviousBlob();
            activeLocalMediaOwnerRef.current = null;
            setLocalObjectUrl(null);
            setLocalIsAudioOnly(Boolean(sermonMedia?.isAudioOnly));
        }
    }, [currentNote?.id, sermonMedia?.type, sermonMedia?.videoId, sermonMedia?.url, sermonMedia?.localPath, sermonMedia?.fileName, revokePreviousBlob]);

    // Resolve Tauri desktop local file path via allow_media_file + convertFileSrc (works on C:, D:, USB!)
    useEffect(() => {
        if (sermonMedia?.type !== 'local-file' || !sermonMedia.localPath || !isTauriDesktop()) return;
        let cancelled = false;

        (async () => {
            const ok = await allowLocalMediaFile(sermonMedia.localPath!);
            if (cancelled) return;
            if (!ok) {
                setMediaError('This local sermon file could not be found on disk. Re-select it or open externally.');
                setLocalObjectUrl(null);
                return;
            }
            try {
                const assetUrl = convertFileSrc(sermonMedia.localPath!);
                activeLocalMediaOwnerRef.current = {
                    noteId: currentNote?.id || '',
                    fileName: sermonMedia.fileName || '',
                    localPath: sermonMedia.localPath,
                };
                setLocalObjectUrl(assetUrl);
                setLocalIsAudioOnly(isAudioFileExtension(sermonMedia.fileName || sermonMedia.localPath!));
                setMediaError(null);
            } catch (err) {
                console.warn('[SermonMedia] Failed to convert Tauri file src:', err);
                setMediaError('Unable to stream this local file inside WebView.');
            }
        })();

        return () => {
            cancelled = true;
        };
    }, [sermonMedia?.type, sermonMedia?.localPath, sermonMedia?.fileName]);

    const hasMediaError = Boolean(mediaError);

    // Mount / destroy YouTube IFrame Player (VOD + Live DVR + Playlists)
    useEffect(() => {
        const hasYouTubeTarget = Boolean(sermonMedia?.videoId || sermonMedia?.playlistId);
        if (!isSermonMediaDockOpen || hasMediaError || sermonMedia?.type !== 'youtube' || !hasYouTubeTarget) {
            if (ytPlayerRef.current) {
                try {
                    ytPlayerRef.current.destroy();
                } catch {}
                ytPlayerRef.current = null;
            }
            return;
        }

        let cancelled = false;
        const ownerNoteId = currentNote?.id;

        if (typeof navigator !== 'undefined' && !navigator.onLine) {
            setMediaError('Offline mode — YouTube needs internet, while local MP4/MP3 files play 100% offline.');
            return;
        }

        loadYouTubeIframeApi()
            .then((YT) => {
                if (cancelled || !ytMountRef.current) return;
                if (ytPlayerRef.current) {
                    try {
                        ytPlayerRef.current.destroy();
                    } catch {}
                    ytPlayerRef.current = null;
                }

                const startSec = Math.max(0, Math.floor(pendingMediaSeekSeconds ?? sermonMedia.lastPositionSeconds ?? 0));

                // Mount YT.Player inside an ephemeral child <div> so YouTube's replaceChild()
                // NEVER detaches React's ytMountRef node when switching videos!
                ytMountRef.current.innerHTML = '';
                const playerHost = document.createElement('div');
                playerHost.style.width = '100%';
                playerHost.style.height = '100%';
                ytMountRef.current.appendChild(playerHost);

                const playerVars: Record<string, any> = {
                    rel: 0,
                    modestbranding: 1,
                    enablejsapi: 1,
                    start: startSec,
                    origin: window.location.origin.startsWith('http') ? window.location.origin : undefined,
                };
                if (sermonMedia.playlistId) {
                    playerVars.listType = 'playlist';
                    playerVars.list = sermonMedia.playlistId;
                    if (typeof sermonMedia.playlistIndex === 'number' && sermonMedia.playlistIndex >= 0) {
                        playerVars.index = sermonMedia.playlistIndex;
                    }
                }

                const playerConfig: Record<string, any> = {
                    host: 'https://www.youtube-nocookie.com',
                    width: '100%',
                    height: '100%',
                    playerVars,
                    events: {
                        onReady: (ev: any) => {
                            if (cancelled) return;
                            try {
                                const iframe: HTMLIFrameElement | null = ev.target.getIframe?.() || null;
                                if (iframe) {
                                    iframe.style.width = '100%';
                                    iframe.style.height = '100%';
                                    iframe.style.display = 'block';
                                    iframe.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
                                }
                                const dur = ev.target.getDuration?.() || 0;
                                if (dur > 0) setDuration(dur);
                                if (sermonMedia.playbackRate && sermonMedia.playbackRate !== 1) {
                                    ev.target.setPlaybackRate?.(sermonMedia.playbackRate);
                                }
                                // Fallback for Web CORS on playlists: harvest native YouTube playlist video IDs without forcing an iframe remount
                                if (sermonMedia.playlistId && (!sermonMedia.playlistItems || sermonMedia.playlistItems.length === 0)) {
                                    const nativeIds = ev.target.getPlaylist?.();
                                    if (Array.isArray(nativeIds) && nativeIds.length > 0) {
                                        const activeNow = useNoteStore.getState().currentNote;
                                        const curMedia = activeNow?.metadata?.sermonMedia as SermonMediaSource | undefined;
                                        if (
                                            activeNow?.id === ownerNoteId &&
                                            curMedia?.playlistId === sermonMedia.playlistId &&
                                            (!curMedia.playlistItems || curMedia.playlistItems.length === 0)
                                        ) {
                                            const items: SermonPlaylistItem[] = nativeIds.slice(0, 50).map((id: string, idx: number) => ({
                                                id,
                                                videoId: id,
                                                title: `Playlist Video ${idx + 1}`,
                                                url: `https://www.youtube.com/watch?v=${id}&list=${sermonMedia.playlistId}`,
                                            }));
                                            updateCurrentNoteMetadata({
                                                sermonMedia: {
                                                    ...curMedia,
                                                    playlistItems: items,
                                                    playlistIndex: ev.target.getPlaylistIndex?.() ?? 0,
                                                },
                                            });
                                        }
                                    }
                                }
                                if (pendingMediaSeekSeconds !== null) {
                                    ev.target.seekTo?.(pendingMediaSeekSeconds, true);
                                    ev.target.playVideo?.();
                                    requestMediaSeek(null);
                                }
                            } catch {}
                        },
                        onStateChange: (ev: any) => {
                            if (cancelled) return;
                            if (ev.data === 1) {
                                setIsPlaying(true);
                                sermonMediaBus.notifyPlaybackStarted('sermon-media');
                                const d = ev.target.getDuration?.() || 0;
                                if (d > 0) setDuration(d);
                            } else if (ev.data === 2 || ev.data === 0) {
                                setIsPlaying(false);
                                const t = ev.target.getCurrentTime?.() || 0;
                                setCurrentTime(t);
                                persistPosition(t, ownerNoteId);
                            }
                        },
                        onError: (ev: any) => {
                            if (cancelled) return;
                            const code = ev.data;
                            if (code === 101 || code === 150 || code === 153) {
                                setMediaError('This channel disabled embedded playback. Open in your browser and float Mini Mode beside it!');
                            } else {
                                setMediaError(`YouTube playback error (${code}). You can open externally with Floating Mini Mode.`);
                            }
                        },
                    },
                };
                if (sermonMedia.videoId) {
                    playerConfig.videoId = sermonMedia.videoId;
                }

                ytPlayerRef.current = new YT.Player(playerHost, playerConfig);
                const createdIframe = ytMountRef.current.querySelector('iframe');
                if (createdIframe) {
                    createdIframe.style.width = '100%';
                    createdIframe.style.height = '100%';
                    createdIframe.style.display = 'block';
                    createdIframe.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
                }
            })
            .catch(() => {
                if (cancelled) return;
                setMediaError('Could not load YouTube embed here. Open in browser and float Parchments Mini Mode beside it.');
            });

        return () => {
            cancelled = true;
            if (ytPlayerRef.current) {
                try {
                    const t = ytPlayerRef.current.getCurrentTime?.();
                    if (typeof t === 'number' && t > 0) persistPosition(t, ownerNoteId);
                    ytPlayerRef.current.destroy();
                } catch {}
                ytPlayerRef.current = null;
            }
            if (ytMountRef.current) {
                ytMountRef.current.innerHTML = '';
            }
        };
    }, [isSermonMediaDockOpen, hasMediaError, sermonMedia?.type, sermonMedia?.videoId, sermonMedia?.playlistId]);

    // Mount / destroy Vimeo Player (lazy-loaded @vimeo/player)
    useEffect(() => {
        if (!isSermonMediaDockOpen || hasMediaError || sermonMedia?.type !== 'vimeo' || !sermonMedia.videoId) {
            if (vimeoPlayerRef.current) {
                try {
                    void vimeoPlayerRef.current.destroy();
                } catch {}
                vimeoPlayerRef.current = null;
            }
            return;
        }
        let cancelled = false;
        const ownerNoteId = currentNote?.id;

        import('@vimeo/player')
            .then(({ default: VimeoPlayer }) => {
                if (cancelled || !vimeoMountRef.current) return;
                vimeoMountRef.current.innerHTML = '';
                const embedUrl = sermonMedia.embedUrl || `https://player.vimeo.com/video/${sermonMedia.videoId}`;
                const player = new VimeoPlayer(vimeoMountRef.current, {
                    url: embedUrl as any,
                    dnt: true,
                });
                vimeoPlayerRef.current = player;

                const fitVimeoIframe = () => {
                    const iframe = vimeoMountRef.current?.querySelector('iframe');
                    if (iframe) {
                        iframe.style.width = '100%';
                        iframe.style.height = '100%';
                        iframe.style.border = '0';
                        iframe.style.display = 'block';
                        iframe.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
                    }
                };
                fitVimeoIframe();
                void player.ready().then(() => {
                    if (cancelled) return;
                    fitVimeoIframe();
                    void player.getDuration().then((d: number) => {
                        if (!cancelled && Number.isFinite(d) && d > 0) setDuration(d);
                    }).catch(() => {});
                }).catch(() => {});

                player.on('play', () => {
                    if (cancelled) return;
                    setIsPlaying(true);
                    sermonMediaBus.notifyPlaybackStarted('sermon-media');
                });
                player.on('pause', () => {
                    if (cancelled) return;
                    setIsPlaying(false);
                });
                player.on('timeupdate', (data: { seconds: number; duration: number }) => {
                    if (cancelled) return;
                    setCurrentTime(data.seconds || 0);
                    if (data.duration) setDuration(data.duration);
                    persistPosition(data.seconds || 0, ownerNoteId);
                });
                player.on('error', () => {
                    if (!cancelled) {
                        setMediaError('Vimeo video could not embed (private or domain-restricted). Open externally & float Mini Mode.');
                    }
                });
                if (sermonMedia.lastPositionSeconds) {
                    void player.setCurrentTime(sermonMedia.lastPositionSeconds).catch(() => {});
                }
            })
            .catch(() => {
                if (!cancelled) setMediaError('Failed to initialize Vimeo player.');
            });

        return () => {
            cancelled = true;
            if (vimeoPlayerRef.current) {
                try {
                    void vimeoPlayerRef.current.destroy();
                } catch {}
                vimeoPlayerRef.current = null;
            }
            if (vimeoMountRef.current) {
                vimeoMountRef.current.innerHTML = '';
            }
        };
    }, [isSermonMediaDockOpen, hasMediaError, sermonMedia?.type, sermonMedia?.videoId, sermonMedia?.embedUrl]);

    // Mount / destroy HLS (.m3u8) live stream player (lazy-loaded hls.js)
    useEffect(() => {
        if (!isSermonMediaDockOpen || hasMediaError || sermonMedia?.type !== 'hls' || !sermonMedia.url) {
            if (hlsInstanceRef.current) {
                try {
                    hlsInstanceRef.current.destroy();
                } catch {}
                hlsInstanceRef.current = null;
            }
            return;
        }
        const videoEl = htmlMediaRef.current as HTMLVideoElement | null;
        if (!videoEl) return;

        let cancelled = false;
        setMediaError(null);

        import('hls.js')
            .then(({ default: Hls }) => {
                if (cancelled) return;
                if (Hls.isSupported()) {
                    const hls = new Hls({ enableWorker: true, lowLatencyMode: true });
                    hlsInstanceRef.current = hls;
                    hls.loadSource(sermonMedia.url!);
                    hls.attachMedia(videoEl);
                    hls.on(Hls.Events.ERROR, (_ev: any, data: any) => {
                        if (data?.fatal && !cancelled) {
                            setMediaError('Unable to stream this HLS (.m3u8) feed (stream may be offline or CORS-restricted).');
                        }
                    });
                } else if (videoEl.canPlayType('application/vnd.apple.mpegurl')) {
                    videoEl.src = sermonMedia.url!;
                } else {
                    setMediaError('HLS playback is not supported in this browser.');
                }
            })
            .catch(() => {
                if (cancelled) return;
                if (videoEl.canPlayType('application/vnd.apple.mpegurl')) {
                    videoEl.src = sermonMedia.url!;
                } else {
                    setMediaError('Failed to load HLS stream engine.');
                }
            });

        return () => {
            cancelled = true;
            if (hlsInstanceRef.current) {
                try {
                    hlsInstanceRef.current.destroy();
                } catch {}
                hlsInstanceRef.current = null;
            }
        };
    }, [isSermonMediaDockOpen, hasMediaError, sermonMedia?.type, sermonMedia?.url]);

    // Poll YouTube current time OR tick Companion Stopwatch for external/Spotify/SermonAudio/SoundCloud/Twitch/Rumble streams
    useEffect(() => {
        if (!isPlaying || !sermonMedia) return;
        if (sermonMedia.type === 'youtube') {
            const timer = window.setInterval(() => {
                const p = ytPlayerRef.current;
                if (!p || typeof p.getCurrentTime !== 'function') return;
                const t = p.getCurrentTime();
                const d = p.getDuration?.() || 0;
                if (Number.isFinite(t)) {
                    setCurrentTime(t);
                    persistPosition(t);
                }
                if (Number.isFinite(d) && d > 0) setDuration(d);
            }, 500);
            return () => window.clearInterval(timer);
        }
        if (
            sermonMedia.type === 'external-stopwatch' ||
            sermonMedia.type === 'spotify' ||
            sermonMedia.type === 'sermonaudio' ||
            sermonMedia.type === 'soundcloud' ||
            sermonMedia.type === 'twitch' ||
            sermonMedia.type === 'rumble'
        ) {
            const timer = window.setInterval(() => {
                setCurrentTime((prev) => {
                    const next = prev + 1;
                    persistPosition(next);
                    return next;
                });
            }, 1000);
            return () => window.clearInterval(timer);
        }
    }, [sermonMedia?.type, isPlaying, persistPosition]);

    const getLiveTime = useCallback((): number => {
        if (sermonMedia?.type === 'youtube' && ytPlayerRef.current?.getCurrentTime) {
            const t = ytPlayerRef.current.getCurrentTime();
            if (Number.isFinite(t)) return t;
        }
        if (
            (sermonMedia?.type === 'local-file' || sermonMedia?.type === 'direct-media' || sermonMedia?.type === 'hls') &&
            htmlMediaRef.current
        ) {
            return htmlMediaRef.current.currentTime || 0;
        }
        return currentTimeRef.current;
    }, [sermonMedia?.type]);

    const seekTo = useCallback(
        (seconds: number) => {
            const target = Math.max(0, seconds);
            setCurrentTime(target);
            if (sermonMedia?.type === 'youtube' && ytPlayerRef.current?.seekTo) {
                ytPlayerRef.current.seekTo(target, true);
                ytPlayerRef.current.playVideo?.();
                setIsPlaying(true);
                sermonMediaBus.notifyPlaybackStarted('sermon-media');
            } else if (sermonMedia?.type === 'vimeo' && vimeoPlayerRef.current?.setCurrentTime) {
                void vimeoPlayerRef.current.setCurrentTime(target).then(() => vimeoPlayerRef.current?.play()).catch(() => {});
                setIsPlaying(true);
                sermonMediaBus.notifyPlaybackStarted('sermon-media');
            } else if (
                (sermonMedia?.type === 'local-file' || sermonMedia?.type === 'direct-media' || sermonMedia?.type === 'hls') &&
                htmlMediaRef.current
            ) {
                htmlMediaRef.current.currentTime = target;
                htmlMediaRef.current
                    .play()
                    .then(() => {
                        setIsPlaying(true);
                        sermonMediaBus.notifyPlaybackStarted('sermon-media');
                    })
                    .catch((err) => {
                        setIsPlaying(false);
                        setMediaError(err?.message || 'Playback failed — check file format or codec.');
                    });
            }
        },
        [sermonMedia?.type]
    );

    const togglePlay = useCallback(() => {
        if (!sermonMedia) return;
        if (sermonMedia.type === 'youtube' && ytPlayerRef.current) {
            if (isPlayingRef.current) {
                ytPlayerRef.current.pauseVideo?.();
                setIsPlaying(false);
            } else {
                ytPlayerRef.current.playVideo?.();
                setIsPlaying(true);
                sermonMediaBus.notifyPlaybackStarted('sermon-media');
            }
            return;
        }
        if (sermonMedia.type === 'vimeo' && vimeoPlayerRef.current) {
            if (isPlayingRef.current) {
                void vimeoPlayerRef.current.pause().catch(() => {});
                setIsPlaying(false);
            } else {
                void vimeoPlayerRef.current.play().catch(() => {});
                setIsPlaying(true);
                sermonMediaBus.notifyPlaybackStarted('sermon-media');
            }
            return;
        }
        if (
            (sermonMedia.type === 'local-file' || sermonMedia.type === 'direct-media' || sermonMedia.type === 'hls') &&
            htmlMediaRef.current
        ) {
            const el = htmlMediaRef.current;
            if (el.paused) {
                el.play()
                    .then(() => {
                        setIsPlaying(true);
                        setMediaError(null);
                        sermonMediaBus.notifyPlaybackStarted('sermon-media');
                    })
                    .catch((err) => {
                        setIsPlaying(false);
                        setMediaError(
                            'Could not play this media file. Its video/audio codec (e.g. HEVC/AC-3) may not be supported in-app — open it in your system media player with Floating Mini Mode.'
                        );
                        console.warn('[SermonMedia] play() rejected:', err);
                    });
            } else {
                el.pause();
                setIsPlaying(false);
            }
            return;
        }
        // Companion stopwatch toggle (Spotify / SermonAudio / Twitch / Facebook Live)
        setIsPlaying((p) => !p);
    }, [sermonMedia]);

    const pausePlayer = useCallback(() => {
        if (sermonMedia?.type === 'youtube' && ytPlayerRef.current) {
            ytPlayerRef.current.pauseVideo?.();
        }
        if (sermonMedia?.type === 'vimeo' && vimeoPlayerRef.current) {
            void vimeoPlayerRef.current.pause().catch(() => {});
        }
        if (htmlMediaRef.current) {
            htmlMediaRef.current.pause();
        }
        setIsPlaying(false);
    }, [sermonMedia?.type]);

    const seekRelative = useCallback(
        (delta: number) => {
            const now = getLiveTime();
            seekTo(Math.max(0, now + delta));
        },
        [getLiveTime, seekTo]
    );

    const handleInsertTimestamp = useCallback(() => {
        const sec = Math.floor(getLiveTime());
        if (activeEditor && !activeEditor.isDestroyed) {
            activeEditor.chain().focus().insertSermonTimestamp(sec).run();
            showToast(`Inserted timestamp ${formatSermonTimestamp(sec)}`, 'info');
        } else {
            showToast('Open a note to insert a timestamp', 'info');
        }
    }, [activeEditor, getLiveTime, showToast]);

    // Register with global sermonMediaBus + handle pending seeks from clicked timestamp chips
    useEffect(() => {
        if (!sermonMedia) {
            sermonMediaBus.register(null);
            return;
        }
        sermonMediaBus.register({
            getCurrentTime: getLiveTime,
            seekTo,
            seekRelative,
            togglePlay,
            pause: pausePlayer,
            isPlaying: () => isPlayingRef.current,
        });
        return () => sermonMediaBus.register(null);
    }, [sermonMedia, getLiveTime, seekTo, seekRelative, togglePlay, pausePlayer]);

    useEffect(() => {
        if (pendingMediaSeekSeconds === null || !sermonMedia) return;
        if (
            (sermonMedia.type === 'local-file' || sermonMedia.type === 'direct-media' || sermonMedia.type === 'hls') &&
            htmlMediaRef.current
        ) {
            seekTo(pendingMediaSeekSeconds);
            requestMediaSeek(null);
        } else if (sermonMedia.type === 'youtube' && ytPlayerRef.current?.seekTo) {
            seekTo(pendingMediaSeekSeconds);
            requestMediaSeek(null);
        } else if (sermonMedia.type === 'vimeo' && vimeoPlayerRef.current?.setCurrentTime) {
            seekTo(pendingMediaSeekSeconds);
            requestMediaSeek(null);
        }
    }, [pendingMediaSeekSeconds, sermonMedia, seekTo, requestMediaSeek]);

    // Auto-pause if Audio Bible or Dictation starts
    useEffect(() => {
        const onOtherMedia = (e: Event) => {
            const detail = (e as CustomEvent)?.detail;
            if (detail?.source === 'audio-bible' || detail?.source === 'dictation') {
                pausePlayer();
            }
        };
        window.addEventListener('parchments:media-playback-started', onOtherMedia);
        return () => window.removeEventListener('parchments:media-playback-started', onOtherMedia);
    }, [pausePlayer]);

    // Clean keyboard shortcuts (no Windows Alt+Space system-menu conflict!):
    // Alt+P or Ctrl+Shift+Space (Play/Pause), Alt+Left/Right (±5s), Alt+T or Ctrl+Shift+T (Insert Timestamp)
    useEffect(() => {
        if (!isSermonMediaDockOpen || !sermonMedia) return;
        const onKeyDown = (e: KeyboardEvent) => {
            if (
                (e.altKey && !e.ctrlKey && !e.metaKey && e.key.toLowerCase() === 'p') ||
                ((e.ctrlKey || e.metaKey) && e.shiftKey && e.code === 'Space')
            ) {
                e.preventDefault();
                togglePlay();
            } else if (e.altKey && !e.ctrlKey && !e.metaKey && e.key === 'ArrowLeft') {
                e.preventDefault();
                seekRelative(-5);
            } else if (e.altKey && !e.ctrlKey && !e.metaKey && e.key === 'ArrowRight') {
                e.preventDefault();
                seekRelative(5);
            } else if (
                (e.altKey && !e.ctrlKey && !e.metaKey && e.key.toLowerCase() === 't') ||
                ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 't')
            ) {
                e.preventDefault();
                handleInsertTimestamp();
            }
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [isSermonMediaDockOpen, sermonMedia, togglePlay, seekRelative, handleInsertTimestamp]);

    const handleAttachUrl = async (e: React.FormEvent) => {
        e.preventDefault();
        setUrlError(null);
        setPodcastPicker(null);

        const parsed = parseAnySermonMediaUrl(urlInput);
        if (!parsed) {
            setUrlError('Paste a valid URL (YouTube, Vimeo, HLS .m3u8, SermonAudio, Podcast RSS, Apple Podcasts, Spotify, or direct MP3/MP4).');
            return;
        }

        if (parsed.kind === 'apple-podcast' && parsed.appleShowId) {
            setIsResolvingFeed(true);
            try {
                const resolved = await resolveApplePodcastEpisodes(parsed.appleShowId);
                setPodcastPicker({ title: resolved.podcastTitle, episodes: resolved.episodes });
                setUrlInput('');
                showToast(`Loaded ${resolved.episodes.length} episodes from ${resolved.podcastTitle}`, 'success');
            } catch (err: any) {
                setUrlError(err?.message || 'Could not resolve Apple Podcast RSS feed. Try pasting the podcast RSS URL or open externally.');
            } finally {
                setIsResolvingFeed(false);
            }
            return;
        }

        if (parsed.kind === 'podcast-rss' && parsed.feedUrl) {
            setIsResolvingFeed(true);
            try {
                const resolved = await resolvePodcastRssEpisodes(parsed.feedUrl);
                setPodcastPicker({ title: resolved.podcastTitle, episodes: resolved.episodes });
                setUrlInput('');
                showToast(`Loaded ${resolved.episodes.length} episodes from ${resolved.podcastTitle}`, 'success');
            } catch (err: any) {
                setUrlError(err?.message || 'Failed to read RSS feed (on Web, some feeds block CORS; Desktop Tauri bypasses CORS automatically).');
            } finally {
                setIsResolvingFeed(false);
            }
            return;
        }

        if (parsed.source) {
            setMediaError(null);
            let finalSource: SermonMediaSource = parsed.source;

            // If this is a YouTube Playlist, try resolving titled tracks via public Atom XML feed (Desktop Rust!)
            if (finalSource.type === 'youtube' && finalSource.playlistId) {
                setIsResolvingFeed(true);
                try {
                    const resolvedList = await resolveYouTubePlaylistItems(finalSource.playlistId);
                    if (resolvedList && resolvedList.items.length > 0) {
                        const matchIdx = finalSource.videoId
                            ? Math.max(0, resolvedList.items.findIndex((it) => it.videoId === finalSource.videoId))
                            : 0;
                        const activeItem = resolvedList.items[matchIdx] || resolvedList.items[0];
                        finalSource = {
                            ...finalSource,
                            videoId: finalSource.videoId || activeItem.videoId,
                            title: activeItem.title || resolvedList.playlistTitle,
                            playlistTitle: resolvedList.playlistTitle,
                            playlistItems: resolvedList.items,
                            playlistIndex: matchIdx,
                        };
                    }
                } finally {
                    setIsResolvingFeed(false);
                }
            }

            updateCurrentNoteMetadata({
                sermonMedia: finalSource,
                sourceUrl: finalSource.url || urlInput.trim(),
            });
            setUrlInput('');
            setIsCollapsed(false);
            showToast('Sermon media attached — press Alt+T anytime for clickable timestamps', 'success');
        }
    };

    const handleSelectPodcastEpisode = (ep: PodcastEpisodeItem, idx?: number) => {
        setMediaError(null);
        const seriesItems: SermonPlaylistItem[] | undefined = podcastPicker?.episodes.map((item, i) => ({
            id: item.audioUrl || `ep-${i}`,
            title: item.title,
            url: item.audioUrl,
            audioUrl: item.audioUrl,
            duration: item.duration,
            pubDate: item.pubDate,
        }));
        const chosenIndex =
            typeof idx === 'number'
                ? idx
                : seriesItems
                    ? Math.max(0, seriesItems.findIndex((it) => it.audioUrl === ep.audioUrl))
                    : 0;
        const nextMedia: SermonMediaSource = {
            type: 'direct-media',
            url: ep.audioUrl,
            title: ep.title,
            playlistTitle: podcastPicker?.title,
            playlistItems: seriesItems,
            playlistIndex: chosenIndex,
            isAudioOnly: true,
            lastPositionSeconds: 0,
            playbackRate: 1,
            addedAt: Date.now(),
        };
        updateCurrentNoteMetadata({
            sermonMedia: nextMedia,
            sourceUrl: ep.audioUrl,
        });
        setPodcastPicker(null);
        setIsCollapsed(false);
        showToast(`Loaded episode: ${ep.title}`, 'success');
    };

    const handleSelectPlaylistItem = (item: SermonPlaylistItem, index: number) => {
        if (!sermonMedia) return;
        setMediaError(null);
        if (sermonMedia.type === 'youtube' && item.videoId) {
            updateCurrentNoteMetadata({
                sermonMedia: {
                    ...sermonMedia,
                    videoId: item.videoId,
                    url: item.url,
                    title: item.title,
                    playlistIndex: index,
                    lastPositionSeconds: 0,
                    transcript: null,
                },
            });
            return;
        }
        if (item.audioUrl) {
            updateCurrentNoteMetadata({
                sermonMedia: {
                    ...sermonMedia,
                    type: 'direct-media',
                    url: item.audioUrl,
                    title: item.title,
                    playlistIndex: index,
                    isAudioOnly: true,
                    lastPositionSeconds: 0,
                    transcript: null,
                },
            });
        }
    };

    const handlePlaylistStep = (delta: -1 | 1) => {
        if (!sermonMedia) return;
        const items = sermonMedia.playlistItems || [];
        if (items.length > 0) {
            const curIdx =
                typeof sermonMedia.playlistIndex === 'number'
                    ? sermonMedia.playlistIndex
                    : Math.max(
                        0,
                        items.findIndex(
                            (it) =>
                                (it.videoId && it.videoId === sermonMedia.videoId) ||
                                (it.audioUrl && it.audioUrl === sermonMedia.url)
                        )
                    );
            const nextIdx = Math.max(0, Math.min(items.length - 1, curIdx + delta));
            if (nextIdx !== curIdx) {
                handleSelectPlaylistItem(items[nextIdx], nextIdx);
            }
            return;
        }
        if (sermonMedia.type === 'youtube' && ytPlayerRef.current) {
            if (delta > 0) ytPlayerRef.current.nextVideo?.();
            else ytPlayerRef.current.previousVideo?.();
        }
    };

    const handleSwitchPlacement = () => {
        const nextPlacement = placement === 'left' ? 'top' : 'left';
        if (sermonMedia) {
            const liveSec = Math.max(0, Math.floor(getLiveTime()));
            lastSavedPosRef.current = liveSec;
            updateCurrentNoteMetadata({
                sermonMedia: {
                    ...sermonMedia,
                    lastPositionSeconds: liveSec,
                },
            });
        }
        setSermonMediaPlacement(nextPlacement);
        showToast(
            nextPlacement === 'left' ? 'Docked Watch & Study to Left Panel' : 'Moved Watch & Study above note',
            'info'
        );
    };

    const handlePickLocalMedia = async () => {
        if (isTauriDesktop()) {
            try {
                const { open } = await import('@tauri-apps/plugin-dialog');
                const selected = await open({
                    multiple: false,
                    filters: [
                        { name: 'Sermon Audio & Video', extensions: SUPPORTED_LOCAL_MEDIA_EXTS },
                    ],
                });
                if (typeof selected === 'string' && selected) {
                    const allowed = await allowLocalMediaFile(selected);
                    if (!allowed) {
                        showToast('Could not grant read access to this file.', 'error');
                        return;
                    }
                    const fileName = selected.split(/[/\\]/).pop() || 'Local Sermon';
                    const isAudio = isAudioFileExtension(fileName);
                    revokePreviousBlob();
                    setLocalObjectUrl(convertFileSrc(selected));
                    setLocalIsAudioOnly(isAudio);
                    setMediaError(null);
                    updateCurrentNoteMetadata({
                        sermonMedia: {
                            type: 'local-file',
                            localPath: selected,
                            fileName,
                            isAudioOnly: isAudio,
                            lastPositionSeconds: 0,
                            playbackRate: 1,
                            addedAt: Date.now(),
                        } satisfies SermonMediaSource,
                    });
                    setIsCollapsed(false);
                    showToast(`Attached local sermon: ${fileName}`, 'success');
                }
                return;
            } catch (err) {
                console.warn('[SermonMedia] Tauri dialog fallback to file input:', err);
            }
        }
        fileInputRef.current?.click();
    };

    const handleWebFileSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        revokePreviousBlob();
        const blobUrl = URL.createObjectURL(file);
        blobUrlToRevokeRef.current = blobUrl;
        activeLocalMediaOwnerRef.current = {
            noteId: currentNote?.id || '',
            fileName: file.name,
        };
        const isAudio = file.type.startsWith('audio/') || isAudioFileExtension(file.name);
        setLocalObjectUrl(blobUrl);
        setLocalFileBlob(file);
        setLocalIsAudioOnly(isAudio);
        setMediaError(null);
        updateCurrentNoteMetadata({
            sermonMedia: {
                type: 'local-file',
                fileName: file.name,
                isAudioOnly: isAudio,
                lastPositionSeconds: 0,
                playbackRate: 1,
                addedAt: Date.now(),
            } satisfies SermonMediaSource,
        });
        setIsCollapsed(false);
        showToast(`Loaded local sermon: ${file.name}`, 'success');
        e.target.value = '';
    };

    const handleCycleRate = () => {
        const idx = PLAYBACK_RATES.indexOf(playbackRate);
        const nextRate = PLAYBACK_RATES[(idx + 1) % PLAYBACK_RATES.length];
        setPlaybackRate(nextRate);
        if (sermonMedia?.type === 'youtube' && ytPlayerRef.current?.setPlaybackRate) {
            ytPlayerRef.current.setPlaybackRate(nextRate);
        }
        if (sermonMedia?.type === 'vimeo' && vimeoPlayerRef.current?.setPlaybackRate) {
            void vimeoPlayerRef.current.setPlaybackRate(nextRate).catch(() => {});
        }
        if (htmlMediaRef.current) {
            htmlMediaRef.current.playbackRate = nextRate;
        }
        if (sermonMedia) {
            updateCurrentNoteMetadata({
                sermonMedia: { ...sermonMedia, playbackRate: nextRate },
            });
        }
    };

    const handleDetachMedia = () => {
        pausePlayer();
        revokePreviousBlob();
        activeLocalMediaOwnerRef.current = null;
        setLocalObjectUrl(null);
        setLocalFileBlob(null);
        setMediaError(null);
        setSermonMediaPlaybackTelemetry(false, 0);
        updateCurrentNoteMetadata({ sermonMedia: null });
        showToast('Detached sermon media from note', 'info');
    };

    const handleOpenExternallyAndFloat = async () => {
        if (sermonMedia?.type === 'local-file' && sermonMedia.localPath && isTauriDesktop()) {
            await openLocalFileInOsPlayer(sermonMedia.localPath);
        } else if (sermonMedia?.url) {
            await openExternalUrlSafe(sermonMedia.url);
        }
        if (!isMiniMode) {
            enterMiniMode({ openMediaDock: true });
        }
    };

    const handleHtmlMediaError = (e: React.SyntheticEvent<HTMLMediaElement>) => {
        const code = e.currentTarget.error?.code;
        setIsPlaying(false);
        const detail =
            code === 4
                ? 'Unsupported media format/codec (e.g. HEVC/H.265 or AC-3 audio) or blocked stream.'
                : code === 2
                    ? 'Network interrupted while streaming media.'
                    : 'Unable to decode this media file inside the embedded player.';
        setMediaError(detail);
    };

    if (!isSermonMediaDockOpen) return null;

    // No-blank-dead-end UX: if Left Panel Watch & Study is opened when no note is active, offer 1-click New Sermon Note!
    if (!currentNote) {
        if (!isLeftPanel) return null;
        return (
            <div
                data-testid="sermon-media-dock-no-note"
                className="h-full flex flex-col bg-light-surface dark:bg-dark-surface"
            >
                <div className="flex items-center justify-between gap-2 px-3 py-2 border-b border-light-border dark:border-dark-border bg-light-background/60 dark:bg-dark-background/60">
                    <span className="text-[11px] font-black uppercase tracking-wider text-light-text-primary dark:text-dark-text-primary">
                        Watch &amp; Study
                    </span>
                    <button
                        type="button"
                        onClick={() => setSermonMediaDockOpen(false)}
                        className="p-1 rounded hover:bg-light-border/40 dark:hover:bg-dark-border/40 text-light-text-secondary cursor-pointer"
                        title="Close Watch & Study"
                    >
                        <X size={14} />
                    </button>
                </div>
                <div className="flex-1 flex flex-col items-center justify-center p-5 text-center space-y-3">
                    <div className="w-11 h-11 rounded-2xl bg-primary/10 text-primary flex items-center justify-center">
                        <Youtube size={22} />
                    </div>
                    <div className="space-y-1">
                        <p className="text-xs font-extrabold">Attach a Sermon or Podcast</p>
                        <p className="text-[11px] opacity-70 leading-relaxed">
                            Watch YouTube, playlists, podcasts, or local sermon files right beside your note with clickable timestamps, transcripts, and detected scriptures.
                        </p>
                    </div>
                    <button
                        type="button"
                        data-testid="sermon-media-create-note-btn"
                        onClick={() => void createNote(null, 'Sermon Study')}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-primary text-[#121212] text-xs font-black uppercase tracking-wider hover:opacity-90 cursor-pointer"
                    >
                        <FilePlus2 size={14} />
                        <span>New Sermon Note</span>
                    </button>
                </div>
            </div>
        );
    }

    const activeHtmlSrc =
        sermonMedia?.type === 'local-file'
            ? localObjectUrl
            : sermonMedia?.type === 'direct-media'
                ? sermonMedia.url || null
                : null;
    const isHtmlAudioOnly =
        sermonMedia?.type === 'local-file'
            ? localIsAudioOnly
            : Boolean(sermonMedia?.isAudioOnly);
    const twitchEmbedUrl = sermonMedia?.type === 'twitch' ? buildTwitchEmbedUrl(sermonMedia.videoId) : null;
    const isResizableVideoViewport = Boolean(
        sermonMedia &&
            !isCollapsed &&
            !mediaError &&
            (sermonMedia.type === 'youtube' ||
                sermonMedia.type === 'vimeo' ||
                sermonMedia.type === 'hls' ||
                sermonMedia.type === 'rumble' ||
                (sermonMedia.type === 'twitch' && Boolean(twitchEmbedUrl)) ||
                (sermonMedia.type === 'sermonaudio' && !sermonMedia.isAudioOnly) ||
                ((sermonMedia.type === 'local-file' || sermonMedia.type === 'direct-media') && !isHtmlAudioOnly))
    );
    const isCompanionStopwatchType = Boolean(
        sermonMedia &&
            (sermonMedia.type === 'external-stopwatch' ||
                sermonMedia.type === 'spotify' ||
                sermonMedia.type === 'sermonaudio' ||
                sermonMedia.type === 'soundcloud' ||
                sermonMedia.type === 'twitch' ||
                sermonMedia.type === 'rumble')
    );

    const mediaIcon =
        sermonMedia?.type === 'youtube' ? (
            <Youtube size={14} className="text-red-500 shrink-0" />
        ) : sermonMedia?.type === 'hls' || sermonMedia?.type === 'twitch' || sermonMedia?.isLiveHint ? (
            <Radio size={14} className="text-emerald-500 shrink-0" />
        ) : sermonMedia?.type === 'spotify' || sermonMedia?.type === 'sermonaudio' || sermonMedia?.type === 'soundcloud' ? (
            <Podcast size={14} className="text-primary shrink-0" />
        ) : sermonMedia?.type === 'external-stopwatch' ? (
            <Timer size={14} className="text-amber-500 shrink-0" />
        ) : (
            <Volume2 size={14} className="text-primary shrink-0" />
        );

    return (
        <div
            ref={dockContainerRef}
            data-testid="sermon-media-dock"
            data-placement={placement}
            className={
                isLeftPanel
                    ? 'h-full flex flex-col bg-light-surface dark:bg-dark-surface overflow-hidden'
                    : 'border-b border-light-border dark:border-dark-border bg-light-surface dark:bg-dark-surface shrink-0'
            }
        >
            <input
                ref={fileInputRef}
                type="file"
                accept="video/*,audio/*,.mp4,.m4v,.webm,.mov,.mkv,.mp3,.m4a,.aac,.wav,.ogg,.opus,.flac"
                className="hidden"
                onChange={handleWebFileSelected}
            />

            {/* Header strip */}
            <div className={`flex items-center justify-between gap-1.5 border-b border-light-border/60 dark:border-dark-border/60 bg-light-background/60 dark:bg-dark-background/60 shrink-0 ${isLeftPanel ? 'px-2.5 py-1.5' : 'px-3 py-1.5'}`}>
                <div className="flex items-center gap-1.5 min-w-0">
                    {mediaIcon}
                    <span className="text-[11px] font-black uppercase tracking-wider text-light-text-primary dark:text-dark-text-primary truncate">
                        {sermonMedia
                            ? sermonMedia.fileName || sermonMedia.title || 'Watch & Study'
                            : isLeftPanel
                                ? 'Watch & Study'
                                : 'Watch & Study — Attach Sermon or Podcast'}
                    </span>
                    {sermonMedia?.isLiveHint && (
                        <span className="px-1.5 py-0.5 rounded text-[9px] font-black uppercase bg-red-500/15 text-red-500 shrink-0">
                            LIVE
                        </span>
                    )}
                    {sermonMedia && (
                        <span
                            data-testid="sermon-media-clock"
                            className="font-mono text-[10px] font-bold text-primary bg-primary/10 px-1.5 py-0.5 rounded shrink-0"
                        >
                            {formatSermonTimestamp(currentTime)}
                            {duration > 0 ? ` / ${formatSermonTimestamp(duration)}` : ''}
                        </span>
                    )}
                </div>

                <div className="flex items-center gap-0.5 shrink-0">
                    {sermonMedia && (
                        <>
                            <button
                                type="button"
                                data-testid="sermon-insert-timestamp-btn"
                                onClick={handleInsertTimestamp}
                                className="inline-flex items-center gap-1 px-1.5 py-1 rounded-md bg-amber-500/15 hover:bg-amber-500/25 text-amber-700 dark:text-amber-300 border border-amber-500/30 text-[10px] font-black uppercase tracking-wider transition-colors cursor-pointer"
                                title="Insert clickable timestamp into note (Alt+T or Ctrl+Shift+T)"
                            >
                                <Clock size={11} />
                                <span>{isLeftPanel ? 'Mark' : 'Timestamp'}</span>
                            </button>
                            <button
                                type="button"
                                data-testid="sermon-collapse-toggle-btn"
                                onClick={() => setIsCollapsed((v) => !v)}
                                className="p-1 rounded hover:bg-light-border/40 dark:hover:bg-dark-border/40 text-light-text-secondary dark:text-dark-text-secondary cursor-pointer"
                                title={isCollapsed ? 'Expand video player' : 'Collapse video (audio keeps playing!)'}
                            >
                                {isCollapsed ? <ChevronDown size={14} /> : <ChevronUp size={14} />}
                            </button>
                            <button
                                type="button"
                                onClick={handleDetachMedia}
                                className="p-1 rounded hover:bg-red-500/15 text-light-text-secondary hover:text-red-500 cursor-pointer"
                                title="Detach sermon media"
                            >
                                <Trash2 size={13} />
                            </button>
                        </>
                    )}
                    {!compact && !isMiniMode && !isMobile && (
                        <button
                            type="button"
                            data-testid={placement === 'left' ? 'sermon-dock-move-top-btn' : 'sermon-dock-move-left-btn'}
                            onClick={handleSwitchPlacement}
                            className="p-1 rounded hover:bg-light-border/40 dark:hover:bg-dark-border/40 text-light-text-secondary dark:text-dark-text-secondary hover:text-primary cursor-pointer"
                            title={placement === 'left' ? 'Move Watch & Study above note' : 'Dock Watch & Study to Left Panel'}
                        >
                            {placement === 'left' ? <PanelTop size={14} /> : <PanelLeft size={14} />}
                        </button>
                    )}
                    <button
                        type="button"
                        data-testid="sermon-media-close-btn"
                        onClick={() => setSermonMediaDockOpen(false)}
                        className="p-1 rounded hover:bg-light-border/40 dark:hover:bg-dark-border/40 text-light-text-secondary dark:text-dark-text-secondary cursor-pointer"
                        title="Stop and close Watch & Study"
                    >
                        <X size={14} />
                    </button>
                </div>
            </div>

            {/* Attach Form when no media is attached yet */}
            {!sermonMedia ? (
                <div className={`p-3 space-y-2.5 ${isLeftPanel ? 'flex-1 min-h-0 overflow-y-auto' : ''}`}>
                    <form onSubmit={handleAttachUrl} className="flex items-center gap-2">
                        <input
                            type="text"
                            data-testid="sermon-youtube-url-input"
                            value={urlInput}
                            onChange={(e) => {
                                setUrlInput(e.target.value);
                                if (urlError) setUrlError(null);
                            }}
                            placeholder="Paste YouTube, Live, Vimeo, Twitch, Spotify, SoundCloud, SermonAudio, Apple Podcasts, RSS, or .m3u8..."
                            className="flex-1 min-w-0 px-3 py-1.5 text-xs rounded-lg bg-light-background dark:bg-dark-background border border-light-border dark:border-dark-border text-light-text-primary dark:text-dark-text-primary focus:outline-none focus:border-primary"
                        />
                        <button
                            type="submit"
                            disabled={isResolvingFeed}
                            data-testid="sermon-youtube-attach-btn"
                            className="px-3 py-1.5 rounded-lg bg-primary text-[#121212] text-xs font-black uppercase tracking-wider hover:opacity-90 disabled:opacity-50 transition-opacity cursor-pointer shrink-0 inline-flex items-center gap-1"
                        >
                            {isResolvingFeed && <Loader2 size={12} className="animate-spin" />}
                            <span>{isResolvingFeed ? 'Loading' : 'Attach'}</span>
                        </button>
                    </form>

                    {urlError && <p className="text-[11px] text-red-500 font-semibold">{urlError}</p>}

                    {/* Podcast Episode Picker (when Apple Podcasts or RSS feed resolved) */}
                    {podcastPicker && (
                        <div className="p-2.5 rounded-xl bg-light-background dark:bg-dark-background border border-primary/30 space-y-1.5">
                            <div className="flex items-center justify-between">
                                <span className="text-[11px] font-extrabold text-primary truncate">
                                    {podcastPicker.title} — Pick an Episode
                                </span>
                                <button
                                    type="button"
                                    onClick={() => setPodcastPicker(null)}
                                    className="text-light-text-secondary hover:text-primary cursor-pointer"
                                >
                                    <X size={12} />
                                </button>
                            </div>
                            <div className="max-h-40 overflow-y-auto space-y-1">
                                {podcastPicker.episodes.map((ep, epIdx) => (
                                    <button
                                        key={ep.audioUrl}
                                        type="button"
                                        onClick={() => handleSelectPodcastEpisode(ep, epIdx)}
                                        className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-light-surface dark:hover:bg-dark-surface text-xs flex items-center justify-between gap-2 cursor-pointer"
                                    >
                                        <span className="truncate font-semibold">{ep.title}</span>
                                        {ep.duration && (
                                            <span className="text-[10px] font-mono opacity-60 shrink-0">{ep.duration}</span>
                                        )}
                                    </button>
                                ))}
                            </div>
                        </div>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-light-text-secondary dark:text-dark-text-secondary">
                        <button
                            type="button"
                            data-testid="sermon-local-file-btn"
                            onClick={handlePickLocalMedia}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-light-border dark:border-dark-border hover:border-primary/50 hover:text-primary font-semibold transition-colors cursor-pointer"
                        >
                            <FolderOpen size={13} />
                            <span>Open Local Video / Audio (MP4, MKV, MOV, MP3, M4A, WAV, FLAC…)</span>
                        </button>
                        <span className="opacity-70">Shortcuts: Alt+P play · Alt+←/→ 5s · Alt+T timestamp</span>
                    </div>
                </div>
            ) : (
                <div className={isLeftPanel ? 'flex-1 min-h-0 flex flex-col overflow-hidden' : ''}>
                    {/* Player Viewport — ALWAYS stays mounted when collapsed via CSS height:0 so audio NEVER stops! */}
                    <div
                        className={
                            isCollapsed
                                ? 'h-0 overflow-hidden opacity-0 pointer-events-none shrink-0'
                                : `relative bg-black shrink-0 ${isResizingVideo || isSidebarResizing ? 'pointer-events-none select-none' : ''}`
                        }
                    >
                        {mediaError ? (
                            <div
                                data-testid="sermon-media-error-card"
                                className="p-4 bg-light-background dark:bg-dark-background text-center space-y-2.5"
                            >
                                <div className="inline-flex items-center gap-1.5 text-amber-600 dark:text-amber-400 text-xs font-bold">
                                    {navigator.onLine ? <AlertCircle size={14} /> : <WifiOff size={14} />}
                                    <span>{mediaError}</span>
                                </div>
                                <div className="flex flex-wrap items-center justify-center gap-2">
                                    <button
                                        type="button"
                                        onClick={() => void handleOpenExternallyAndFloat()}
                                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary text-[#121212] text-xs font-black uppercase tracking-wider cursor-pointer"
                                    >
                                        <ExternalLink size={12} />
                                        <span>Open Externally & Float Mini Mode</span>
                                    </button>
                                </div>
                            </div>
                        ) : sermonMedia.type === 'youtube' ? (
                            <div style={{ height: `${videoHeight}px` }} className="w-full">
                                <div ref={ytMountRef} className="w-full h-full" />
                            </div>
                        ) : sermonMedia.type === 'vimeo' ? (
                            <div style={{ height: `${videoHeight}px` }} className="w-full overflow-hidden">
                                <div ref={vimeoMountRef} className="w-full h-full" />
                            </div>
                        ) : sermonMedia.type === 'sermonaudio' && sermonMedia.embedUrl ? (
                            <div
                                style={!sermonMedia.isAudioOnly ? { height: `${videoHeight}px` } : undefined}
                                className={
                                    sermonMedia.isAudioOnly
                                        ? 'bg-light-background dark:bg-dark-background p-2'
                                        : 'w-full bg-black'
                                }
                            >
                                <iframe
                                    src={sermonMedia.embedUrl}
                                    className={sermonMedia.isAudioOnly ? 'w-full h-[150px] rounded-lg border-0' : 'w-full h-full border-0 block'}
                                    allow="autoplay; fullscreen"
                                    referrerPolicy="strict-origin-when-cross-origin"
                                    title="SermonAudio Player"
                                />
                            </div>
                        ) : sermonMedia.type === 'spotify' && sermonMedia.embedUrl ? (
                            <div className="bg-light-background dark:bg-dark-background p-2 space-y-1.5">
                                <iframe
                                    src={sermonMedia.embedUrl}
                                    className="w-full h-[152px] rounded-xl border-0"
                                    allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
                                    referrerPolicy="strict-origin-when-cross-origin"
                                    title="Spotify Podcast Player"
                                />
                                <p className="text-[10px] text-light-text-secondary dark:text-dark-text-secondary px-1">
                                    Note: Spotify embeds play 30s previews unless signed in. Use Start Timer below for Alt+T timestamps while listening!
                                </p>
                            </div>
                        ) : sermonMedia.type === 'soundcloud' && sermonMedia.embedUrl ? (
                            <div className="bg-light-background dark:bg-dark-background p-2">
                                <iframe
                                    src={sermonMedia.embedUrl}
                                    className="w-full h-[166px] rounded-lg border-0"
                                    allow="autoplay"
                                    referrerPolicy="strict-origin-when-cross-origin"
                                    title="SoundCloud Player"
                                />
                            </div>
                        ) : sermonMedia.type === 'twitch' ? (
                            twitchEmbedUrl ? (
                                <div style={{ height: `${videoHeight}px` }} className="w-full bg-black">
                                    <iframe
                                        src={twitchEmbedUrl}
                                        className="w-full h-full border-0 block"
                                        allow="autoplay; fullscreen"
                                        allowFullScreen
                                        referrerPolicy="strict-origin-when-cross-origin"
                                        title="Twitch Stream Player"
                                    />
                                </div>
                            ) : (
                                <div className="p-3.5 bg-light-background dark:bg-dark-background flex items-center justify-between gap-3 flex-wrap">
                                    <div className="space-y-0.5 min-w-0 flex-1">
                                        <p className="text-xs font-extrabold">Twitch Companion Timer</p>
                                        <p className="text-[11px] opacity-70 leading-relaxed">
                                            Twitch embeds require HTTPS browser hosting. Open in your browser with Floating Mini Mode &amp; click Start Timer below for Alt+T timestamps.
                                        </p>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => void handleOpenExternallyAndFloat()}
                                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary text-[#121212] text-[11px] font-black uppercase tracking-wider cursor-pointer shrink-0"
                                    >
                                        <ExternalLink size={12} />
                                        <span>Open Stream &amp; Float</span>
                                    </button>
                                </div>
                            )
                        ) : sermonMedia.type === 'rumble' && sermonMedia.embedUrl ? (
                            <div style={{ height: `${videoHeight}px` }} className="w-full bg-black">
                                <iframe
                                    src={sermonMedia.embedUrl}
                                    className="w-full h-full border-0 block"
                                    allow="autoplay; fullscreen"
                                    allowFullScreen
                                    referrerPolicy="strict-origin-when-cross-origin"
                                    title="Rumble Video Player"
                                />
                            </div>
                        ) : sermonMedia.type === 'external-stopwatch' ? (
                            <div className="p-3.5 bg-light-background dark:bg-dark-background flex items-center justify-between gap-3 flex-wrap">
                                <div className="space-y-0.5 min-w-0 flex-1">
                                    <p className="text-xs font-extrabold">External Stream Companion Timer</p>
                                    <p className="text-[11px] opacity-70 leading-relaxed">
                                        Watch in your browser with Floating Mini Mode; click Start Timer below to sync elapsed timestamps (Alt+T).
                                    </p>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => void handleOpenExternallyAndFloat()}
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary text-[#121212] text-[11px] font-black uppercase tracking-wider cursor-pointer shrink-0"
                                >
                                    <ExternalLink size={12} />
                                    <span>Open Stream &amp; Float</span>
                                </button>
                            </div>
                        ) : sermonMedia.type === 'hls' ? (
                            <video
                                ref={htmlMediaRef as React.RefObject<HTMLVideoElement>}
                                controls
                                style={{ height: `${videoHeight}px` }}
                                className="w-full bg-black object-contain block mx-auto"
                                onPlay={() => {
                                    setIsPlaying(true);
                                    sermonMediaBus.notifyPlaybackStarted('sermon-media');
                                }}
                                onPause={() => setIsPlaying(false)}
                                onLoadedMetadata={(e) => {
                                    const d = e.currentTarget.duration;
                                    if (Number.isFinite(d) && d > 0) setDuration(d);
                                    e.currentTarget.playbackRate = sermonMedia.playbackRate || 1;
                                }}
                                onDurationChange={(e) => {
                                    const d = e.currentTarget.duration;
                                    if (Number.isFinite(d) && d > 0) setDuration(d);
                                }}
                                onTimeUpdate={(e) => {
                                    const t = e.currentTarget.currentTime;
                                    setCurrentTime(t);
                                    persistPosition(t);
                                }}
                                onError={handleHtmlMediaError}
                            />
                        ) : activeHtmlSrc ? (
                            isHtmlAudioOnly ? (
                                <div className="p-3 bg-light-background dark:bg-dark-background">
                                    <audio
                                        ref={htmlMediaRef as React.RefObject<HTMLAudioElement>}
                                        src={activeHtmlSrc}
                                        controls
                                        className="w-full h-9"
                                        onPlay={() => {
                                            setIsPlaying(true);
                                            setMediaError(null);
                                            sermonMediaBus.notifyPlaybackStarted('sermon-media');
                                        }}
                                        onPause={() => {
                                            setIsPlaying(false);
                                            if (htmlMediaRef.current) persistPosition(htmlMediaRef.current.currentTime);
                                        }}
                                        onTimeUpdate={(e) => {
                                            const t = e.currentTarget.currentTime;
                                            setCurrentTime(t);
                                            persistPosition(t);
                                        }}
                                        onLoadedMetadata={(e) => {
                                            setDuration(e.currentTarget.duration || 0);
                                            e.currentTarget.playbackRate = sermonMedia.playbackRate || 1;
                                            if (sermonMedia.lastPositionSeconds && e.currentTarget.currentTime === 0) {
                                                e.currentTarget.currentTime = sermonMedia.lastPositionSeconds;
                                            }
                                        }}
                                        onError={handleHtmlMediaError}
                                    />
                                </div>
                            ) : (
                                <video
                                    ref={htmlMediaRef as React.RefObject<HTMLVideoElement>}
                                    src={activeHtmlSrc}
                                    controls
                                    style={{ height: `${videoHeight}px` }}
                                    className="w-full bg-black object-contain block mx-auto"
                                    onPlay={() => {
                                        setIsPlaying(true);
                                        setMediaError(null);
                                        sermonMediaBus.notifyPlaybackStarted('sermon-media');
                                    }}
                                    onPause={() => {
                                        setIsPlaying(false);
                                        if (htmlMediaRef.current) persistPosition(htmlMediaRef.current.currentTime);
                                    }}
                                    onTimeUpdate={(e) => {
                                        const t = e.currentTarget.currentTime;
                                        setCurrentTime(t);
                                        persistPosition(t);
                                    }}
                                    onLoadedMetadata={(e) => {
                                        setDuration(e.currentTarget.duration || 0);
                                        e.currentTarget.playbackRate = sermonMedia.playbackRate || 1;
                                        if (sermonMedia.lastPositionSeconds && e.currentTarget.currentTime === 0) {
                                            e.currentTarget.currentTime = sermonMedia.lastPositionSeconds;
                                        }
                                    }}
                                    onError={handleHtmlMediaError}
                                />
                            )
                        ) : (
                            <div className="p-4 bg-light-background dark:bg-dark-background text-center space-y-2">
                                <p className="text-xs text-light-text-secondary dark:text-dark-text-secondary">
                                    Browser file permissions reset on reload. Re-select <strong>{sermonMedia.fileName}</strong> to resume at{' '}
                                    <span className="font-mono text-primary">{formatSermonTimestamp(sermonMedia.lastPositionSeconds || 0)}</span>.
                                </p>
                                <button
                                    type="button"
                                    onClick={handlePickLocalMedia}
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary text-[#121212] text-xs font-black uppercase tracking-wider cursor-pointer"
                                >
                                    <FolderOpen size={12} />
                                    <span>Re-Link Local File</span>
                                </button>
                            </div>
                        )}
                    </div>

                    {/* Slim Playback Control Strip */}
                    <div className="flex items-center justify-between gap-2 px-3 py-1.5 text-xs bg-light-surface dark:bg-dark-surface">
                        <div className="flex items-center gap-1">
                            <button
                                type="button"
                                onClick={() => seekRelative(-5)}
                                className="inline-flex items-center gap-0.5 px-1.5 py-1 rounded hover:bg-light-background dark:hover:bg-dark-background text-light-text-secondary dark:text-dark-text-secondary hover:text-primary cursor-pointer"
                                title="Rewind 5 seconds (Alt+Left)"
                            >
                                <RotateCcw size={13} />
                                <span className="text-[10px] font-bold">5s</span>
                            </button>
                            <button
                                type="button"
                                data-testid="sermon-play-pause-btn"
                                onClick={togglePlay}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-primary/15 hover:bg-primary/25 text-primary font-bold cursor-pointer"
                                title="Play / Pause (Alt+P or Ctrl+Shift+Space)"
                            >
                                {isPlaying ? <Pause size={13} /> : <Play size={13} />}
                                <span className="text-[11px]">
                                    {isCompanionStopwatchType
                                        ? isPlaying
                                            ? 'Pause Timer'
                                            : 'Start Timer'
                                        : isPlaying
                                            ? 'Pause'
                                            : 'Play'}
                                </span>
                            </button>
                            <button
                                type="button"
                                onClick={() => seekRelative(5)}
                                className="inline-flex items-center gap-0.5 px-1.5 py-1 rounded hover:bg-light-background dark:hover:bg-dark-background text-light-text-secondary dark:text-dark-text-secondary hover:text-primary cursor-pointer"
                                title="Forward 5 seconds (Alt+Right)"
                            >
                                <span className="text-[10px] font-bold">5s</span>
                                <RotateCw size={13} />
                            </button>
                        </div>

                        <div className="flex items-center gap-1.5">
                            {!isCompanionStopwatchType && (
                                <button
                                    type="button"
                                    onClick={handleCycleRate}
                                    className="px-1.5 py-0.5 rounded border border-light-border dark:border-dark-border text-[10px] font-mono font-bold text-light-text-secondary dark:text-dark-text-secondary hover:border-primary hover:text-primary cursor-pointer"
                                    title="Cycle playback speed"
                                >
                                    {playbackRate}x
                                </button>
                            )}
                            {isResizableVideoViewport && (
                                <button
                                    type="button"
                                    data-testid="sermon-media-fit-16-9-btn"
                                    onClick={handleSnap16By9}
                                    className="px-1.5 py-0.5 rounded border border-light-border dark:border-dark-border text-[9px] font-mono font-bold text-light-text-secondary dark:text-dark-text-secondary hover:border-primary hover:text-primary cursor-pointer"
                                    title="Snap video player to natural 16:9 aspect ratio"
                                >
                                    16:9
                                </button>
                            )}
                            {(sermonMedia.url || sermonMedia.localPath) && (
                                <button
                                    type="button"
                                    onClick={() => void handleOpenExternallyAndFloat()}
                                    className="p-1 rounded hover:bg-light-background dark:hover:bg-dark-background text-light-text-secondary dark:text-dark-text-secondary hover:text-primary cursor-pointer"
                                    title="Open externally & float Mini Mode"
                                >
                                    <ExternalLink size={12} />
                                </button>
                            )}
                        </div>
                    </div>

                    {/* Smooth Iframe-Safe Drag Resize Handle separating video player from controls/tabs/editor */}
                    {isResizableVideoViewport && (
                        <div
                            role="separator"
                            aria-orientation="horizontal"
                            aria-label="Resize sermon video height"
                            data-testid="sermon-media-resize-handle"
                            onPointerDown={handleVideoResizePointerDown}
                            onDoubleClick={handleSnap16By9}
                            title="Drag to resize video · Double-click to fit 16:9"
                            className={`h-2 w-full flex items-center justify-center cursor-row-resize touch-none border-t border-light-border/60 dark:border-dark-border/60 transition-colors shrink-0 group ${
                                isResizingVideo
                                    ? 'bg-primary/25'
                                    : 'bg-light-surface dark:bg-dark-surface hover:bg-primary/15'
                            }`}
                        >
                            <div
                                className={`w-12 h-1 rounded-full transition-colors ${
                                    isResizingVideo
                                        ? 'bg-primary'
                                        : 'bg-light-text-disabled/50 group-hover:bg-primary/80'
                                }`}
                            />
                        </div>
                    )}

                    {/* Left-Panel Studio Tabs (Timestamps · Playlist/Episodes · Transcript · Auto-Detected Scriptures) */}
                    {isLeftPanel && (
                        <SermonStudioTabs
                            sermonMedia={sermonMedia}
                            currentTime={currentTime}
                            localObjectUrl={localObjectUrl}
                            localFileBlob={localFileBlob}
                            onSeekTo={seekTo}
                            onInsertTimestamp={handleInsertTimestamp}
                            onSelectPlaylistItem={handleSelectPlaylistItem}
                            onPlaylistPrev={
                                (sermonMedia.playlistItems?.length || 0) > 1 || sermonMedia.playlistId
                                    ? () => handlePlaylistStep(-1)
                                    : undefined
                            }
                            onPlaylistNext={
                                (sermonMedia.playlistItems?.length || 0) > 1 || sermonMedia.playlistId
                                    ? () => handlePlaylistStep(1)
                                    : undefined
                            }
                        />
                    )}
                </div>
            )}
        </div>
    );
};
