import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
    Clock,
    ListVideo,
    FileText,
    BookOpen,
    Compass,
    Plus,
    Search,
    Sparkles,
    Upload,
    ClipboardPaste,
    Trash2,
    Loader2,
    SkipBack,
    SkipForward,
    Play,
    AlertCircle,
    Captions,
} from 'lucide-react';
import { useNoteStore } from '@/stores/noteStore';
import { useBibleStore } from '@/stores/bibleStore';
import { useUIStore } from '@/stores/uiStore';
import {
    extractNoteTimestamps,
    extractTranscriptScriptures,
    extractUniqueNotePassages,
    formatSermonTimestamp,
    parsePastedTranscriptText,
    parseYouTubeJson3Transcript,
    parseYouTubeXmlTranscript,
    type SermonMediaSource,
    type SermonPlaylistItem,
    type SermonTranscriptData,
    type TranscriptSegment,
} from '@/lib/sermon/sermonMediaUtils';
import {
    fetchAudioBlobSmart,
    fetchYouTubeTranscriptDesktop,
    isTauriDesktop,
} from '@/lib/window/miniWindowService';
import { transcribeAudioWithWhisperTimed } from '@/lib/voice/transcriptionService';

export type StudioTabId = 'timestamps' | 'playlist' | 'transcript' | 'scriptures';

interface SermonStudioTabsProps {
    sermonMedia: SermonMediaSource;
    currentTime: number;
    localObjectUrl: string | null;
    localFileBlob: Blob | null;
    onSeekTo: (seconds: number) => void;
    onInsertTimestamp: () => void;
    onSelectPlaylistItem: (item: SermonPlaylistItem, index: number) => void;
    onPlaylistPrev?: () => void;
    onPlaylistNext?: () => void;
}

export const SermonStudioTabs: React.FC<SermonStudioTabsProps> = ({
    sermonMedia,
    currentTime,
    localObjectUrl,
    localFileBlob,
    onSeekTo,
    onInsertTimestamp,
    onSelectPlaylistItem,
    onPlaylistPrev,
    onPlaylistNext,
}) => {
    const { currentNote } = useNoteStore();
    const { setBibleFocus } = useBibleStore();
    const { activeEditor, openRightSidebar, openScriptureAtlas, showToast } = useUIStore();

    const playlistItems = sermonMedia.playlistItems || [];
    const hasPlaylist = playlistItems.length > 0 || Boolean(sermonMedia.playlistId);

    const [activeTab, setActiveTab] = useState<StudioTabId>(() => (hasPlaylist ? 'playlist' : 'timestamps'));
    const [liveEditorHtml, setLiveEditorHtml] = useState<string | null>(null);
    const [transcriptQuery, setTranscriptQuery] = useState('');
    const [showPasteBox, setShowPasteBox] = useState(false);
    const [pasteDraft, setPasteDraft] = useState('');
    const [isLoadingTranscript, setIsLoadingTranscript] = useState(false);
    const [transcriptStatusMsg, setTranscriptStatusMsg] = useState<string | null>(null);
    const [transcriptProgress, setTranscriptProgress] = useState<number>(0);
    const [transcriptError, setTranscriptError] = useState<string | null>(null);

    const srtInputRef = useRef<HTMLInputElement | null>(null);

    // Derive a stable identity key for the active note+media so slow async transcriptions never clobber another note
    const activeMediaIdentity = `${currentNote?.id || ''}|${sermonMedia.type}|${sermonMedia.videoId || sermonMedia.url || sermonMedia.localPath || sermonMedia.fileName || ''}`;

    // Auto-select Playlist tab when a new playlist/podcast series is attached
    useEffect(() => {
        if (hasPlaylist && activeTab === 'timestamps' && (sermonMedia.playlistItems?.length || 0) > 1) {
            setActiveTab('playlist');
        }
    }, [sermonMedia.playlistId, sermonMedia.playlistItems?.length]);

    // Reset transient UI state when switching notes or media items
    useEffect(() => {
        setTranscriptError(null);
        setTranscriptQuery('');
        setShowPasteBox(false);
        setPasteDraft('');
    }, [activeMediaIdentity]);

    // Live-sync active TipTap HTML (200ms debounce) so new timestamps & scripture citations appear immediately
    useEffect(() => {
        setLiveEditorHtml(null);
        if (!activeEditor || activeEditor.isDestroyed) return;
        let timer: number | null = null;
        const syncNow = () => {
            if (!activeEditor.isDestroyed) {
                setLiveEditorHtml(activeEditor.getHTML());
            }
        };
        const onUpdate = () => {
            if (timer) window.clearTimeout(timer);
            timer = window.setTimeout(syncNow, 200);
        };
        syncNow();
        activeEditor.on('update', onUpdate);
        return () => {
            if (timer) window.clearTimeout(timer);
            activeEditor.off('update', onUpdate);
        };
    }, [activeEditor, currentNote?.id]);

    const effectiveHtml = liveEditorHtml ?? currentNote?.content ?? '';

    const noteTimestamps = useMemo(() => extractNoteTimestamps(effectiveHtml), [effectiveHtml]);

    const transcript: SermonTranscriptData | null = sermonMedia.transcript || null;
    const transcriptSegments = transcript?.segments || [];

    const filteredTranscriptSegments = useMemo(() => {
        const q = transcriptQuery.trim().toLowerCase();
        if (!q) return transcriptSegments;
        return transcriptSegments.filter((seg) => seg.text.toLowerCase().includes(q));
    }, [transcriptSegments, transcriptQuery]);

    const activeSegmentIndex = useMemo(() => {
        if (transcriptSegments.length === 0) return -1;
        let activeIdx = -1;
        for (let i = 0; i < transcriptSegments.length; i++) {
            if (transcriptSegments[i].startSeconds <= currentTime + 0.4) {
                activeIdx = i;
            } else {
                break;
            }
        }
        return activeIdx;
    }, [transcriptSegments, currentTime]);

    const transcriptScriptures = useMemo(
        () => extractTranscriptScriptures(transcriptSegments),
        [transcriptSegments]
    );

    const notePassages = useMemo(() => {
        const parked = Array.isArray(currentNote?.metadata?.parkedVerses)
            ? (currentNote?.metadata?.parkedVerses as string[])
            : [];
        return extractUniqueNotePassages(effectiveHtml, parked);
    }, [effectiveHtml, currentNote?.metadata?.parkedVerses]);

    const totalScripturesCount = transcriptScriptures.length + notePassages.length;

    const saveTranscriptToMedia = (
        nextTranscript: SermonTranscriptData | null,
        expectedIdentity?: string
    ): boolean => {
        const storeNow = useNoteStore.getState();
        const activeNote = storeNow.currentNote;
        const liveMedia = activeNote?.metadata?.sermonMedia as SermonMediaSource | undefined;
        if (!activeNote || !liveMedia) return false;
        const liveIdentity = `${activeNote.id}|${liveMedia.type}|${liveMedia.videoId || liveMedia.url || liveMedia.localPath || liveMedia.fileName || ''}`;
        if (expectedIdentity && liveIdentity !== expectedIdentity) {
            return false;
        }
        storeNow.updateCurrentNoteMetadata({
            sermonMedia: {
                ...liveMedia,
                transcript: nextTranscript,
            },
        });
        return true;
    };

    const handleFetchYouTubeCaptions = async () => {
        if (!sermonMedia.videoId) return;
        const capturedIdentity = activeMediaIdentity;
        setIsLoadingTranscript(true);
        setTranscriptError(null);
        setTranscriptStatusMsg('Fetching YouTube captions...');
        try {
            const raw = await fetchYouTubeTranscriptDesktop(sermonMedia.videoId);
            const segments =
                raw.format === 'json3'
                    ? parseYouTubeJson3Transcript(raw.raw)
                    : parseYouTubeXmlTranscript(raw.raw);
            if (segments.length === 0) {
                throw new Error('Captions were empty. Try pasting the YouTube transcript below.');
            }
            const saved = saveTranscriptToMedia(
                {
                    source: 'youtube',
                    language: raw.language,
                    isAutoGenerated: raw.isAutoGenerated,
                    updatedAt: Date.now(),
                    segments,
                },
                capturedIdentity
            );
            if (saved) {
                showToast(`Loaded ${segments.length} transcript lines from YouTube`, 'success');
            }
        } catch (err: any) {
            const msg = err?.message || 'Could not fetch YouTube captions.';
            setTranscriptError(msg);
            setShowPasteBox(true);
        } finally {
            setIsLoadingTranscript(false);
            setTranscriptStatusMsg(null);
        }
    };

    const handleGenerateOfflineWhisperTranscript = async () => {
        const capturedIdentity = activeMediaIdentity;
        setIsLoadingTranscript(true);
        setTranscriptError(null);
        setTranscriptProgress(2);
        setTranscriptStatusMsg('Loading audio for offline AI...');
        try {
            let blob: Blob | null = null;
            if (sermonMedia.type === 'local-file') {
                if (localFileBlob) {
                    blob = localFileBlob;
                } else if (sermonMedia.localPath && isTauriDesktop()) {
                    const { readFile } = await import('@tauri-apps/plugin-fs');
                    const bytes = await readFile(sermonMedia.localPath);
                    blob = new Blob([bytes]);
                } else if (localObjectUrl) {
                    const res = await fetch(localObjectUrl);
                    if (!res.ok) throw new Error('Could not read local media stream.');
                    blob = await res.blob();
                } else {
                    throw new Error('Re-link the local file first to generate an offline transcript.');
                }
            } else if (sermonMedia.type === 'direct-media' && sermonMedia.url) {
                setTranscriptStatusMsg('Downloading podcast audio...');
                blob = await fetchAudioBlobSmart(sermonMedia.url);
            } else {
                throw new Error('Offline AI transcription works on Local MP4/MP3 files and Podcast episodes.');
            }

            const result = await transcribeAudioWithWhisperTimed(blob, {
                onProgress: (p) => {
                    if (p.message) setTranscriptStatusMsg(p.message);
                    if (typeof p.progress === 'number') setTranscriptProgress(p.progress);
                },
            });

            if (result.segments.length === 0) {
                throw new Error('No speech detected in this audio track.');
            }

            const saved = saveTranscriptToMedia(
                {
                    source: 'whisper',
                    language: 'en',
                    updatedAt: Date.now(),
                    segments: result.segments,
                },
                capturedIdentity
            );
            if (saved) {
                showToast(`Generated ${result.segments.length} timestamped transcript segments offline`, 'success');
            }
        } catch (err: any) {
            const msg = err?.message || 'Offline transcription failed.';
            setTranscriptError(msg);
        } finally {
            setIsLoadingTranscript(false);
            setTranscriptStatusMsg(null);
            setTranscriptProgress(0);
        }
    };

    const handleApplyPastedTranscript = () => {
        const parsed = parsePastedTranscriptText(pasteDraft);
        if (parsed.segments.length === 0) {
            setTranscriptError('Paste YouTube transcript lines, .SRT/.VTT captions, or plain sermon text.');
            return;
        }
        saveTranscriptToMedia({
            source: parsed.format,
            updatedAt: Date.now(),
            segments: parsed.segments,
        });
        setPasteDraft('');
        setShowPasteBox(false);
        setTranscriptError(null);
        showToast(`Imported ${parsed.segments.length} transcript lines`, 'success');
    };

    const handleUploadSrtFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        try {
            const text = await file.text();
            const parsed = parsePastedTranscriptText(text);
            if (parsed.segments.length === 0) {
                setTranscriptError('Could not find any readable caption lines in that file.');
                return;
            }
            saveTranscriptToMedia({
                source: parsed.format,
                updatedAt: Date.now(),
                segments: parsed.segments,
            });
            setShowPasteBox(false);
            setTranscriptError(null);
            showToast(`Loaded ${parsed.segments.length} lines from ${file.name}`, 'success');
        } catch {
            setTranscriptError('Failed to read caption file.');
        } finally {
            e.target.value = '';
        }
    };

    const handleInsertTranscriptQuote = (seg: TranscriptSegment) => {
        if (!activeEditor || activeEditor.isDestroyed) {
            showToast('Open a note to insert quote', 'info');
            return;
        }
        const sec = Math.max(0, Math.floor(seg.startSeconds));
        activeEditor
            .chain()
            .focus()
            .insertSermonTimestamp(sec)
            .insertContent(`“${seg.text}” `)
            .run();
        showToast(`Inserted quote at ${formatSermonTimestamp(sec)}`, 'success');
    };

    const handleOpenInBible = (book: string, chapter: number, verse?: number | null) => {
        setBibleFocus({ book, chapter, verse: verse || 1 });
        openRightSidebar('bible');
    };

    const handleOpenInAtlas = (book: string, chapter: number, verse?: number | null) => {
        openScriptureAtlas({ book, chapter, verse: verse || 1 });
    };

    const handleInsertReferenceIntoNote = (label: string, startSeconds?: number) => {
        if (!activeEditor || activeEditor.isDestroyed) {
            showToast('Open a note to insert reference', 'info');
            return;
        }
        const chain = activeEditor.chain().focus();
        if (typeof startSeconds === 'number') {
            chain.insertSermonTimestamp(Math.max(0, Math.floor(startSeconds)));
        }
        chain.insertContent(`${label} `).run();
        showToast(`Inserted ${label}`, 'info');
    };

    const canWhisperTranscribe = sermonMedia.type === 'local-file' || sermonMedia.type === 'direct-media';
    const isYouTube = sermonMedia.type === 'youtube' && Boolean(sermonMedia.videoId);

    const tabs: Array<{ id: StudioTabId; label: string; icon: React.ComponentType<any>; count: number }> = [
        { id: 'timestamps', label: 'Times', icon: Clock, count: noteTimestamps.length },
        { id: 'playlist', label: 'Series', icon: ListVideo, count: playlistItems.length },
        { id: 'transcript', label: 'Script', icon: FileText, count: transcriptSegments.length },
        { id: 'scriptures', label: 'Verses', icon: BookOpen, count: totalScripturesCount },
    ];

    return (
        <div
            data-testid="sermon-studio-tabs"
            className="flex-1 min-h-0 flex flex-col bg-light-surface dark:bg-dark-surface overflow-hidden"
        >
            <input
                ref={srtInputRef}
                type="file"
                accept=".srt,.vtt,.txt"
                className="hidden"
                onChange={handleUploadSrtFile}
            />

            {/* 4-Tab Navigation Strip */}
            <div
                role="tablist"
                aria-label="Watch and Study Companion Tabs"
                className="grid grid-cols-4 border-b border-light-border dark:border-dark-border bg-light-background/70 dark:bg-dark-background/70 shrink-0"
            >
                {tabs.map((tab) => {
                    const Icon = tab.icon;
                    const isActive = activeTab === tab.id;
                    return (
                        <button
                            key={tab.id}
                            role="tab"
                            aria-selected={isActive}
                            data-testid={`studio-tab-${tab.id}`}
                            type="button"
                            onClick={() => setActiveTab(tab.id)}
                            className={`flex items-center justify-center gap-1 py-2 px-1 text-[10px] font-black uppercase tracking-wider border-b-2 transition-colors cursor-pointer ${
                                isActive
                                    ? 'border-primary text-primary bg-primary/5'
                                    : 'border-transparent text-light-text-secondary dark:text-dark-text-secondary hover:text-light-text-primary dark:hover:text-dark-text-primary'
                            }`}
                        >
                            <Icon size={11} className="shrink-0" />
                            <span className="truncate">{tab.label}</span>
                            {tab.count > 0 && (
                                <span
                                    className={`px-1 py-0.2 rounded-full text-[9px] font-mono leading-tight ${
                                        isActive
                                            ? 'bg-primary text-[#121212]'
                                            : 'bg-light-border/70 dark:bg-dark-border/70 text-light-text-secondary dark:text-dark-text-secondary'
                                    }`}
                                >
                                    {tab.count}
                                </span>
                            )}
                        </button>
                    );
                })}
            </div>

            {/* Tab Content Area */}
            <div className="flex-1 min-h-0 overflow-y-auto p-2.5 space-y-2">
                {/* 1. TIMESTAMPS TAB */}
                {activeTab === 'timestamps' && (
                    <div data-testid="studio-panel-timestamps" className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                            <span className="text-[10px] font-black uppercase tracking-wider opacity-60">
                                Timestamps in Note ({noteTimestamps.length})
                            </span>
                            <button
                                type="button"
                                onClick={onInsertTimestamp}
                                className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-amber-500/15 hover:bg-amber-500/25 text-amber-700 dark:text-amber-300 text-[10px] font-black uppercase tracking-wider cursor-pointer"
                            >
                                <Plus size={11} />
                                <span>Mark {formatSermonTimestamp(currentTime)}</span>
                            </button>
                        </div>

                        {noteTimestamps.length === 0 ? (
                            <div className="p-3 rounded-xl border border-dashed border-light-border dark:border-dark-border text-center space-y-1.5">
                                <p className="text-xs font-bold opacity-80">No timestamps marked yet</p>
                                <p className="text-[11px] opacity-60 leading-relaxed">
                                    Press <kbd className="px-1 py-0.5 rounded bg-light-background dark:bg-dark-background font-mono text-[10px]">Alt+T</kbd> while writing or click <strong>Mark</strong> above to pin clickable moments here.
                                </p>
                            </div>
                        ) : (
                            <div className="space-y-1.5">
                                {noteTimestamps.map((ts) => (
                                    <button
                                        key={ts.id}
                                        type="button"
                                        data-testid="studio-timestamp-item"
                                        onClick={() => onSeekTo(ts.seconds)}
                                        className="w-full text-left p-2 rounded-lg bg-light-background dark:bg-dark-background hover:border-primary/50 border border-light-border/70 dark:border-dark-border/70 transition-colors flex items-start gap-2 cursor-pointer group"
                                    >
                                        <span className="px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-700 dark:text-amber-300 font-mono text-[10px] font-bold shrink-0 mt-0.5">
                                            {ts.label}
                                        </span>
                                        <span className="text-[11px] leading-snug text-light-text-primary dark:text-dark-text-primary line-clamp-2 group-hover:text-primary transition-colors">
                                            {ts.snippet}
                                        </span>
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>
                )}

                {/* 2. PLAYLIST / EPISODES TAB */}
                {activeTab === 'playlist' && (
                    <div data-testid="studio-panel-playlist" className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                            <span className="text-[10px] font-black uppercase tracking-wider opacity-60 truncate">
                                {sermonMedia.playlistTitle || (sermonMedia.playlistId ? 'YouTube Playlist' : 'Series & Episodes')}
                            </span>
                            {(onPlaylistPrev || onPlaylistNext) && hasPlaylist && (
                                <div className="flex items-center gap-1 shrink-0">
                                    {onPlaylistPrev && (
                                        <button
                                            type="button"
                                            data-testid="studio-playlist-prev-btn"
                                            onClick={onPlaylistPrev}
                                            className="p-1 rounded border border-light-border dark:border-dark-border hover:border-primary hover:text-primary cursor-pointer"
                                            title="Previous video / episode"
                                        >
                                            <SkipBack size={11} />
                                        </button>
                                    )}
                                    {onPlaylistNext && (
                                        <button
                                            type="button"
                                            data-testid="studio-playlist-next-btn"
                                            onClick={onPlaylistNext}
                                            className="p-1 rounded border border-light-border dark:border-dark-border hover:border-primary hover:text-primary cursor-pointer"
                                            title="Next video / episode"
                                        >
                                            <SkipForward size={11} />
                                        </button>
                                    )}
                                </div>
                            )}
                        </div>

                        {playlistItems.length === 0 ? (
                            <div className="p-3 rounded-xl border border-dashed border-light-border dark:border-dark-border text-center space-y-1.5">
                                <p className="text-xs font-bold opacity-80">
                                    {sermonMedia.playlistId
                                        ? 'YouTube playlist playing via native player'
                                        : 'No playlist or podcast series loaded'}
                                </p>
                                <p className="text-[11px] opacity-60 leading-relaxed">
                                    {sermonMedia.playlistId
                                        ? 'Use Prev/Next above or the YouTube playlist drawer inside the video player to switch tracks.'
                                        : 'Paste a YouTube playlist URL (?list=...), Apple Podcasts link, or Podcast RSS feed to browse every episode here.'}
                                </p>
                            </div>
                        ) : (
                            <div className="space-y-1">
                                {playlistItems.map((item, idx) => {
                                    const isCurrent =
                                        (item.videoId && sermonMedia.videoId && item.videoId === sermonMedia.videoId) ||
                                        (item.audioUrl && item.audioUrl === sermonMedia.url) ||
                                        (!sermonMedia.videoId && (sermonMedia.playlistIndex ?? 0) === idx) ||
                                        sermonMedia.playlistIndex === idx;
                                    return (
                                        <button
                                            key={item.id || `${idx}`}
                                            type="button"
                                            data-testid="studio-playlist-item"
                                            onClick={() => onSelectPlaylistItem(item, idx)}
                                            className={`w-full text-left px-2.5 py-2 rounded-lg border text-xs transition-colors flex items-center justify-between gap-2 cursor-pointer ${
                                                isCurrent
                                                    ? 'bg-primary/10 border-primary/40 text-primary font-bold'
                                                    : 'bg-light-background dark:bg-dark-background border-light-border/60 dark:border-dark-border/60 hover:border-primary/40'
                                            }`}
                                        >
                                            <div className="flex items-center gap-2 min-w-0">
                                                <span className="text-[10px] font-mono opacity-60 shrink-0 w-4 text-right">
                                                    {isCurrent ? <Play size={10} className="inline fill-current" /> : `${idx + 1}.`}
                                                </span>
                                                <span className="truncate text-[11px]">{item.title}</span>
                                            </div>
                                            {item.duration && (
                                                <span className="text-[10px] font-mono opacity-60 shrink-0">
                                                    {item.duration}
                                                </span>
                                            )}
                                        </button>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                )}

                {/* 3. TRANSCRIPT TAB */}
                {activeTab === 'transcript' && (
                    <div data-testid="studio-panel-transcript" className="space-y-2">
                        {/* Action Bar */}
                        <div className="flex flex-wrap items-center gap-1.5">
                            {isYouTube && isTauriDesktop() && (
                                <button
                                    type="button"
                                    disabled={isLoadingTranscript}
                                    data-testid="studio-fetch-yt-captions-btn"
                                    onClick={() => void handleFetchYouTubeCaptions()}
                                    className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-primary text-[#121212] text-[10px] font-black uppercase tracking-wider hover:opacity-90 disabled:opacity-50 cursor-pointer"
                                >
                                    {isLoadingTranscript ? <Loader2 size={11} className="animate-spin" /> : <Captions size={11} />}
                                    <span>Fetch Captions</span>
                                </button>
                            )}
                            {canWhisperTranscribe && (
                                <button
                                    type="button"
                                    disabled={isLoadingTranscript}
                                    data-testid="studio-whisper-transcribe-btn"
                                    onClick={() => void handleGenerateOfflineWhisperTranscript()}
                                    className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-primary text-[#121212] text-[10px] font-black uppercase tracking-wider hover:opacity-90 disabled:opacity-50 cursor-pointer"
                                >
                                    {isLoadingTranscript ? <Loader2 size={11} className="animate-spin" /> : <Sparkles size={11} />}
                                    <span>AI Transcribe</span>
                                </button>
                            )}
                            <button
                                type="button"
                                data-testid="studio-paste-transcript-toggle-btn"
                                onClick={() => setShowPasteBox((v) => !v)}
                                className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-light-border dark:border-dark-border hover:border-primary hover:text-primary text-[10px] font-bold uppercase tracking-wider cursor-pointer"
                            >
                                <ClipboardPaste size={11} />
                                <span>Paste</span>
                            </button>
                            <button
                                type="button"
                                data-testid="studio-upload-srt-btn"
                                onClick={() => srtInputRef.current?.click()}
                                className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-light-border dark:border-dark-border hover:border-primary hover:text-primary text-[10px] font-bold uppercase tracking-wider cursor-pointer"
                                title="Import .SRT, .VTT, or .TXT transcript"
                            >
                                <Upload size={11} />
                                <span>.SRT/.VTT</span>
                            </button>
                            {transcript && (
                                <button
                                    type="button"
                                    onClick={() => saveTranscriptToMedia(null)}
                                    className="ml-auto p-1 rounded hover:bg-red-500/15 text-light-text-secondary hover:text-red-500 cursor-pointer"
                                    title="Clear transcript"
                                >
                                    <Trash2 size={11} />
                                </button>
                            )}
                        </div>

                        {/* Loading Progress */}
                        {isLoadingTranscript && (
                            <div className="p-2.5 rounded-lg bg-primary/10 border border-primary/25 space-y-1.5">
                                <div className="flex items-center justify-between text-[11px] font-bold text-primary">
                                    <span className="truncate">{transcriptStatusMsg || 'Processing transcript...'}</span>
                                    {transcriptProgress > 0 && <span className="font-mono">{transcriptProgress}%</span>}
                                </div>
                                {transcriptProgress > 0 && (
                                    <div className="w-full h-1.5 rounded-full bg-light-border dark:bg-dark-border overflow-hidden">
                                        <div
                                            className="h-full bg-primary transition-all duration-300"
                                            style={{ width: `${Math.min(100, transcriptProgress)}%` }}
                                        />
                                    </div>
                                )}
                            </div>
                        )}

                        {transcriptError && (
                            <div className="p-2 rounded-lg bg-amber-500/10 border border-amber-500/30 text-[11px] text-amber-700 dark:text-amber-300 flex items-start gap-1.5">
                                <AlertCircle size={13} className="shrink-0 mt-0.5" />
                                <span>{transcriptError}</span>
                            </div>
                        )}

                        {/* Collapsible Paste Transcript Box */}
                        {showPasteBox && (
                            <div className="p-2.5 rounded-xl bg-light-background dark:bg-dark-background border border-primary/30 space-y-2">
                                <p className="text-[10px] opacity-75 leading-relaxed">
                                    Paste YouTube&apos;s <strong>Show transcript</strong> text (e.g. <code>0:14 ...</code>), <code>.SRT/.VTT</code> captions, or any sermon text — timestamps &amp; Bible verses are auto-detected!
                                </p>
                                <textarea
                                    data-testid="studio-paste-transcript-textarea"
                                    value={pasteDraft}
                                    onChange={(e) => setPasteDraft(e.target.value)}
                                    rows={4}
                                    placeholder={"0:14\nTurn with me to Romans 8:28...\n1:05\nAnd also look at Ephesians 2:8-9."}
                                    className="w-full p-2 rounded-lg text-xs bg-light-surface dark:bg-dark-surface border border-light-border dark:border-dark-border focus:outline-none focus:border-primary resize-y"
                                />
                                <div className="flex items-center justify-end gap-1.5">
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setShowPasteBox(false);
                                            setPasteDraft('');
                                        }}
                                        className="px-2.5 py-1 rounded-md text-[10px] font-bold opacity-70 hover:opacity-100 cursor-pointer"
                                    >
                                        Cancel
                                    </button>
                                    <button
                                        type="button"
                                        data-testid="studio-apply-pasted-transcript-btn"
                                        onClick={handleApplyPastedTranscript}
                                        className="px-3 py-1 rounded-md bg-primary text-[#121212] text-[10px] font-black uppercase tracking-wider cursor-pointer"
                                    >
                                        Load Transcript
                                    </button>
                                </div>
                            </div>
                        )}

                        {/* Search + Loaded Transcript Lines */}
                        {transcriptSegments.length > 0 ? (
                            <>
                                <div className="relative">
                                    <Search size={12} className="absolute left-2.5 top-1/2 -translate-y-1/2 opacity-50" />
                                    <input
                                        type="text"
                                        data-testid="studio-transcript-search"
                                        value={transcriptQuery}
                                        onChange={(e) => setTranscriptQuery(e.target.value)}
                                        placeholder={`Search ${transcriptSegments.length} lines...`}
                                        className="w-full pl-7 pr-2.5 py-1.5 text-[11px] rounded-lg bg-light-background dark:bg-dark-background border border-light-border dark:border-dark-border focus:outline-none focus:border-primary"
                                    />
                                </div>
                                <div className="space-y-1">
                                    {filteredTranscriptSegments.map((seg, idx) => {
                                        const isActiveLine = !transcriptQuery && idx === activeSegmentIndex;
                                        return (
                                            <div
                                                key={`${seg.startSeconds}-${idx}`}
                                                data-testid="studio-transcript-line"
                                                className={`p-2 rounded-lg border text-[11px] leading-relaxed transition-colors group ${
                                                    isActiveLine
                                                        ? 'bg-primary/10 border-primary/40'
                                                        : 'bg-light-background dark:bg-dark-background border-light-border/60 dark:border-dark-border/60 hover:border-primary/40'
                                                }`}
                                            >
                                                <div className="flex items-start justify-between gap-2">
                                                    <button
                                                        type="button"
                                                        onClick={() => onSeekTo(seg.startSeconds)}
                                                        className="text-left flex items-start gap-1.5 flex-1 min-w-0 cursor-pointer"
                                                    >
                                                        <span className="px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-700 dark:text-amber-300 font-mono text-[10px] font-bold shrink-0 mt-0.5">
                                                            {formatSermonTimestamp(seg.startSeconds)}
                                                        </span>
                                                        <span className="text-light-text-primary dark:text-dark-text-primary">
                                                            {seg.text}
                                                        </span>
                                                    </button>
                                                    <button
                                                        type="button"
                                                        data-testid="studio-transcript-insert-btn"
                                                        onClick={() => handleInsertTranscriptQuote(seg)}
                                                        className="opacity-0 group-hover:opacity-100 focus:opacity-100 px-1.5 py-0.5 rounded bg-primary/15 text-primary text-[9px] font-black uppercase tracking-wider shrink-0 cursor-pointer transition-opacity"
                                                        title="Insert quote & timestamp into note"
                                                    >
                                                        Insert
                                                    </button>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            </>
                        ) : (
                            !showPasteBox && (
                                <div className="p-3 rounded-xl border border-dashed border-light-border dark:border-dark-border text-center space-y-1.5">
                                    <p className="text-xs font-bold opacity-80">No transcript loaded yet</p>
                                    <p className="text-[11px] opacity-60 leading-relaxed">
                                        {canWhisperTranscribe
                                            ? 'Click AI Transcribe above to generate a clickable timestamped transcript completely offline using Whisper, or import an .SRT/.VTT file.'
                                            : isYouTube && isTauriDesktop()
                                                ? 'Click Fetch Captions to pull YouTube captions automatically, or Paste YouTube’s transcript / upload .SRT.'
                                                : 'Click Paste to drop in YouTube’s “Show transcript” text or upload an .SRT/.VTT file — Parchments automatically parses timestamps & Bible verses!'}
                                    </p>
                                </div>
                            )
                        )}
                    </div>
                )}

                {/* 4. SCRIPTURES TAB (Transcript + Note Auto-Detected Verses) */}
                {activeTab === 'scriptures' && (
                    <div data-testid="studio-panel-scriptures" className="space-y-3">
                        {/* Section A: Auto-detected from Transcript */}
                        <div className="space-y-1.5">
                            <span className="text-[10px] font-black uppercase tracking-wider opacity-60 block">
                                Detected in Transcript ({transcriptScriptures.length})
                            </span>
                            {transcriptScriptures.length === 0 ? (
                                <p className="text-[11px] opacity-60 px-1">
                                    {transcriptSegments.length > 0
                                        ? 'No Bible verse citations were found in this transcript.'
                                        : 'Load or generate a transcript in the Script tab to auto-detect every Bible passage cited by the speaker.'}
                                </p>
                            ) : (
                                <div className="space-y-1.5">
                                    {transcriptScriptures.map((hit) => (
                                        <div
                                            key={hit.key}
                                            data-testid="studio-transcript-scripture-item"
                                            className="p-2 rounded-lg bg-light-background dark:bg-dark-background border border-light-border/70 dark:border-dark-border/70 space-y-1.5"
                                        >
                                            <div className="flex items-center justify-between gap-2">
                                                <div className="flex items-center gap-1.5 min-w-0">
                                                    <button
                                                        type="button"
                                                        onClick={() => onSeekTo(hit.startSeconds)}
                                                        className="px-1.5 py-0.5 rounded bg-amber-500/15 hover:bg-amber-500/25 text-amber-700 dark:text-amber-300 font-mono text-[10px] font-bold shrink-0 cursor-pointer"
                                                        title={`Jump media to ${hit.timestampLabel}`}
                                                    >
                                                        {hit.timestampLabel}
                                                    </button>
                                                    <span className="text-xs font-extrabold text-primary truncate">
                                                        {hit.label}
                                                    </span>
                                                </div>
                                                <div className="flex items-center gap-1 shrink-0">
                                                    <button
                                                        type="button"
                                                        onClick={() => handleOpenInBible(hit.book, hit.chapter, hit.verse)}
                                                        className="p-1 rounded hover:bg-primary/15 text-light-text-secondary hover:text-primary cursor-pointer"
                                                        title={`Read ${hit.label} in Bible`}
                                                    >
                                                        <BookOpen size={12} />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleOpenInAtlas(hit.book, hit.chapter, hit.verse)}
                                                        className="p-1 rounded hover:bg-primary/15 text-light-text-secondary hover:text-primary cursor-pointer"
                                                        title={`Explore ${hit.label} in Scripture Atlas`}
                                                    >
                                                        <Compass size={12} />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleInsertReferenceIntoNote(hit.label, hit.startSeconds)}
                                                        className="p-1 rounded hover:bg-primary/15 text-light-text-secondary hover:text-primary cursor-pointer"
                                                        title={`Insert ${hit.label} + timestamp into note`}
                                                    >
                                                        <Plus size={12} />
                                                    </button>
                                                </div>
                                            </div>
                                            <p className="text-[11px] opacity-70 line-clamp-2 leading-snug">
                                                “{hit.snippet}”
                                            </p>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>

                        {/* Section B: Passages in Your Current Note */}
                        <div className="space-y-1.5 pt-1 border-t border-light-border/60 dark:border-dark-border/60">
                            <span className="text-[10px] font-black uppercase tracking-wider opacity-60 block">
                                Cited in Your Note ({notePassages.length})
                            </span>
                            {notePassages.length === 0 ? (
                                <p className="text-[11px] opacity-60 px-1">
                                    Type any scripture reference in your note (e.g. John 3:16) and it appears here live.
                                </p>
                            ) : (
                                <div className="flex flex-wrap gap-1.5">
                                    {notePassages.map((p) => (
                                        <div
                                            key={p.key}
                                            data-testid="studio-note-scripture-chip"
                                            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-light-background dark:bg-dark-background border border-light-border dark:border-dark-border text-[11px] font-bold"
                                        >
                                            <button
                                                type="button"
                                                onClick={() => handleOpenInBible(p.book, p.chapter, p.verse)}
                                                className="hover:text-primary cursor-pointer"
                                                title={`Open ${p.label} in Bible`}
                                            >
                                                {p.label}
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => handleOpenInAtlas(p.book, p.chapter, p.verse)}
                                                className="opacity-60 hover:opacity-100 hover:text-primary cursor-pointer"
                                                title={`Open ${p.label} in Scripture Atlas`}
                                            >
                                                <Compass size={11} />
                                            </button>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};
