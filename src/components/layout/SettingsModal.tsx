import React, { useState, useEffect } from 'react';
import { useUIStore } from '@/stores/uiStore';
import { useBibleStore } from '@/stores/bibleStore';
import { motion, AnimatePresence } from 'framer-motion';
import {
    X,
    Palette,
    BookOpen,
    Edit3,
    Database,
    Upload,
    Download,
    CheckCircle2,
    Trash2,
    AlertTriangle,
    Search,
    Shield,
    Zap,
    Share2,
    Info,
    Copy,
    Check,
    Cpu,
    Globe,
    RefreshCw,
    ChevronDown,
    ChevronUp,
    FileArchive,
    Type,
    Cloud,
    ShieldCheck,
    Volume2
} from 'lucide-react';
import { AudioSettingsTab } from '@/components/audio/AudioSettingsTab';
import CircularProgress from '@mui/material/CircularProgress';
import { db, dbHelpers } from '@/lib/db';
import { saveAs } from 'file-saver';
import { AlertModal } from '@/components/ui/AlertModal';
import { ConfirmModal } from '@/components/ui/ConfirmModal';
import type { BibleVersion } from '@/types/database';
import { useLiveQuery } from 'dexie-react-hooks';
import { bibleDownloadService, type CatalogBibleVersion } from '@/lib/bible/BibleDownloadService';
import {
    fetchHelloAOTranslations,
    downloadHelloAOTranslation,
    type HelloAOTranslation
} from '@/lib/bible/helloaoService';
import {
    FEATURED_YOUVERSION_ENGLISH,
    fetchYouVersionCatalog,
    type OnlineBibleMeta,
} from '@/lib/bible/youversionService';
import { resolveBibleCopyright } from '@/lib/bible/bibleCopyrights';
import { extractXmlMetadata } from '@/lib/bible/bibleXmlParser';
import { SANCTUARY_THEMES } from '@/lib/theme/sanctuaryThemes';

import { useSyncStore } from '@/stores/syncStore';
import { useNoteStore } from '@/stores/noteStore';
import { APP_VERSION } from '@/lib/version';
import { checkAppVersion } from '@/hooks/useVersionCheck';
import { getSystemEngineInfo, type NativeSystemEngineInfo } from '@/lib/bridge/searchBridge';



interface SettingsModalProps {
    isOpen: boolean;
    onClose: () => void;
}

const TABS = [
    { id: 'appearance', label: 'Appearance', icon: Palette },
    { id: 'bible', label: 'Bible Versions', icon: BookOpen },
    { id: 'audio', label: 'Audio & Voices', icon: Volume2 },
    { id: 'editor', label: 'Editor', icon: Edit3 },
    { id: 'storage', label: 'Data & Storage', icon: Database },
    { id: 'support', label: 'Support & About', icon: Info },
];

export const SettingsModal: React.FC<SettingsModalProps> = ({ isOpen, onClose }) => {
    const settings = useUIStore();
    const isTauri = typeof window !== 'undefined' && (!!(window as any).__TAURI__ || !!(window as any).__TAURI_INTERNALS__);
    const [updateChecking, setUpdateChecking] = useState(false);
    const [updateStatus, setUpdateStatus] = useState<string | null>(null);

    const handleCheckForUpdates = async () => {
        setUpdateChecking(true);
        setUpdateStatus("Checking for updates...");
        try {
            if (isTauri) {
                try {
                    const { check } = await import('@tauri-apps/plugin-updater');
                    const { relaunch } = await import('@tauri-apps/plugin-process');
                    
                    const update = await check();
                    if (update) {
                        setUpdateStatus(`Downloading version v${update.version}...`);
                        await update.downloadAndInstall();
                        setUpdateStatus("Relaunching...");
                        await relaunch();
                        return;
                    }
                } catch (tauriErr) {
                    console.warn('[Updater] Tauri native updater fallback to universal check:', tauriErr);
                }
            }
            await checkAppVersion(true);
            setUpdateStatus(null);
        } catch (err: any) {
            console.error('Failed to check/install updates:', err);
            setUpdateStatus(`Error: ${err.message || err}`);
            settings.showToast(`Update check failed: ${err.message || err}`, "error");
        } finally {
            setUpdateChecking(false);
        }
    };
    const {
        mainVersion,
        setMainVersion,
        verseHoverPreviews,
        toggleVerseHoverPreviews,
        enabledOnlineVersions,
        enableOnlineVersion,
        disableOnlineVersion,
    } = useBibleStore();

    const { deviceName, updateDeviceName } = useSyncStore();
    const { updateSettings, settingsTab } = settings;
    const [activeTab, setActiveTab] = useState<string>(settingsTab || 'appearance');

    useEffect(() => {
        if (settingsTab) {
            setActiveTab(settingsTab);
        }
    }, [settingsTab, isOpen]);



    // Bible State
    const [importingState, setImportingState] = useState<{ status: string, progress: number } | null>(null);
    const [catalog, setCatalog] = useState<CatalogBibleVersion[]>([]);
    const [selectedCatalogId, setSelectedCatalogId] = useState<string>('');
    const [isFetchingCatalog, setIsFetchingCatalog] = useState(false);
    const bibleVersions = useLiveQuery(() => db.bibleVersions.toArray()) || [];
    const installedVersions = bibleVersions.filter((v: BibleVersion) => v.isDownloaded);
    const [bibleSearchQuery, setBibleSearchQuery] = useState('');

    // HelloAO 1,500+ Online Free Translations Browser state
    const [helloaoTranslations, setHelloaoTranslations] = useState<HelloAOTranslation[]>([]);
    const [isFetchingHelloAO, setIsFetchingHelloAO] = useState(false);
    const [helloaoError, setHelloaoError] = useState<string | null>(null);
    const [helloaoSearch, setHelloaoSearch] = useState('');
    const [helloaoLanguage, setHelloaoLanguage] = useState('all');
    const [helloaoVisibleCount, setHelloaoVisibleCount] = useState(25);
    const [downloadingHelloAOId, setDownloadingHelloAOId] = useState<string | null>(null);

    // YouVersion Online Licensed Translations Directory state
    const [yvCatalogLang, setYvCatalogLang] = useState('en');
    const [yvCatalogItems, setYvCatalogItems] = useState<OnlineBibleMeta[]>([]);
    const [yvCatalogSearch, setYvCatalogSearch] = useState('');
    const [yvCatalogExpanded, setYvCatalogExpanded] = useState(false);
    const [isFetchingYvCatalog, setIsFetchingYvCatalog] = useState(false);
    const [yvCatalogError, setYvCatalogError] = useState<string | null>(null);
    const [yvCatalogTotal, setYvCatalogTotal] = useState<number>(0);

    const loadYouVersionDirectory = async (lang: string) => {
        setIsFetchingYvCatalog(true);
        setYvCatalogError(null);
        try {
            const res = await fetchYouVersionCatalog(lang);
            setYvCatalogItems(res.items);
            setYvCatalogTotal(res.totalSize);
            if (res.error) setYvCatalogError(res.error);
        } finally {
            setIsFetchingYvCatalog(false);
        }
    };

    // Manual Custom Bible Import options
    const [customImportName, setCustomImportName] = useState('');
    const [customImportAbbrev, setCustomImportAbbrev] = useState('');
    const [showImportGuide, setShowImportGuide] = useState(false);

    // Feedback State
    const { currentNote } = useNoteStore();
    const [feedbackType, setFeedbackType] = useState<'bug' | 'suggestion' | 'question' | 'praise'>('bug');
    const [feedbackMessage, setFeedbackMessage] = useState('');
    const [userName, setUserName] = useState('');
    const [userEmail, setUserEmail] = useState('');
    const [bugSeverity, setBugSeverity] = useState<'minor' | 'major' | 'critical'>('major');
    const [bugFrequency, setBugFrequency] = useState<'one_off' | 'intermittent' | 'constant'>('intermittent');
    const [capturedErrors, setCapturedErrors] = useState<string[]>([]);
    const [includeDiagnostics, setIncludeDiagnostics] = useState(true);
    const [showDiagnosticPreview, setShowDiagnosticPreview] = useState(false);
    const [isCopying, setIsCopying] = useState(false);
    const [diagnosticData, setDiagnosticData] = useState<any>(null);
    const [engineInfo, setEngineInfo] = useState<NativeSystemEngineInfo | null>(null);

    // Auto-populate Name & Email from local IndexedDB profile if available
    useEffect(() => {
        const loadUserProfile = async () => {
            try {
                const firstUser = await db.users.toCollection().first();
                if (firstUser) {
                    if (firstUser.fullName) setUserName(firstUser.fullName);
                    if (firstUser.email) setUserEmail(firstUser.email);
                }
            } catch (err) {
                console.error('Failed to load user profile for feedback:', err);
            }
        };
        loadUserProfile();
    }, []);

    // Session console error listener
    useEffect(() => {
        const handleError = (event: ErrorEvent) => {
            const errStr = `${event.message} at ${event.filename}:${event.lineno}:${event.colno}\nStack: ${event.error?.stack || 'No Stack'}`;
            setCapturedErrors(prev => [...prev.slice(-9), errStr]);
        };

        const handleRejection = (event: PromiseRejectionEvent) => {
            const errStr = `Unhandled Promise Rejection: ${event.reason}`;
            setCapturedErrors(prev => [...prev.slice(-9), errStr]);
        };

        window.addEventListener('error', handleError);
        window.addEventListener('unhandledrejection', handleRejection);
        return () => {
            window.removeEventListener('error', handleError);
            window.removeEventListener('unhandledrejection', handleRejection);
        };
    }, []);

    // Privacy-safe HTML structural tag redactor
    const redactHTML = (html: string) => {
        return html.replace(/(>)([^<]+)(<)/g, (_match, p1, p2, p3) => {
            const redacted = p2.replace(/[a-zA-Z0-9]/g, 'x');
            return p1 + redacted + p3;
        });
    };

    // Gather diagnostics dynamically when Support tab is loaded
    useEffect(() => {
        if (activeTab === 'support') {
            const getStats = async () => {
                try {
                    const noteCount = await db.notes.count();
                    const folderCount = await db.folders.count();
                    const bibleCount = installedVersions.length;
                    const bibleList = installedVersions.map(v => v.abbreviation).join(', ') || 'None';
                    
                    let storageUsed = 'Unknown';
                    if (navigator.storage && navigator.storage.estimate) {
                        const estimate = await navigator.storage.estimate();
                        if (estimate.usage !== undefined) {
                            storageUsed = `${(estimate.usage / (1024 * 1024)).toFixed(2)} MB`;
                        }
                    }

                    const isTauri = !!(window as any).__TAURI__;
                    let engine = null;
                    try {
                        engine = await getSystemEngineInfo();
                        setEngineInfo(engine);
                    } catch {
                        // fallback
                    }
                    const platformName = isTauri 
                        ? 'Tauri Desktop App' 
                        : `Web Browser (${navigator.userAgent.includes('Chrome') ? 'Chrome' : navigator.userAgent.includes('Firefox') ? 'Firefox' : navigator.userAgent.includes('Safari') ? 'Safari' : 'Unknown Browser'} / ${navigator.platform})`;

                    setDiagnosticData({
                        appVersion: APP_VERSION,
                        platform: platformName,
                        engine: engine ? `${engine.engine} (${engine.os} ${engine.arch}, ${engine.cpu_cores} threads, edition ${engine.edition})` : 'Universal Web Engine (Web Worker / Dexie)',
                        user: {
                            name: userName || 'Anonymous',
                            email: userEmail || 'Anonymous'
                        },
                        bugMetrics: feedbackType === 'bug' ? { severity: bugSeverity, frequency: bugFrequency } : undefined,
                        database: {
                            notes: noteCount,
                            folders: folderCount,
                            installedBibles: `${bibleCount} (${bibleList})`
                        },
                        storage: {
                            estimatedUsage: storageUsed
                        },
                        settings: {
                            theme: settings.theme,
                            density: settings.density,
                            preferredBible: mainVersion,
                            highAccuracyTranscription: settings.highAccuracyTranscription
                        },
                        activeNoteStructure: currentNote ? redactHTML(currentNote.content) : undefined,
                        runtimeErrors: capturedErrors.length > 0 ? capturedErrors : undefined
                    });
                } catch (error) {
                    console.error('Failed to gather diagnostics:', error);
                }
            };
            getStats();
        }
    }, [activeTab, installedVersions.length, mainVersion, settings.theme, settings.density, settings.highAccuracyTranscription, userName, userEmail, bugSeverity, bugFrequency, capturedErrors.length, currentNote]);

    const handleSendEmail = () => {
        if (!feedbackMessage.trim()) {
            settings.showToast('Please type a message first.', 'info');
            return;
        }

        const email = 'patrickudo2004@gmail.com';
        const subject = `Parchments Feedback [${feedbackType.toUpperCase()}]`;
        
        let body = `### User Information\n`;
        body += `*   **Name:** ${userName || 'Anonymous'}\n`;
        body += `*   **Email:** ${userEmail || 'Anonymous'}\n\n`;

        body += `### User Message\n\n${feedbackMessage}\n\n`;

        if (feedbackType === 'bug') {
            body += `### Bug Severity & Frequency\n`;
            body += `*   **Impact:** ${bugSeverity.toUpperCase()}\n`;
            body += `*   **Occurrences:** ${bugFrequency.toUpperCase()}\n\n`;
        }
        
        if (includeDiagnostics && diagnosticData) {
            body += `### Diagnostic Information\n\n`;
            body += `*   **App Version:** ${diagnosticData.appVersion}\n`;
            body += `*   **Platform:** ${diagnosticData.platform}\n`;
            if (diagnosticData.engine) {
                body += `*   **Acceleration Engine:** ${diagnosticData.engine}\n`;
            }
            body += `*   **Preferred Bible:** ${diagnosticData.settings.preferredBible}\n`;
            body += `*   **UI Settings:** Theme: ${diagnosticData.settings.theme}, Density: ${diagnosticData.settings.density}\n`;
            body += `*   **Database Stats:** Notes: ${diagnosticData.database.notes}, Folders: ${diagnosticData.database.folders}\n`;
            body += `*   **Installed Bibles:** ${diagnosticData.database.installedBibles}\n`;
            body += `*   **Storage Estimated:** ${diagnosticData.storage.estimatedUsage}\n`;
            body += `*   **Voice Transcription Accuracy: ${diagnosticData.settings.highAccuracyTranscription ? 'High' : 'Standard'}\n`;
            
            if (diagnosticData.activeNoteStructure) {
                body += `\n### Active Note Structure (Privacy-Redacted)\n`;
                body += `\`\`\`html\n${diagnosticData.activeNoteStructure}\n\`\`\`\n`;
            }

            if (diagnosticData.runtimeErrors) {
                body += `\n### Session Runtime Exceptions\n`;
                body += `\`\`\`text\n${diagnosticData.runtimeErrors.join('\n\n')}\n\`\`\`\n`;
            }
        }
        
        body += `\n*Submitted via Parchments Diagnostic Feedback Center*`;

        const mailtoUrl = `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
        window.location.href = mailtoUrl;
        
        settings.showToast('Opening your default mail client...', 'success');
    };

    const handleCopyReport = async () => {
        if (!feedbackMessage.trim()) {
            settings.showToast('Please type a message first.', 'info');
            return;
        }

        let report = `# Parchments Feedback Report [${feedbackType.toUpperCase()}]\n\n`;
        report += `## User Contact Details\n`;
        report += `*   **Name:** ${userName || 'Anonymous'}\n`;
        report += `*   **Email:** ${userEmail || 'Anonymous'}\n\n`;

        report += `## User Message\n${feedbackMessage}\n\n`;

        if (feedbackType === 'bug') {
            report += `## Bug Metrics\n`;
            report += `*   **Severity:** ${bugSeverity.toUpperCase()}\n`;
            report += `*   **Frequency:** ${bugFrequency.toUpperCase()}\n\n`;
        }
        
        if (includeDiagnostics && diagnosticData) {
            report += `## Diagnostic Details\n`;
            report += `\`\`\`json\n${JSON.stringify(diagnosticData, null, 2)}\n\`\`\`\n`;
        }
        
        report += `\n*Copied from Parchments Feedback Center*`;

        try {
            setIsCopying(true);
            await navigator.clipboard.writeText(report);
            settings.showToast('Diagnostic report copied to clipboard!', 'success');
            setTimeout(() => setIsCopying(false), 2000);
        } catch (err) {
            console.error('Failed to copy report:', err);
            settings.showToast('Failed to copy report to clipboard.', 'error');
            setIsCopying(false);
        }
    };

    // Modal State
    const [alertConfig, setAlertConfig] = useState<{ isOpen: boolean, title: string, message: string, type: 'info' | 'error' | 'success' }>({
        isOpen: false,
        title: '',
        message: '',
        type: 'info'
    });
    const [confirmConfig, setConfirmConfig] = useState<{ isOpen: boolean, title: string, message: string, onConfirm: () => void, isDanger: boolean }>({
        isOpen: false,
        title: '',
        message: '',
        onConfirm: () => { },
        isDanger: false
    });

    // Fetch official bundled catalog & HelloAO online catalog when Bible tab opens
    useEffect(() => {
        if (activeTab === 'bible') {
            if (catalog.length === 0) {
                const loadCatalog = async () => {
                    setIsFetchingCatalog(true);
                    try {
                        const data = await bibleDownloadService.fetchCatalog();
                        setCatalog(data);
                    } catch (err) {
                        console.error('Failed to load Bible catalog:', err);
                    } finally {
                        setIsFetchingCatalog(false);
                    }
                };
                loadCatalog();
            }

            if (helloaoTranslations.length === 0 && !isFetchingHelloAO && !helloaoError) {
                const loadHelloAO = async () => {
                    setIsFetchingHelloAO(true);
                    try {
                        const res = await fetchHelloAOTranslations();
                        setHelloaoTranslations(res.translations);
                        if (res.error && res.translations.length === 0) {
                            setHelloaoError(res.error);
                        } else {
                            setHelloaoError(null);
                        }
                    } finally {
                        setIsFetchingHelloAO(false);
                    }
                };
                loadHelloAO();
            }
        }
    }, [activeTab, catalog.length, helloaoTranslations.length, isFetchingHelloAO, helloaoError]);

    const handleRefreshHelloAO = async () => {
        setIsFetchingHelloAO(true);
        setHelloaoError(null);
        try {
            const res = await fetchHelloAOTranslations(true);
            setHelloaoTranslations(res.translations);
            if (res.error && res.translations.length === 0) {
                setHelloaoError(res.error);
            }
        } finally {
            setIsFetchingHelloAO(false);
        }
    };

    const helloaoLanguages = React.useMemo(() => {
        const map = new Map<string, { code: string; label: string; count: number }>();
        for (const t of helloaoTranslations) {
            const code = t.language || 'und';
            const label = t.languageEnglishName || t.languageName || code.toUpperCase();
            const prev = map.get(code);
            if (prev) {
                prev.count += 1;
            } else {
                map.set(code, { code, label, count: 1 });
            }
        }
        return Array.from(map.values()).sort((a, b) => {
            if (a.code === 'eng') return -1;
            if (b.code === 'eng') return 1;
            return b.count - a.count || a.label.localeCompare(b.label);
        });
    }, [helloaoTranslations]);

    const filteredHelloAO = React.useMemo(() => {
        const q = helloaoSearch.trim().toLowerCase();
        return helloaoTranslations.filter((t) => {
            if (helloaoLanguage !== 'all' && t.language !== helloaoLanguage) return false;
            if (!q) return true;
            const hay = `${t.id} ${t.name} ${t.englishName || ''} ${t.shortName || ''} ${t.language} ${t.languageName || ''} ${t.languageEnglishName || ''}`.toLowerCase();
            return hay.includes(q);
        });
    }, [helloaoTranslations, helloaoSearch, helloaoLanguage]);

    const handleDownload = async (v: CatalogBibleVersion) => {
        try {
            await bibleDownloadService.downloadVersion(v, (status, progress) => {
                setImportingState({ status, progress });
            });
            setImportingState(null);
            settings.showToast(`Downloaded ${v.name} (${v.abbreviation})!`, 'success');
        } catch (err: any) {
            setAlertConfig({
                isOpen: true,
                title: 'Download Failed',
                message: `Download failed: ${err.message}`,
                type: 'error'
            });
            setImportingState(null);
        }
    };

    const handleDownloadHelloAO = async (t: HelloAOTranslation) => {
        if (importingState !== null) return;
        setDownloadingHelloAOId(t.id);
        setImportingState({ status: `Preparing ${t.shortName || t.id}...`, progress: 2 });
        try {
            const res = await downloadHelloAOTranslation(t, (status, progress) => {
                setImportingState({ status, progress });
            });
            setImportingState(null);
            setDownloadingHelloAOId(null);
            settings.showToast(
                `Installed ${t.englishName || t.name} (${res.verseCount.toLocaleString()} verses across ${res.bookCount} books)!`,
                'success'
            );
        } catch (err: any) {
            setImportingState(null);
            setDownloadingHelloAOId(null);
            setAlertConfig({
                isOpen: true,
                title: 'Online Download Failed',
                message: `Could not install ${t.englishName || t.name}: ${err?.message || err}`,
                type: 'error'
            });
        }
    };

    const handleManualImport = async (fileList: FileList | File[]) => {
        const files = Array.from(fileList);
        if (files.length === 0) return;

        const firstFile = files[0];
        const lowerFirst = firstFile.name.toLowerCase();
        const isZip = files.length === 1 && lowerFirst.endsWith('.zip');
        const isJson = files.length === 1 && lowerFirst.endsWith('.json');
        const allXml = files.every((f) => {
            const l = f.name.toLowerCase();
            return l.endsWith('.xml') || l.endsWith('.osis');
        });
        const allUsfm = files.every((f) => {
            const l = f.name.toLowerCase();
            return l.endsWith('.usfm') || l.endsWith('.sfm');
        });

        if (!isZip && !isJson && !allXml && !allUsfm) {
            setAlertConfig({
                isOpen: true,
                title: 'Unsupported File Format',
                message: 'Please select a Bible .xml / .osis file (Zefania, OSIS, Beblia, OpenSong), a .zip archive, one or more .usfm / .sfm files, or a Bible .json file.',
                type: 'error'
            });
            return;
        }

        let versionId = '';
        let wasAlreadyDownloaded = false;

        try {
            setImportingState({ status: 'Reading file(s)...', progress: 5 });

            const rawBase = firstFile.name
                .replace(/\.(zip|json|xml|osis|usfm|sfm)$/i, '')
                .replace(/[_-]+(usfm|sfm|readaloud|json|xml|osis|zefania|bible)$/i, '')
                .trim();
            const inferredName = rawBase
                .replace(/[_-]+/g, ' ')
                .replace(/\s+/g, ' ')
                .trim() || 'Custom Bible';

            const hasUserName = Boolean(customImportName.trim());
            const hasUserAbbrev = Boolean(customImportAbbrev.trim());
            let name = customImportName.trim() || inferredName;
            let abbrev = customImportAbbrev.trim().toUpperCase().slice(0, 8);
            let inferredLang = 'und';
            let inferredCopyright = 'User Imported';
            let workerPayload: any = null;
            let transferables: Transferable[] = [];

            if (isJson) {
                const rawText = (await firstFile.text()).replace(/^\uFEFF/, '');
                const parsedJson = JSON.parse(rawText);
                const metaId = parsedJson?.metadata?.id || parsedJson?.translation?.id;
                const metaName = parsedJson?.metadata?.name || parsedJson?.translation?.englishName || parsedJson?.translation?.name;
                const metaShort = parsedJson?.metadata?.abbreviation || parsedJson?.translation?.shortName;
                if (!hasUserName && metaName) name = String(metaName);
                if (!abbrev && metaShort) abbrev = String(metaShort).toUpperCase().slice(0, 8);
                if (parsedJson?.metadata?.language || parsedJson?.translation?.language) {
                    inferredLang = String(parsedJson?.metadata?.language || parsedJson?.translation?.language);
                }
                if (parsedJson?.metadata?.copyright || parsedJson?.translation?.licenseNotes) {
                    inferredCopyright = String(parsedJson?.metadata?.copyright || parsedJson?.translation?.licenseNotes);
                }
                const baseSlug = (customImportAbbrev.trim() || metaId || rawBase || `custom-${Date.now()}`)
                    .toLowerCase()
                    .replace(/[^a-z0-9]+/g, '-')
                    .replace(/^-|-$/g, '');
                versionId = baseSlug || `custom-${Date.now()}`;
                workerPayload = { type: 'IMPORT_JSON', data: parsedJson, versionId };
            } else if (allXml && files.length === 1) {
                const rawText = (await firstFile.text()).replace(/^\uFEFF/, '');
                const xmlMeta = extractXmlMetadata(rawText);
                if (!hasUserName && xmlMeta.title) name = xmlMeta.title;
                if (!abbrev && xmlMeta.abbreviation) abbrev = xmlMeta.abbreviation;
                if (xmlMeta.language) inferredLang = xmlMeta.language.toLowerCase();
                if (xmlMeta.copyright) inferredCopyright = xmlMeta.copyright;
                const baseSlug = (customImportAbbrev.trim() || xmlMeta.abbreviation || rawBase || `xml-${Date.now()}`)
                    .toLowerCase()
                    .replace(/[^a-z0-9]+/g, '-')
                    .replace(/^-|-$/g, '');
                versionId = baseSlug || `xml-${Date.now()}`;
                workerPayload = {
                    type: 'IMPORT_XML',
                    data: rawText,
                    versionId,
                    preserveUserName: hasUserName,
                    preserveUserAbbrev: hasUserAbbrev,
                };
            } else if (allXml) {
                const batchFiles = await Promise.all(
                    files.map(async (f) => ({ name: f.name, content: (await f.text()).replace(/^\uFEFF/, '') }))
                );
                const xmlMeta = extractXmlMetadata(batchFiles[0].content);
                if (!hasUserName) name = xmlMeta.title || `Custom XML (${files.length} files)`;
                if (!abbrev && xmlMeta.abbreviation) abbrev = xmlMeta.abbreviation;
                if (xmlMeta.language) inferredLang = xmlMeta.language.toLowerCase();
                if (xmlMeta.copyright) inferredCopyright = xmlMeta.copyright;
                const baseSlug = (customImportAbbrev.trim() || xmlMeta.abbreviation || customImportName.trim() || `xml-${Date.now()}`)
                    .toLowerCase()
                    .replace(/[^a-z0-9]+/g, '-')
                    .replace(/^-|-$/g, '');
                versionId = baseSlug || `xml-${Date.now()}`;
                workerPayload = {
                    type: 'IMPORT_XML_BATCH',
                    files: batchFiles,
                    versionId,
                    preserveUserName: hasUserName,
                    preserveUserAbbrev: hasUserAbbrev,
                };
            } else if (isZip) {
                const buffer = await firstFile.arrayBuffer();
                const baseSlug = (customImportAbbrev.trim() || rawBase || `custom-${Date.now()}`)
                    .toLowerCase()
                    .replace(/[^a-z0-9]+/g, '-')
                    .replace(/^-|-$/g, '');
                versionId = baseSlug || `custom-${Date.now()}`;
                workerPayload = {
                    type: 'IMPORT_ZIP',
                    data: buffer,
                    versionId,
                    preserveUserName: hasUserName,
                    preserveUserAbbrev: hasUserAbbrev,
                };
                transferables = [buffer];
            } else if (files.length === 1) {
                const rawText = await firstFile.text();
                const baseSlug = (customImportAbbrev.trim() || rawBase || `custom-${Date.now()}`)
                    .toLowerCase()
                    .replace(/[^a-z0-9]+/g, '-')
                    .replace(/^-|-$/g, '');
                versionId = baseSlug || `custom-${Date.now()}`;
                workerPayload = { type: 'IMPORT_USFM', data: rawText, versionId };
            } else {
                const batchFiles = await Promise.all(
                    files.map(async (f) => ({ name: f.name, content: await f.text() }))
                );
                if (!hasUserName) name = `Custom USFM (${files.length} books)`;
                const baseSlug = (customImportAbbrev.trim() || customImportName.trim() || `usfm-${Date.now()}`)
                    .toLowerCase()
                    .replace(/[^a-z0-9]+/g, '-')
                    .replace(/^-|-$/g, '');
                versionId = baseSlug || `usfm-${Date.now()}`;
                workerPayload = { type: 'IMPORT_USFM_BATCH', files: batchFiles, versionId };
            }

            if (!abbrev) {
                const words = name.split(/\s+/).filter(Boolean);
                abbrev = (words.length >= 2
                    ? words.map((w) => w[0]).join('')
                    : name.replace(/[^a-zA-Z0-9]/g, '')
                ).toUpperCase().slice(0, 6) || 'CSTM';
            }

            const existing = await db.bibleVersions.get(versionId);
            wasAlreadyDownloaded = Boolean(existing?.isDownloaded);
            await db.bibleVersions.put({
                id: versionId,
                name,
                abbreviation: abbrev,
                language: inferredLang,
                copyright: inferredCopyright,
                isDownloaded: wasAlreadyDownloaded
            });

            const worker = new Worker(new URL('../../workers/bibleImportWorker.ts', import.meta.url), { type: 'module' });

            const cleanupFailedImport = async () => {
                if (!wasAlreadyDownloaded && versionId) {
                    try {
                        await db.bibleVerses.where('versionId').equals(versionId).delete();
                        await db.bibleVersions.delete(versionId);
                    } catch {
                        // ignore cleanup error
                    }
                }
            };

            worker.onmessage = async (event) => {
                const { status, progress, message, error, verseCount, bookCount, metadata } = event.data;
                if (status === 'complete') {
                    worker.terminate();
                    try {
                        const { invalidateBibleSearchCache } = await import('@/lib/search/bibleSearchEngine');
                        invalidateBibleSearchCache(versionId);
                    } catch {
                        // ignore cache invalidation error
                    }
                    const finalName = (!hasUserName && metadata?.title) ? metadata.title : name;
                    setImportingState(null);
                    setCustomImportName('');
                    setCustomImportAbbrev('');
                    settings.showToast(
                        `Imported ${finalName} (${(verseCount || 0).toLocaleString()} verses across ${bookCount || 0} books)!`,
                        'success'
                    );
                } else if (status === 'error') {
                    worker.terminate();
                    await cleanupFailedImport();
                    setAlertConfig({
                        isOpen: true,
                        title: 'Import Failed',
                        message: `Import failed: ${error}`,
                        type: 'error'
                    });
                    setImportingState(null);
                } else {
                    setImportingState({ status: message || status, progress: progress || 0 });
                }
            };

            worker.onerror = async (err) => {
                worker.terminate();
                await cleanupFailedImport();
                setAlertConfig({
                    isOpen: true,
                    title: 'Import Worker Error',
                    message: `Import failed unexpectedly: ${err.message || 'Check file structure and try again.'}`,
                    type: 'error'
                });
                setImportingState(null);
            };

            worker.postMessage(workerPayload, transferables);
        } catch (err: any) {
            console.error('Import failed:', err);
            if (!wasAlreadyDownloaded && versionId) {
                try {
                    await db.bibleVerses.where('versionId').equals(versionId).delete();
                    await db.bibleVersions.delete(versionId);
                } catch {
                    // ignore
                }
            }
            setImportingState(null);
            setAlertConfig({
                isOpen: true,
                title: 'Import Failed',
                message: err?.message ? `Import failed: ${err.message}` : 'Import failed. Please check that the file is valid XML (Zefania/OSIS/Beblia/OpenSong), JSON, USFM, or a .zip archive.',
                type: 'error'
            });
        }
    };

    const handleDeleteVersion = async (id: string) => {
        setConfirmConfig({
            isOpen: true,
            title: 'Delete Bible Version',
            message: 'Are you sure you want to delete this Bible version? This will remove all verses from your offline storage.',
            isDanger: true,
            onConfirm: async () => {
                setConfirmConfig(prev => ({ ...prev, isOpen: false }));
                try {
                    setImportingState({ status: 'Deleting...', progress: 0 });
                    await db.bibleVerses.where('versionId').equals(id).delete();
                    await db.bibleVersions.delete(id);
                    try {
                        const { invalidateBibleSearchCache } = await import('@/lib/search/bibleSearchEngine');
                        invalidateBibleSearchCache(id);
                    } catch {
                        // ignore
                    }

                    if (mainVersion.toLowerCase() === id.toLowerCase()) {
                        const allRemaining = await db.bibleVersions.toArray();
                        const remaining = allRemaining.find((v) => v.isDownloaded && v.id !== id);
                        setMainVersion(remaining?.id || 'kjv');
                    }

                    setImportingState(null);
                    settings.showToast('Bible version removed from offline storage.', 'info');
                } catch (err) {
                    console.error('Delete failed:', err);
                    setImportingState(null);
                }
            }
        });
    };

    const handleFactoryReset = async () => {
        setConfirmConfig({
            isOpen: true,
            title: 'Factory Reset',
            message: 'CRITICAL: This will PERMANENTLY delete all your notes, folders, and downloaded Bible versions. This action cannot be undone. Are you absolutely sure?',
            isDanger: true,
            onConfirm: async () => {
                setConfirmConfig(prev => ({ ...prev, isOpen: false }));
                try {
                    db.close();
                    await db.delete();
                    localStorage.clear();
                    window.location.reload();
                } catch (err) {
                    console.error('Factory reset failed:', err);
                    setAlertConfig({
                        isOpen: true,
                        title: 'Reset Failed',
                        message: 'Failed to reset application data.',
                        type: 'error'
                    });
                }
            }
        });
    };

    const handleBackup = async () => {
        try {
            const backup = await dbHelpers.exportDatabase();
            const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
            saveAs(blob, `parchments-backup-${new Date().toISOString().split('T')[0]}.json`);
        } catch (err) {
            console.error('Backup failed:', err);
            setAlertConfig({
                isOpen: true,
                title: 'Backup Failed',
                message: 'Backup failed.',
                type: 'error'
            });
        }
    };

    const handleRestore = async (file: File) => {
        setConfirmConfig({
            isOpen: true,
            title: 'Restore Backup',
            message: 'Are you sure you want to restore this backup? This will overwrite your current settings and data.',
            isDanger: false,
            onConfirm: async () => {
                setConfirmConfig(prev => ({ ...prev, isOpen: false }));
                const reader = new FileReader();
                reader.onload = async (e) => {
                    try {
                        const json = JSON.parse(e.target?.result as string);
                        await dbHelpers.importDatabase(json);
                        window.location.reload();
                    } catch (err) {
                        console.error('Restore failed:', err);
                        setAlertConfig({
                            isOpen: true,
                            title: 'Restore Failed',
                            message: 'Restore failed. Invalid file format.',
                            type: 'error'
                        });
                    }
                };
                reader.readAsText(file);
            }
        });
    };

    const isMobile = settings.isMobile;

    if (!isOpen) return null;

    return (
        <AnimatePresence>
            <div
                key="settings-backdrop"
                className={`fixed inset-0 z-[185] flex bg-black/50 backdrop-blur-sm ${isMobile ? 'items-end justify-center p-0' : 'items-center justify-center p-4'}`}
                onClick={onClose}
            >
                <motion.div
                    key="settings-content"
                    initial={isMobile ? { y: '100%', opacity: 1 } : { opacity: 0, scale: 0.95, y: 20 }}
                    animate={isMobile ? { y: 0, opacity: 1 } : { opacity: 1, scale: 1, y: 0 }}
                    exit={isMobile ? { y: '100%', opacity: 1 } : { opacity: 0, scale: 0.95, y: 20 }}
                    transition={isMobile ? { type: 'spring', damping: 25, stiffness: 200 } : { duration: 0.2 }}
                    onClick={(e) => e.stopPropagation()}
                    className={`w-full bg-light-surface dark:bg-dark-surface flex flex-col md:flex-row overflow-hidden border border-light-border dark:border-dark-border shadow-2xl ${
                        isMobile ? 'h-[85vh] rounded-t-3xl' : 'max-w-4xl max-h-[80vh] rounded-xl'
                    }`}
                >
                    {isMobile && (
                        <div className="w-full flex justify-center py-3 shrink-0 cursor-pointer" onClick={onClose}>
                            <div className="w-12 h-1 rounded-full bg-light-border dark:bg-dark-border" />
                        </div>
                    )}

                    {/* Sidebar Tabs */}
                    <div className={`bg-light-sidebar dark:bg-dark-sidebar p-4 flex shrink-0 ${
                        isMobile 
                            ? 'w-full flex-row items-center border-b border-light-border dark:border-dark-border gap-4 overflow-x-auto custom-scrollbar-hide shrink-0' 
                            : 'w-64 flex-col border-r border-light-border dark:border-dark-border'
                    }`}>
                        {!isMobile && <h2 className="text-xl font-bold mb-6 px-2 text-light-text-primary dark:text-dark-text-primary">Settings</h2>}
                        <nav className={`flex gap-1.5 shrink-0 ${isMobile ? 'flex-row overflow-x-auto w-full' : 'flex-col space-y-1'}`}>
                            {TABS.map((tab) => (
                                <button
                                    key={tab.id}
                                    onClick={() => setActiveTab(tab.id)}
                                    className={`flex items-center gap-2 px-3 rounded-lg text-sm font-medium transition-all shrink-0 ${
                                        isMobile ? 'py-1.5' : 'w-full py-2.5'
                                    } ${activeTab === tab.id
                                        ? 'bg-primary text-white shadow-md'
                                        : 'text-light-text-secondary dark:text-dark-text-secondary hover:bg-light-background dark:hover:bg-dark-background'
                                    }`}
                                >
                                    <tab.icon size={18} />
                                    {tab.label}
                                </button>
                            ))}
                        </nav>
                        {!isMobile && (
                            <div className="mt-auto pt-4 border-t border-light-border dark:border-dark-border opacity-50">
                                <p className="text-xs text-center text-light-text-secondary dark:text-dark-text-secondary">Parchments v{APP_VERSION}</p>
                            </div>
                        )}
                    </div>

                    {/* Content Area */}
                    <div className="flex-1 flex flex-col overflow-hidden">
                        <div className="p-4 border-b border-light-border dark:border-dark-border flex items-center justify-between shrink-0">
                            <h3 className="font-bold text-light-text-primary dark:text-dark-text-primary">{TABS.find(t => t.id === activeTab)?.label}</h3>
                            <button onClick={onClose} className="p-1 hover:bg-light-background dark:hover:bg-dark-background rounded-full transition-colors text-light-text-secondary dark:text-dark-text-secondary"><X size={20} /></button>
                        </div>

                        <div className="flex-1 overflow-y-auto p-8 custom-scrollbar">
                            <AnimatePresence mode="wait">
                                <motion.div
                                    key={activeTab}
                                    initial={{ opacity: 0, x: 10 }}
                                    animate={{ opacity: 1, x: 0 }}
                                    exit={{ opacity: 0, x: -10 }}
                                    transition={{ duration: 0.2 }}
                                    className="space-y-8"
                                >
                                    {activeTab === 'appearance' && (
                                        <>
                                            <section className="space-y-4">
                                                <div className="flex items-center justify-between gap-2">
                                                    <h4 className="text-sm font-bold uppercase tracking-wider text-light-text-secondary dark:text-dark-text-secondary">
                                                        Sanctuary Theme
                                                    </h4>
                                                    <span className="text-[10px] font-bold uppercase tracking-wider text-primary">
                                                        Applies across all views &amp; modals
                                                    </span>
                                                </div>
                                                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                                                    {SANCTUARY_THEMES.map((t) => {
                                                        const isSelected = settings.themeVariant === t.id;
                                                        return (
                                                            <button
                                                                key={t.id}
                                                                type="button"
                                                                data-testid={`settings-theme-${t.id}`}
                                                                onClick={() => settings.setThemeVariant(t.id)}
                                                                className={`p-3.5 border rounded-2xl text-left transition-all flex items-start gap-3 cursor-pointer ${
                                                                    isSelected
                                                                        ? 'border-primary ring-2 ring-primary/40 bg-primary/8'
                                                                        : 'border-light-border dark:border-dark-border hover:border-primary/40 bg-light-background/50 dark:bg-dark-background/40'
                                                                }`}
                                                            >
                                                                <div
                                                                    className="w-10 h-10 rounded-xl shrink-0 border flex items-center justify-center shadow-sm relative overflow-hidden"
                                                                    style={{
                                                                        backgroundColor: t.bgHex,
                                                                        borderColor: t.borderHex,
                                                                    }}
                                                                >
                                                                    <span
                                                                        className="w-4 h-4 rounded-full border border-white/25"
                                                                        style={{ backgroundColor: t.accentHex }}
                                                                    />
                                                                    {isSelected && (
                                                                        <span className="absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full bg-primary text-[#121212] flex items-center justify-center">
                                                                            <Check size={10} />
                                                                        </span>
                                                                    )}
                                                                </div>
                                                                <div className="min-w-0 flex-1">
                                                                    <div className="flex items-center gap-1.5">
                                                                        <span className="text-xs font-bold text-light-text-primary dark:text-dark-text-primary truncate">
                                                                            {t.name}
                                                                        </span>
                                                                    </div>
                                                                    <p className="text-[10px] text-light-text-secondary dark:text-dark-text-secondary leading-snug mt-0.5">
                                                                        {t.subtitle}
                                                                    </p>
                                                                </div>
                                                            </button>
                                                        );
                                                    })}
                                                </div>
                                            </section>

                                            <section className="grid grid-cols-1 max-w-sm">
                                                <div className="space-y-4">
                                                    <h4 className="text-sm font-bold uppercase tracking-wider text-light-text-secondary dark:text-dark-text-secondary">Interface Density</h4>
                                                    <div className="flex bg-light-background dark:bg-dark-background p-1 rounded-lg border border-light-border dark:border-dark-border">
                                                        {['comfortable', 'compact'].map((d) => (
                                                            <button
                                                                key={d}
                                                                onClick={() => updateSettings({ density: d as any })}
                                                                className={`flex-1 py-2 text-sm font-medium rounded capitalize transition-all ${settings.density === d ? 'bg-light-surface dark:bg-dark-surface shadow-sm text-primary' : 'text-light-text-secondary hover:text-light-text-primary'
                                                                    }`}
                                                            >
                                                                {d}
                                                            </button>
                                                        ))}
                                                    </div>
                                                </div>
                                            </section>
                                        </>
                                    )}

                                    {activeTab === 'bible' && (
                                        <>
                                            {/* Preferred Version + Bible Reading Text Size */}
                                            <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                                <div className="space-y-3 min-w-0">
                                                    <h4 className="text-sm font-bold uppercase tracking-wider text-light-text-secondary dark:text-dark-text-secondary">Preferred Version</h4>
                                                    <select
                                                        data-testid="settings-preferred-version-select"
                                                        value={mainVersion.toLowerCase()}
                                                        onChange={(e) => setMainVersion(e.target.value)}
                                                        className="w-full p-2.5 bg-light-background dark:bg-dark-background/40 border border-light-border dark:border-dark-border rounded-xl text-sm font-bold focus:outline-none focus:ring-2 focus:ring-primary/20 cursor-pointer text-light-text-primary dark:text-dark-text-primary"
                                                    >
                                                        {installedVersions.length > 0 && (
                                                            <optgroup label="Offline Library (Local & Encrypted)">
                                                                {installedVersions.map((v, idx) => (
                                                                    <option key={v.id || `inst-${idx}`} value={v.id.toLowerCase()}>
                                                                        {v.name} ({v.abbreviation})
                                                                    </option>
                                                                ))}
                                                            </optgroup>
                                                        )}
                                                        {enabledOnlineVersions.length > 0 && (
                                                            <optgroup label="Online Licensed (YouVersion)">
                                                                {enabledOnlineVersions.map((v) => (
                                                                    <option key={v.id} value={v.id.toLowerCase()}>
                                                                        {v.name} ({v.abbreviation} ☁)
                                                                    </option>
                                                                ))}
                                                            </optgroup>
                                                        )}
                                                        {installedVersions.length === 0 && enabledOnlineVersions.length === 0 && (
                                                            <option disabled>No versions available yet</option>
                                                        )}
                                                    </select>
                                                    <p className="text-[10px] text-light-text-disabled uppercase font-black px-1">Used for auto-linking, scripture quotes, Pulpit mode, and tooltips.</p>
                                                </div>

                                                <div className="space-y-3 min-w-0">
                                                    <div className="flex items-center justify-between">
                                                        <h4 className="text-sm font-bold uppercase tracking-wider text-light-text-secondary dark:text-dark-text-secondary flex items-center gap-1.5">
                                                            <Type size={14} className="text-primary" /> Bible Reader Text Size
                                                        </h4>
                                                        <span className="text-xs font-black text-primary px-2 py-0.5 bg-primary/10 rounded-md">
                                                            {settings.bibleFontSize}px
                                                        </span>
                                                    </div>
                                                    <input
                                                        type="range"
                                                        min="12"
                                                        max="24"
                                                        step="1"
                                                        data-testid="settings-bible-font-slider"
                                                        value={settings.bibleFontSize}
                                                        onChange={(e) => settings.setBibleFontSize(Number(e.target.value))}
                                                        className="w-full h-1.5 bg-gray-200 dark:bg-gray-700 rounded-lg appearance-none cursor-pointer accent-primary"
                                                    />
                                                    <div
                                                        className="p-2.5 rounded-xl bg-light-background dark:bg-dark-background/40 border border-light-border dark:border-dark-border font-serif text-light-text-primary dark:text-dark-text-primary leading-relaxed"
                                                        style={{ fontSize: `${settings.bibleFontSize}px` }}
                                                    >
                                                        <span className="text-[11px] font-sans font-bold text-primary/80 mr-1.5 align-top">16</span>
                                                        For God so loved the world...
                                                    </div>
                                                </div>
                                            </section>

                                            {/* Active Download / Import Progress Banner */}
                                            {importingState && (
                                                <div
                                                    data-testid="bible-import-progress"
                                                    className="p-4 rounded-2xl bg-primary/10 border border-primary/30 flex items-center gap-4"
                                                >
                                                    <CircularProgress
                                                        variant={importingState.progress > 0 ? 'determinate' : 'indeterminate'}
                                                        value={importingState.progress}
                                                        size={34}
                                                        thickness={5}
                                                        className="text-primary shrink-0"
                                                    />
                                                    <div className="flex-1 min-w-0 space-y-1.5">
                                                        <div className="flex items-center justify-between gap-2">
                                                            <p className="text-xs font-bold text-light-text-primary dark:text-dark-text-primary truncate">
                                                                {importingState.status}
                                                            </p>
                                                            <span className="text-[11px] font-black text-primary shrink-0">
                                                                {Math.round(importingState.progress)}%
                                                            </span>
                                                        </div>
                                                        <div className="w-full bg-light-border dark:bg-dark-border h-1.5 rounded-full overflow-hidden">
                                                            <div
                                                                className="bg-primary h-full transition-all duration-200"
                                                                style={{ width: `${Math.max(4, importingState.progress)}%` }}
                                                            />
                                                        </div>
                                                    </div>
                                                </div>
                                            )}

                                            {/* Tier 1: Online Licensed Translations (YouVersion Platform) */}
                                            <section className="space-y-3" data-testid="youversion-online-section">
                                                <div className="flex items-center justify-between gap-2 flex-wrap">
                                                    <div className="flex items-center gap-2 min-w-0">
                                                        <Cloud size={16} className="text-sky-500 shrink-0" />
                                                        <h4 className="text-sm font-bold uppercase tracking-wider text-light-text-secondary dark:text-dark-text-secondary">
                                                            Online Licensed Translations (YouVersion)
                                                        </h4>
                                                        <span className="px-2 py-0.5 rounded-full bg-sky-500/15 text-sky-600 dark:text-sky-400 text-[10px] font-black shrink-0">
                                                            {enabledOnlineVersions.length} active
                                                        </span>
                                                    </div>
                                                    <button
                                                        type="button"
                                                        data-testid="yv-browse-all-btn"
                                                        onClick={() => {
                                                            const next = !yvCatalogExpanded;
                                                            setYvCatalogExpanded(next);
                                                            if (next && yvCatalogItems.length === 0) {
                                                                loadYouVersionDirectory(yvCatalogLang);
                                                            }
                                                        }}
                                                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-500/10 hover:bg-sky-500/20 text-sky-600 dark:text-sky-400 text-[11px] font-black transition-colors cursor-pointer"
                                                    >
                                                        <Globe size={12} />
                                                        <span>{yvCatalogExpanded ? 'Hide Directory' : 'Browse All Languages'}</span>
                                                        {yvCatalogExpanded ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
                                                    </button>
                                                </div>

                                                <p className="text-xs text-light-text-secondary leading-relaxed">
                                                    Stream modern publisher-licensed translations like <strong>NIV</strong>, <strong>NASB</strong>, and <strong>AMP</strong> directly via YouVersion. Uses <strong>0 MB</strong> storage, requires an internet connection, and automatically falls back to your offline Bible in Tooltips &amp; Pulpit Mode if Wi-Fi drops.
                                                </p>

                                                {/* Featured English + Any Custom Enabled Online Translations */}
                                                {(() => {
                                                    const featuredIds = new Set(FEATURED_YOUVERSION_ENGLISH.map((b) => b.id));
                                                    const extraEnabled = enabledOnlineVersions.filter((b) => !featuredIds.has(b.id));
                                                    const cards = [...FEATURED_YOUVERSION_ENGLISH, ...extraEnabled];
                                                    return (
                                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                                            {cards.map((meta) => {
                                                                const isEnabled = enabledOnlineVersions.some((e) => e.id === meta.id);
                                                                const isActive = mainVersion.toLowerCase() === meta.id.toLowerCase();
                                                                return (
                                                                    <div
                                                                        key={meta.id}
                                                                        data-testid={`yv-card-${meta.id}`}
                                                                        className={`flex items-center justify-between gap-2.5 p-3 rounded-xl border transition-all ${
                                                                            isActive
                                                                                ? 'bg-sky-500/10 border-sky-500/40'
                                                                                : isEnabled
                                                                                    ? 'bg-light-background/70 dark:bg-dark-background/50 border-light-border dark:border-dark-border'
                                                                                    : 'bg-light-background/30 dark:bg-dark-background/20 border-light-border/60 dark:border-dark-border/60 opacity-80'
                                                                        }`}
                                                                    >
                                                                        <div className="min-w-0 flex-1">
                                                                            <div className="flex items-center gap-1.5 flex-wrap">
                                                                                <span className="px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-600 dark:text-sky-400 text-[10px] font-black uppercase shrink-0">
                                                                                    {meta.abbreviation}
                                                                                </span>
                                                                                <span className="text-xs font-bold text-light-text-primary dark:text-dark-text-primary truncate">
                                                                                    {meta.name}
                                                                                </span>
                                                                            </div>
                                                                            <div className="flex items-center gap-1.5 mt-1 text-[10px] text-light-text-disabled">
                                                                                <span className="inline-flex items-center gap-0.5 text-sky-600 dark:text-sky-400 font-bold shrink-0">
                                                                                    <Cloud size={9} /> Online • 0 MB
                                                                                </span>
                                                                                <span>•</span>
                                                                                <span className="truncate">{meta.publisherName || 'YouVersion'}</span>
                                                                            </div>
                                                                        </div>
                                                                        <div className="flex items-center gap-1.5 shrink-0">
                                                                            {isEnabled && !isActive && (
                                                                                <button
                                                                                    type="button"
                                                                                    data-testid={`yv-use-${meta.id}`}
                                                                                    onClick={() => {
                                                                                        setMainVersion(meta.id);
                                                                                        settings.showToast(`Switched Bible to ${meta.abbreviation} (Online)`, 'success');
                                                                                    }}
                                                                                    className="px-2 py-1.5 rounded-lg bg-primary/15 text-primary hover:bg-primary/25 text-[10px] font-black uppercase tracking-wider cursor-pointer"
                                                                                >
                                                                                    Use
                                                                                </button>
                                                                            )}
                                                                            {isActive && (
                                                                                <span className="px-2 py-1 rounded-lg bg-primary/15 text-primary text-[10px] font-black uppercase tracking-wider">
                                                                                    Active
                                                                                </span>
                                                                            )}
                                                                            <button
                                                                                type="button"
                                                                                data-testid={`yv-toggle-${meta.id}`}
                                                                                onClick={() => {
                                                                                    if (isEnabled) {
                                                                                        disableOnlineVersion(meta.id);
                                                                                        settings.showToast(`Removed ${meta.abbreviation} from Bible switcher`, 'info');
                                                                                    } else {
                                                                                        enableOnlineVersion(meta);
                                                                                        settings.showToast(`Enabled ${meta.abbreviation} (Online Licensed)`, 'success');
                                                                                    }
                                                                                }}
                                                                                className={`px-2.5 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-wider transition-colors cursor-pointer ${
                                                                                    isEnabled
                                                                                        ? 'bg-light-surface dark:bg-dark-surface border border-light-border dark:border-dark-border text-light-text-secondary hover:text-red-500 hover:border-red-500/40'
                                                                                        : 'bg-sky-500 text-white hover:bg-sky-600'
                                                                                }`}
                                                                            >
                                                                                {isEnabled ? 'Hide' : 'Enable'}
                                                                            </button>
                                                                        </div>
                                                                    </div>
                                                                );
                                                            })}
                                                        </div>
                                                    );
                                                })()}

                                                {/* Full 1,484-Bible YouVersion Language Directory */}
                                                {yvCatalogExpanded && (
                                                    <div
                                                        data-testid="yv-catalog-directory"
                                                        className="p-4 rounded-2xl bg-sky-500/5 border border-sky-500/20 space-y-3"
                                                    >
                                                        <div className="flex flex-col sm:flex-row gap-2">
                                                            <div className="relative flex-1 min-w-0">
                                                                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-light-text-disabled pointer-events-none" />
                                                                <input
                                                                    type="text"
                                                                    data-testid="yv-catalog-search-input"
                                                                    value={yvCatalogSearch}
                                                                    onChange={(e) => setYvCatalogSearch(e.target.value)}
                                                                    placeholder="Filter YouVersion translations (e.g., NIV, Reina-Valera, Louis Segond)..."
                                                                    className="w-full pl-8 pr-3 py-2 bg-light-surface dark:bg-dark-surface border border-light-border dark:border-dark-border rounded-xl text-xs font-medium focus:outline-none focus:ring-2 focus:ring-sky-500/30 text-light-text-primary dark:text-dark-text-primary"
                                                                />
                                                            </div>
                                                            <select
                                                                data-testid="yv-catalog-lang-select"
                                                                value={yvCatalogLang}
                                                                onChange={(e) => {
                                                                    const nextLang = e.target.value;
                                                                    setYvCatalogLang(nextLang);
                                                                    loadYouVersionDirectory(nextLang);
                                                                }}
                                                                className="px-3 py-2 bg-light-surface dark:bg-dark-surface border border-light-border dark:border-dark-border rounded-xl text-xs font-bold text-light-text-primary dark:text-dark-text-primary cursor-pointer"
                                                            >
                                                                <option value="en">English (en)</option>
                                                                <option value="es">Spanish (es)</option>
                                                                <option value="fr">French (fr)</option>
                                                                <option value="pt">Portuguese (pt)</option>
                                                                <option value="de">German (de)</option>
                                                                <option value="sw">Swahili (sw)</option>
                                                                <option value="yo">Yoruba (yo)</option>
                                                                <option value="ig">Igbo (ig)</option>
                                                                <option value="ha">Hausa (ha)</option>
                                                                <option value="ko">Korean (ko)</option>
                                                                <option value="zh">Chinese (zh)</option>
                                                                <option value="all">All Languages (1,400+)</option>
                                                            </select>
                                                        </div>

                                                        {yvCatalogError && (
                                                            <p className="text-[11px] text-amber-600 dark:text-amber-400 font-medium">
                                                                {yvCatalogError}
                                                            </p>
                                                        )}

                                                        {isFetchingYvCatalog ? (
                                                            <div className="py-6 flex flex-col items-center gap-2 text-light-text-disabled">
                                                                <CircularProgress size={20} className="text-sky-500" />
                                                                <span className="text-[10px] font-black uppercase tracking-widest">Loading YouVersion Directory...</span>
                                                            </div>
                                                        ) : (
                                                            <div className="space-y-1.5 max-h-56 overflow-y-auto custom-scrollbar pr-1">
                                                                {(() => {
                                                                    const q = yvCatalogSearch.trim().toLowerCase();
                                                                    const filtered = yvCatalogItems.filter((item) =>
                                                                        !q ||
                                                                        item.abbreviation.toLowerCase().includes(q) ||
                                                                        item.name.toLowerCase().includes(q) ||
                                                                        item.language.toLowerCase().includes(q)
                                                                    );
                                                                    if (filtered.length === 0) {
                                                                        return (
                                                                            <p className="text-xs text-light-text-disabled text-center py-4">
                                                                                No online translations matched "{yvCatalogSearch}".
                                                                            </p>
                                                                        );
                                                                    }
                                                                    return filtered.slice(0, 60).map((item) => {
                                                                        const isEnabled = enabledOnlineVersions.some((e) => e.id === item.id);
                                                                        return (
                                                                            <div
                                                                                key={item.id}
                                                                                data-testid={`yv-dir-row-${item.id}`}
                                                                                className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-light-surface dark:bg-dark-surface border border-light-border/70 dark:border-dark-border/70"
                                                                            >
                                                                                <div className="min-w-0 flex-1">
                                                                                    <div className="flex items-center gap-1.5">
                                                                                        <span className="px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-600 dark:text-sky-400 text-[10px] font-black uppercase shrink-0">
                                                                                            {item.abbreviation}
                                                                                        </span>
                                                                                        <span className="text-xs font-semibold text-light-text-primary dark:text-dark-text-primary truncate">
                                                                                            {item.name}
                                                                                        </span>
                                                                                        <span className="text-[9px] uppercase font-bold text-light-text-disabled shrink-0">
                                                                                            {item.language}
                                                                                        </span>
                                                                                    </div>
                                                                                </div>
                                                                                <button
                                                                                    type="button"
                                                                                    data-testid={`yv-dir-toggle-${item.id}`}
                                                                                    onClick={() => {
                                                                                        if (isEnabled) {
                                                                                            disableOnlineVersion(item.id);
                                                                                        } else {
                                                                                            enableOnlineVersion(item);
                                                                                            settings.showToast(`Added ${item.abbreviation} to Bible switcher`, 'success');
                                                                                        }
                                                                                    }}
                                                                                    className={`px-2.5 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider shrink-0 cursor-pointer ${
                                                                                        isEnabled
                                                                                            ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                                                                                            : 'bg-sky-500 text-white hover:bg-sky-600'
                                                                                    }`}
                                                                                >
                                                                                    {isEnabled ? 'Enabled ✓' : 'Enable'}
                                                                                </button>
                                                                            </div>
                                                                        );
                                                                    });
                                                                })()}
                                                            </div>
                                                        )}
                                                        {yvCatalogTotal > 0 && (
                                                            <p className="text-[10px] text-light-text-disabled text-right">
                                                                Showing {Math.min(yvCatalogItems.length, 60)} of {yvCatalogTotal.toLocaleString()} YouVersion translations ({yvCatalogLang})
                                                            </p>
                                                        )}
                                                    </div>
                                                )}
                                            </section>

                                            {/* Tier 2: Installed Offline Versions (100% Local & Encrypted) */}
                                            <section className="space-y-3">
                                                <div className="flex items-center justify-between gap-2 flex-wrap">
                                                    <div className="flex items-center gap-2">
                                                        <ShieldCheck size={16} className="text-emerald-500 shrink-0" />
                                                        <h4 className="text-sm font-bold uppercase tracking-wider text-light-text-secondary dark:text-dark-text-secondary">
                                                            Installed Offline Library ({installedVersions.length})
                                                        </h4>
                                                    </div>
                                                    <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                                                        100% Local &amp; Encrypted
                                                    </span>
                                                </div>
                                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-56 overflow-y-auto custom-scrollbar pr-1">
                                                    {installedVersions.map((v) => {
                                                        const isActive = mainVersion.toLowerCase() === v.id.toLowerCase();
                                                        const cp = resolveBibleCopyright(v.id, { offlineVersions: installedVersions });
                                                        return (
                                                            <div
                                                                key={v.id}
                                                                className={`flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl border transition-colors ${
                                                                    isActive
                                                                        ? 'bg-primary/10 border-primary/40'
                                                                        : 'bg-light-background/60 dark:bg-dark-background/40 border-light-border dark:border-dark-border'
                                                                }`}
                                                            >
                                                                <button
                                                                    type="button"
                                                                    onClick={() => setMainVersion(v.id)}
                                                                    className="flex-1 min-w-0 text-left flex flex-col gap-0.5 cursor-pointer"
                                                                    title={`Switch preferred Bible to ${v.name}`}
                                                                >
                                                                    <div className="flex items-center gap-2 min-w-0">
                                                                        <span className="px-1.5 py-0.5 rounded bg-primary/15 text-primary text-[10px] font-black uppercase shrink-0">
                                                                            {v.abbreviation}
                                                                        </span>
                                                                        <span className="text-xs font-semibold text-light-text-primary dark:text-dark-text-primary truncate">
                                                                            {v.name}
                                                                        </span>
                                                                    </div>
                                                                    <span className="text-[10px] text-light-text-disabled truncate">
                                                                        ✓ Offline • {cp.shortAttribution.replace(`${cp.abbreviation} • `, '')}
                                                                    </span>
                                                                </button>
                                                                {installedVersions.length > 1 && (
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => handleDeleteVersion(v.id)}
                                                                        disabled={importingState !== null}
                                                                        className="p-1.5 rounded-lg text-light-text-disabled hover:text-red-500 hover:bg-red-500/10 transition-colors shrink-0 disabled:opacity-40 cursor-pointer"
                                                                        title={`Remove ${v.name}`}
                                                                    >
                                                                        <Trash2 size={14} />
                                                                    </button>
                                                                )}
                                                            </div>
                                                        );
                                                    })}
                                                </div>
                                            </section>

                                            {/* Official Instant Offline Catalog */}
                                            <section className="space-y-3">
                                                <h4 className="text-sm font-bold uppercase tracking-wider text-light-text-secondary dark:text-dark-text-secondary">
                                                    Bundled Offline Catalog
                                                </h4>

                                                {isFetchingCatalog ? (
                                                    <div className="py-6 text-center">
                                                        <CircularProgress size={22} className="text-primary mb-2" />
                                                        <p className="text-xs text-light-text-disabled uppercase font-black tracking-widest">Loading Built-in Library...</p>
                                                    </div>
                                                ) : (
                                                    <div className="space-y-3">
                                                        <div className="flex flex-col sm:flex-row gap-3">
                                                            <div className="flex-1 min-w-0">
                                                                <select
                                                                    value={selectedCatalogId}
                                                                    onChange={(e) => setSelectedCatalogId(e.target.value)}
                                                                    className="w-full p-2.5 bg-light-background dark:bg-dark-background border border-light-border dark:border-dark-border rounded-xl text-sm font-medium focus:outline-none focus:ring-2 focus:ring-primary/20 cursor-pointer text-light-text-primary dark:text-dark-text-primary"
                                                                >
                                                                    <option value="">Select a bundled translation...</option>
                                                                    {catalog.map((v: CatalogBibleVersion, idx) => {
                                                                        const isInstalled = bibleVersions.some(lv => lv.id.toLowerCase() === v.id.toLowerCase() && lv.isDownloaded);
                                                                        return (
                                                                            <option key={v.id || `cat-${idx}`} value={v.id}>
                                                                                {v.name} ({v.abbreviation}) {isInstalled ? '✓ Installed' : ''}
                                                                            </option>
                                                                        );
                                                                    })}
                                                                </select>
                                                            </div>

                                                            <button
                                                                onClick={() => {
                                                                    const v = catalog.find(c => c.id === selectedCatalogId);
                                                                    if (v) handleDownload(v);
                                                                }}
                                                                disabled={!selectedCatalogId || importingState !== null || bibleVersions.some(lv => lv.id.toLowerCase() === selectedCatalogId.toLowerCase() && lv.isDownloaded)}
                                                                className={`px-5 py-2.5 rounded-xl font-bold text-sm transition-all whitespace-nowrap shrink-0 cursor-pointer ${bibleVersions.some(lv => lv.id.toLowerCase() === selectedCatalogId.toLowerCase() && lv.isDownloaded)
                                                                    ? 'bg-green-100 dark:bg-green-900/30 text-green-600 cursor-default'
                                                                    : 'bg-primary text-[#121212] font-black shadow-lg shadow-primary/20 hover:opacity-90 active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed'
                                                                    }`}
                                                            >
                                                                {bibleVersions.some(lv => lv.id.toLowerCase() === selectedCatalogId.toLowerCase() && lv.isDownloaded) ? (
                                                                    <span className="flex items-center justify-center gap-2"><CheckCircle2 size={16} /> Installed</span>
                                                                ) : (
                                                                    <span className="flex items-center justify-center gap-2"><Download size={16} /> Install</span>
                                                                )}
                                                            </button>
                                                        </div>

                                                        {selectedCatalogId && (
                                                            <motion.div
                                                                initial={{ opacity: 0, y: -8 }}
                                                                animate={{ opacity: 1, y: 0 }}
                                                                className="p-3.5 bg-light-background dark:bg-dark-background/50 border border-light-border dark:border-dark-border rounded-xl"
                                                            >
                                                                {(() => {
                                                                    const v = catalog.find(c => c.id === selectedCatalogId);
                                                                    if (!v) return null;
                                                                    return (
                                                                        <div className="flex justify-between items-center gap-3 text-light-text-primary dark:text-dark-text-primary">
                                                                            <div className="min-w-0">
                                                                                <h5 className="font-bold text-sm truncate">{v.name}</h5>
                                                                                <p className="text-xs text-light-text-secondary mt-0.5">{v.copyright}</p>
                                                                            </div>
                                                                            <div className="text-right shrink-0">
                                                                                <div className="px-2 py-0.5 bg-gray-200 dark:bg-gray-800 rounded text-[10px] font-black uppercase tracking-wider inline-block">
                                                                                    {v.language}
                                                                                </div>
                                                                                <p className="text-[10px] text-light-text-disabled mt-1">{v.size}</p>
                                                                            </div>
                                                                        </div>
                                                                    );
                                                                })()}
                                                            </motion.div>
                                                        )}
                                                    </div>
                                                )}
                                            </section>

                                            {/* Online Free Translations Browser (1,500+ via HelloAO) */}
                                            <section className="space-y-3" data-testid="helloao-online-browser">
                                                <div className="flex items-center justify-between gap-2 flex-wrap">
                                                    <div className="flex items-center gap-2">
                                                        <Globe size={15} className="text-primary shrink-0" />
                                                        <h4 className="text-sm font-bold uppercase tracking-wider text-light-text-secondary dark:text-dark-text-secondary">
                                                            Online Free Translations
                                                        </h4>
                                                        {helloaoTranslations.length > 0 && (
                                                            <span className="px-2 py-0.5 rounded-full bg-primary/15 text-primary text-[10px] font-black">
                                                                {helloaoTranslations.length.toLocaleString()} available
                                                            </span>
                                                        )}
                                                    </div>
                                                    <button
                                                        type="button"
                                                        onClick={handleRefreshHelloAO}
                                                        disabled={isFetchingHelloAO}
                                                        className="inline-flex items-center gap-1 text-[11px] font-bold text-light-text-secondary hover:text-primary transition-colors cursor-pointer disabled:opacity-50"
                                                        title="Refresh online Bible catalog"
                                                    >
                                                        <RefreshCw size={12} className={isFetchingHelloAO ? 'animate-spin' : ''} />
                                                        Refresh
                                                    </button>
                                                </div>

                                                <p className="text-xs text-light-text-secondary">
                                                    Search and install 1,500+ free &amp; open-license translations in hundreds of languages (including BSB, WEB, LSV, Spanish, French, Swahili, and more) directly for 100% offline reading.
                                                </p>

                                                {/* Featured Modern Offline Translation Spotlight: Berean Standard Bible (BSB) */}
                                                {(() => {
                                                    const bsbTranslation = helloaoTranslations.find((t) => t.id === 'BSB');
                                                    const isBsbInstalled = bibleVersions.some((lv) => lv.id.toLowerCase() === 'bsb' && lv.isDownloaded);
                                                    if (!bsbTranslation && !isBsbInstalled) return null;
                                                    return (
                                                        <div
                                                            data-testid="featured-bsb-banner"
                                                            className="p-3.5 rounded-2xl bg-primary/10 border border-primary/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                                                        >
                                                            <div className="min-w-0">
                                                                <div className="flex items-center gap-2 flex-wrap">
                                                                    <span className="px-2 py-0.5 rounded-full bg-primary text-[#121212] text-[10px] font-black uppercase tracking-wider">
                                                                        Recommended Modern English
                                                                    </span>
                                                                    <span className="text-xs font-extrabold text-light-text-primary dark:text-dark-text-primary">
                                                                        Berean Standard Bible (BSB)
                                                                    </span>
                                                                </div>
                                                                <p className="text-[11px] text-light-text-secondary mt-1">
                                                                    Crisp, modern English translation — 100% Public Domain &amp; permanently offline after a 1-click download.
                                                                </p>
                                                            </div>
                                                            {isBsbInstalled ? (
                                                                <button
                                                                    type="button"
                                                                    onClick={() => setMainVersion('bsb')}
                                                                    className="px-3.5 py-2 rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 text-xs font-black shrink-0 flex items-center justify-center gap-1.5 cursor-pointer"
                                                                >
                                                                    <CheckCircle2 size={14} />
                                                                    <span>{mainVersion.toLowerCase() === 'bsb' ? 'Active' : 'Use BSB'}</span>
                                                                </button>
                                                            ) : bsbTranslation ? (
                                                                <button
                                                                    type="button"
                                                                    data-testid="featured-bsb-install-btn"
                                                                    onClick={() => handleDownloadHelloAO(bsbTranslation)}
                                                                    disabled={importingState !== null}
                                                                    className="px-4 py-2 rounded-xl bg-primary text-[#121212] text-xs font-black shrink-0 shadow-md shadow-primary/20 hover:opacity-90 active:scale-95 transition-all flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                                                                >
                                                                    <Download size={14} />
                                                                    <span>Install BSB Offline</span>
                                                                </button>
                                                            ) : null}
                                                        </div>
                                                    );
                                                })()}

                                                <div className="p-4 rounded-2xl bg-light-background/50 dark:bg-dark-background/40 border border-light-border dark:border-dark-border space-y-3">
                                                    <div className="flex flex-col sm:flex-row gap-2.5">
                                                        <div className="relative flex-1 min-w-0">
                                                            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-light-text-disabled pointer-events-none" />
                                                            <input
                                                                type="text"
                                                                data-testid="helloao-search-input"
                                                                value={helloaoSearch}
                                                                onChange={(e) => {
                                                                    setHelloaoSearch(e.target.value);
                                                                    setHelloaoVisibleCount(25);
                                                                }}
                                                                placeholder="Search translations (e.g. Berean, BSB, Spanish, Swahili)..."
                                                                className="w-full pl-9 pr-3 py-2 bg-light-surface dark:bg-dark-surface border border-light-border dark:border-dark-border rounded-xl text-xs text-light-text-primary dark:text-dark-text-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                                                            />
                                                        </div>
                                                        <select
                                                            data-testid="helloao-language-select"
                                                            value={helloaoLanguage}
                                                            onChange={(e) => {
                                                                setHelloaoLanguage(e.target.value);
                                                                setHelloaoVisibleCount(25);
                                                            }}
                                                            className="sm:w-44 p-2 bg-light-surface dark:bg-dark-surface border border-light-border dark:border-dark-border rounded-xl text-xs font-semibold text-light-text-primary dark:text-dark-text-primary focus:outline-none focus:ring-2 focus:ring-primary/20 cursor-pointer"
                                                        >
                                                            <option value="all">All Languages ({helloaoLanguages.length})</option>
                                                            {helloaoLanguages.map((lang) => (
                                                                <option key={lang.code} value={lang.code}>
                                                                    {lang.label} ({lang.count})
                                                                </option>
                                                            ))}
                                                        </select>
                                                    </div>

                                                    {isFetchingHelloAO && helloaoTranslations.length === 0 ? (
                                                        <div className="py-8 text-center">
                                                            <CircularProgress size={22} className="text-primary mb-2" />
                                                            <p className="text-xs text-light-text-secondary">Loading 1,500+ free translations from HelloAO...</p>
                                                        </div>
                                                    ) : helloaoError && helloaoTranslations.length === 0 ? (
                                                        <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/20 text-center space-y-2">
                                                            <p className="text-xs font-semibold text-amber-700 dark:text-amber-300">{helloaoError}</p>
                                                            <button
                                                                type="button"
                                                                onClick={handleRefreshHelloAO}
                                                                className="px-3 py-1.5 rounded-lg bg-primary text-[#121212] text-xs font-black cursor-pointer"
                                                            >
                                                                Try Again
                                                            </button>
                                                        </div>
                                                    ) : (
                                                        <div className="space-y-1.5 max-h-64 overflow-y-auto custom-scrollbar pr-1">
                                                            {filteredHelloAO.length === 0 ? (
                                                                <p className="text-xs text-light-text-disabled text-center py-6">
                                                                    No online translations matched &ldquo;{helloaoSearch}&rdquo;.
                                                                </p>
                                                            ) : (
                                                                <>
                                                                    {filteredHelloAO.slice(0, helloaoVisibleCount).map((t) => {
                                                                        const isInstalled = bibleVersions.some(
                                                                            (lv) => lv.id.toLowerCase() === t.id.toLowerCase() && lv.isDownloaded
                                                                        );
                                                                        const isBusyThis = downloadingHelloAOId === t.id;
                                                                        return (
                                                                            <div
                                                                                key={t.id}
                                                                                data-testid={`helloao-row-${t.id}`}
                                                                                className="flex items-center justify-between gap-2.5 p-2.5 rounded-xl bg-light-surface dark:bg-dark-surface border border-light-border/70 dark:border-dark-border/70 hover:border-primary/40 transition-colors"
                                                                            >
                                                                                <div className="min-w-0 flex-1">
                                                                                    <div className="flex items-center gap-1.5 flex-wrap">
                                                                                        <span className="px-1.5 py-0.5 rounded bg-primary/15 text-primary text-[10px] font-black uppercase">
                                                                                            {t.shortName || t.id}
                                                                                        </span>
                                                                                        <span className="text-xs font-bold text-light-text-primary dark:text-dark-text-primary truncate">
                                                                                            {t.englishName || t.name}
                                                                                        </span>
                                                                                    </div>
                                                                                    <div className="flex items-center gap-2 mt-1 text-[10px] text-light-text-secondary flex-wrap">
                                                                                        <span>{t.languageEnglishName || t.languageName || t.language}</span>
                                                                                        {t.numberOfBooks ? <span>• {t.numberOfBooks} books</span> : null}
                                                                                        {t.totalNumberOfVerses ? <span>• {t.totalNumberOfVerses.toLocaleString()} verses</span> : null}
                                                                                        {t.license?.publicDomain && (
                                                                                            <span className="px-1.5 py-0.2 rounded bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 font-bold">
                                                                                                Public Domain
                                                                                            </span>
                                                                                        )}
                                                                                    </div>
                                                                                </div>

                                                                                <button
                                                                                    type="button"
                                                                                    data-testid={`helloao-download-${t.id}`}
                                                                                    onClick={() => handleDownloadHelloAO(t)}
                                                                                    disabled={isInstalled || importingState !== null}
                                                                                    className={`px-3 py-1.5 rounded-lg text-xs font-bold shrink-0 transition-all cursor-pointer flex items-center gap-1.5 ${
                                                                                        isInstalled
                                                                                            ? 'bg-green-100 dark:bg-green-900/30 text-green-600 dark:text-green-400 cursor-default'
                                                                                            : 'bg-primary text-[#121212] font-black hover:opacity-90 active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed'
                                                                                    }`}
                                                                                >
                                                                                    {isInstalled ? (
                                                                                        <><CheckCircle2 size={13} /> Installed</>
                                                                                    ) : isBusyThis ? (
                                                                                        <>Installing...</>
                                                                                    ) : (
                                                                                        <><Download size={13} /> Download</>
                                                                                    )}
                                                                                </button>
                                                                            </div>
                                                                        );
                                                                    })}

                                                                    {filteredHelloAO.length > helloaoVisibleCount && (
                                                                        <button
                                                                            type="button"
                                                                            onClick={() => setHelloaoVisibleCount((c) => c + 30)}
                                                                            className="w-full py-2 text-xs font-bold text-primary hover:bg-primary/10 rounded-xl transition-colors cursor-pointer"
                                                                        >
                                                                            Show more ({filteredHelloAO.length - helloaoVisibleCount} remaining)
                                                                        </button>
                                                                    )}
                                                                </>
                                                            )}
                                                        </div>
                                                    )}
                                                </div>
                                            </section>

                                            {/* Manual Custom Bible Import (.zip, multi-USFM, JSON) */}
                                            <section className="space-y-3" data-testid="manual-bible-import-section">
                                                <div className="flex items-center justify-between gap-2">
                                                    <h4 className="text-sm font-bold uppercase tracking-wider text-light-text-secondary dark:text-dark-text-secondary">
                                                        Import Custom Bible File
                                                    </h4>
                                                    <button
                                                        type="button"
                                                        onClick={() => setShowImportGuide(!showImportGuide)}
                                                        className="inline-flex items-center gap-1 text-xs font-bold text-primary hover:underline cursor-pointer"
                                                    >
                                                        <Info size={13} />
                                                        Where to get files
                                                        {showImportGuide ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                                                    </button>
                                                </div>

                                                {showImportGuide && (
                                                    <div className="p-4 rounded-xl bg-primary/5 border border-primary/20 text-xs text-light-text-secondary space-y-2.5 leading-relaxed">
                                                        <div>
                                                            <p className="font-bold text-light-text-primary dark:text-dark-text-primary">1. Standard Church Bible XML (Zefania, OSIS, Beblia &amp; OpenSong)</p>
                                                            <p>Drop any <b>.xml</b>, <b>.osis</b>, or zipped <b>.zip</b> Bible file used by church tools (OpenLP, FreeShow, OpenSong, VerseVIEW, SourceForge Zefania). Parchments automatically reads title, abbreviation, and copyright headers, strips footnotes, and encrypts all verses locally.</p>
                                                        </div>
                                                        <div>
                                                            <p className="font-bold text-light-text-primary dark:text-dark-text-primary">2. From eBible.org (USFM .zip — Recommended for rare languages)</p>
                                                            <p>Visit <b>ebible.org/find</b>, pick any translation, download the <b>USFM (.zip)</b> bundle, and upload the <b>.zip</b> directly below — Parchments automatically extracts all 66 books, strips footnotes, and preserves words of Jesus and poetry.</p>
                                                        </div>
                                                        <div>
                                                            <p className="font-bold text-light-text-primary dark:text-dark-text-primary">3. Bible JSON &amp; Individual USFM / SFM Books</p>
                                                            <p>Supports raw <b>.json</b> files (<b>thiagobodruk/bible</b>, <b>scrollmapper/bible_databases</b>, <b>HelloAO</b>) or selecting one/multiple <b>.usfm</b> / <b>.sfm</b> files at once.</p>
                                                        </div>
                                                    </div>
                                                )}

                                                <div className="p-5 sm:p-6 border-2 border-dashed border-light-border dark:border-dark-border rounded-2xl flex flex-col items-center justify-center gap-4 text-center group hover:border-primary/50 transition-all bg-light-background/20">
                                                    <div className="w-full max-w-md grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-left">
                                                        <div className="sm:col-span-2">
                                                            <label className="text-[10px] font-bold uppercase tracking-wider text-light-text-secondary block mb-1">
                                                                Translation Name (Optional)
                                                            </label>
                                                            <input
                                                                type="text"
                                                                data-testid="custom-bible-name-input"
                                                                value={customImportName}
                                                                onChange={(e) => setCustomImportName(e.target.value)}
                                                                placeholder="Auto-detected from file"
                                                                className="w-full px-3 py-1.5 bg-light-surface dark:bg-dark-surface border border-light-border dark:border-dark-border rounded-lg text-xs text-light-text-primary dark:text-dark-text-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                                                            />
                                                        </div>
                                                        <div>
                                                            <label className="text-[10px] font-bold uppercase tracking-wider text-light-text-secondary block mb-1">
                                                                Code (Optional)
                                                            </label>
                                                            <input
                                                                type="text"
                                                                data-testid="custom-bible-abbrev-input"
                                                                maxLength={8}
                                                                value={customImportAbbrev}
                                                                onChange={(e) => setCustomImportAbbrev(e.target.value)}
                                                                placeholder="e.g. BBE"
                                                                className="w-full px-3 py-1.5 bg-light-surface dark:bg-dark-surface border border-light-border dark:border-dark-border rounded-lg text-xs uppercase text-light-text-primary dark:text-dark-text-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                                                            />
                                                        </div>
                                                    </div>

                                                    <div className="flex flex-col items-center gap-2">
                                                        <div className="w-12 h-12 bg-light-background dark:bg-dark-background rounded-2xl flex items-center justify-center text-primary shadow-sm">
                                                            <FileArchive size={24} />
                                                        </div>
                                                        <div className="px-2">
                                                            <p className="text-sm font-bold text-light-text-primary dark:text-dark-text-primary">
                                                                Upload .XML, .ZIP, .USFM/.SFM, or .JSON
                                                            </p>
                                                            <p className="text-xs text-light-text-secondary mt-0.5 max-w-md mx-auto">
                                                                Supports <b>Zefania, OSIS, Beblia &amp; OpenSong .xml</b>, zipped archives (<b>.zip</b>), <b>.usfm/.sfm</b> books, and Bible <b>.json</b> formats.
                                                            </p>
                                                            <p className="text-[10px] text-light-text-disabled mt-1.5 max-w-md mx-auto">
                                                                Imported files stay 100% private and AES-256 encrypted on your device. Please only import public-domain files or texts you have permission to use.
                                                            </p>
                                                        </div>
                                                    </div>

                                                    <label className={`px-6 py-2.5 bg-primary text-[#121212] rounded-xl text-xs font-black shadow-lg shadow-primary/20 hover:opacity-90 active:scale-95 transition-all cursor-pointer inline-flex items-center gap-2 ${importingState ? 'opacity-50 pointer-events-none' : ''}`}>
                                                        <Upload size={15} />
                                                        Choose File(s)
                                                        <input
                                                            type="file"
                                                            multiple
                                                            data-testid="custom-bible-file-input"
                                                            className="hidden"
                                                            disabled={importingState !== null}
                                                            accept=".zip,.xml,.osis,.json,.usfm,.sfm"
                                                            onChange={(e) => {
                                                                if (e.target.files && e.target.files.length > 0) {
                                                                    handleManualImport(e.target.files);
                                                                }
                                                                e.target.value = '';
                                                            }}
                                                        />
                                                    </label>
                                                </div>
                                            </section>

                                            <section className="space-y-4">
                                                <div className="flex items-center justify-between p-4 bg-light-background dark:bg-dark-background/40 rounded-xl border border-light-border dark:border-dark-border group">
                                                    <div>
                                                        <p className="text-sm font-bold text-light-text-primary dark:text-dark-text-primary">Verse Hover Previews</p>
                                                        <p className="text-xs text-light-text-secondary group-hover:text-light-text-primary transition-colors">Show floating preview when hovering linked references</p>
                                                    </div>
                                                    <button
                                                        onClick={() => toggleVerseHoverPreviews()}
                                                        className={`w-12 h-6 rounded-full p-1 transition-all flex items-center shrink-0 ${verseHoverPreviews ? 'bg-primary shadow-lg shadow-primary/20' : 'bg-gray-300 dark:bg-gray-700'}`}
                                                    >
                                                        <div className={`w-4 h-4 bg-white rounded-full shadow-md transition-all ${verseHoverPreviews ? 'translate-x-6' : 'translate-x-0'}`} />
                                                    </button>
                                                </div>
                                            </section>
                                        </>
                                    )}

                                    {activeTab === 'audio' && <AudioSettingsTab />}

                                    {activeTab === 'editor' && (
                                        <>
                                            <section className="grid grid-cols-2 gap-8">
                                                <div className="space-y-4">
                                                    <h4 className="text-sm font-bold uppercase tracking-wider text-light-text-secondary dark:text-dark-text-secondary">Typography</h4>
                                                    <div className="space-y-4">
                                                        <div>
                                                            <label className="text-xs font-medium mb-1.5 block text-light-text-primary dark:text-dark-text-primary">Font Family</label>
                                                            <div className="flex bg-light-background dark:bg-dark-background p-1 rounded-lg border border-light-border dark:border-dark-border">
                                                                {['sans', 'serif'].map((f) => (
                                                                    <button
                                                                        key={f}
                                                                        onClick={() => updateSettings({ editorFontFamily: f as any })}
                                                                        className={`flex-1 py-1.5 text-xs font-medium rounded capitalize transition-all ${settings.editorFontFamily === f ? 'bg-light-surface dark:bg-dark-surface shadow-sm text-primary' : 'text-light-text-secondary'
                                                                            }`}
                                                                    >
                                                                        {f}
                                                                    </button>
                                                                ))}
                                                            </div>
                                                        </div>
                                                        <div className="flex gap-4">
                                                            <div className="flex-1">
                                                                <label className="text-xs font-medium mb-1.5 block text-light-text-primary dark:text-dark-text-primary">Font Size ({settings.editorFontSize}px)</label>
                                                                <input
                                                                    type="range" min="12" max="24" step="1"
                                                                    value={settings.editorFontSize}
                                                                    onChange={(e) => updateSettings({ editorFontSize: Number(e.target.value) })}
                                                                    className="w-full h-1.5 bg-gray-200 dark:bg-gray-700 rounded-lg appearance-none cursor-pointer accent-primary"
                                                                />
                                                            </div>
                                                            <div className="flex-1">
                                                                <label className="text-xs font-medium mb-1.5 block text-light-text-primary dark:text-dark-text-primary">Default Line Spacing ({settings.editorLineSpacing})</label>
                                                                <input
                                                                    type="range" min="1" max="2.5" step="0.1"
                                                                    value={settings.editorLineSpacing}
                                                                    onChange={(e) => updateSettings({ editorLineSpacing: Number(e.target.value) })}
                                                                    className="w-full h-1.5 bg-gray-200 dark:bg-gray-700 rounded-lg appearance-none cursor-pointer accent-primary"
                                                                />
                                                            </div>
                                                            <div className="flex-1">
                                                                <label className="text-xs font-medium mb-1.5 block text-light-text-primary dark:text-dark-text-primary">Default Paragraph Gap ({settings.editorParagraphSpacing.toFixed(2)}em)</label>
                                                                <input
                                                                    type="range" min="0.15" max="1.6" step="0.05"
                                                                    value={settings.editorParagraphSpacing}
                                                                    onChange={(e) => updateSettings({ editorParagraphSpacing: Number(e.target.value) })}
                                                                    className="w-full h-1.5 bg-gray-200 dark:bg-gray-700 rounded-lg appearance-none cursor-pointer accent-primary"
                                                                />
                                                            </div>
                                                        </div>
                                                        <div className="pt-2 space-y-3 border-t border-light-border dark:border-dark-border">
                                                            <div>
                                                                <label className="text-xs font-medium mb-1.5 block text-light-text-primary dark:text-dark-text-primary">Paper Size (Page Guides, PDF & Word)</label>
                                                                <div className="flex bg-light-background dark:bg-dark-background p-1 rounded-lg border border-light-border dark:border-dark-border gap-1">
                                                                    {([
                                                                        { id: 'a4', label: 'A4 (210 × 297 mm)' },
                                                                        { id: 'letter', label: 'US Letter (8.5 × 11 in)' },
                                                                    ] as const).map((opt) => (
                                                                        <button
                                                                            key={opt.id}
                                                                            type="button"
                                                                            data-testid={`settings-paper-${opt.id}`}
                                                                            onClick={() => updateSettings({ paperSize: opt.id })}
                                                                            className={`flex-1 py-1.5 px-2 text-xs font-bold rounded transition-all cursor-pointer ${
                                                                                settings.paperSize === opt.id
                                                                                    ? 'bg-light-surface dark:bg-dark-surface shadow-sm text-primary'
                                                                                    : 'text-light-text-secondary hover:text-light-text-primary'
                                                                            }`}
                                                                        >
                                                                            {opt.label}
                                                                        </button>
                                                                    ))}
                                                                </div>
                                                            </div>
                                                            <div className="flex items-center justify-between">
                                                                <div>
                                                                    <p className="text-xs font-bold text-light-text-primary dark:text-dark-text-primary">Show Visual Page Guides</p>
                                                                    <p className="text-[11px] text-light-text-secondary">Subtle dashed Page 2, Page 3… lines while writing</p>
                                                                </div>
                                                                <button
                                                                    type="button"
                                                                    data-testid="settings-toggle-page-guides"
                                                                    onClick={() => updateSettings({ showPageGuides: !settings.showPageGuides })}
                                                                    className={`px-3 py-1 rounded-lg text-[11px] font-black uppercase cursor-pointer transition-colors ${
                                                                        settings.showPageGuides
                                                                            ? 'bg-primary text-[#121212]'
                                                                            : 'border border-light-border dark:border-dark-border text-light-text-secondary'
                                                                    }`}
                                                                >
                                                                    {settings.showPageGuides ? 'On' : 'Off'}
                                                                </button>
                                                            </div>
                                                        </div>
                                                    </div>
                                                </div>
                                                <div className="space-y-4">
                                                    <h4 className="text-sm font-bold uppercase tracking-wider text-light-text-secondary dark:text-dark-text-secondary">Writing Layout</h4>
                                                    <div className="flex bg-light-background dark:bg-dark-background p-1 rounded-lg border border-light-border dark:border-dark-border">
                                                        {['centered', 'full'].map((l) => (
                                                            <button
                                                                key={l}
                                                                onClick={() => updateSettings({ writingLayout: l as any })}
                                                                className={`flex-1 py-2 text-sm font-medium rounded capitalize transition-all ${settings.writingLayout === l ? 'bg-light-surface dark:bg-dark-surface shadow-sm text-primary' : 'text-light-text-secondary hover:text-light-text-primary'
                                                                    }`}
                                                            >
                                                                {l}
                                                            </button>
                                                        ))}
                                                    </div>
                                                </div>
                                            </section>

                                            <section className="space-y-6">
                                                <div className="flex items-center justify-between p-4 bg-light-background dark:bg-dark-background rounded-xl border border-light-border dark:border-dark-border group">
                                                    <div className="text-light-text-primary dark:text-dark-text-primary">
                                                        <p className="text-sm font-bold">Enable Auto-Save</p>                                                        <p className="text-xs text-light-text-secondary">Automatically save changes as you type</p>
                                                    </div>
                                                    <button
                                                        onClick={() => updateSettings({ enableAutoSave: !settings.enableAutoSave })}
                                                        className={`w-12 h-6 rounded-full p-1 transition-all flex items-center ${settings.enableAutoSave ? 'bg-primary shadow-lg shadow-primary/20' : 'bg-gray-300 dark:bg-gray-700'}`}
                                                    >
                                                        <div className={`w-4 h-4 bg-white rounded-full shadow-md transition-all ${settings.enableAutoSave ? 'translate-x-6' : 'translate-x-0'}`} />
                                                    </button>
                                                </div>

                                                <div className="flex items-center justify-between">
                                                    <div className="text-light-text-primary dark:text-dark-text-primary">
                                                        <p className="text-sm font-bold">Auto-save Frequency</p>
                                                        <p className="text-xs text-light-text-secondary">Delay before saving changes to local database</p>
                                                    </div>
                                                    <div className="flex items-center gap-2">
                                                        <input
                                                            type="number"
                                                            value={settings.autoSaveFrequency}
                                                            onChange={(e) => updateSettings({ autoSaveFrequency: Number(e.target.value) })}
                                                            disabled={!settings.enableAutoSave}
                                                            className="w-20 p-2 bg-light-background dark:bg-dark-background border border-light-border dark:border-dark-border rounded-lg text-sm text-center text-light-text-primary dark:text-dark-text-primary disabled:opacity-50 disabled:cursor-not-allowed"
                                                        />
                                                        <span className="text-xs text-light-text-disabled">ms</span>
                                                    </div>
                                                </div>

                                                <div className="flex items-center justify-between p-4 bg-light-background dark:bg-dark-background rounded-xl border border-light-border dark:border-dark-border">
                                                    <div className="text-light-text-primary dark:text-dark-text-primary">
                                                        <p className="text-sm font-bold">Markdown Support</p>
                                                        <p className="text-xs text-light-text-secondary">Use ### for headers, * for lists, etc.</p>
                                                    </div>
                                                    <button
                                                        onClick={() => updateSettings({ markdownSupport: !settings.markdownSupport })}
                                                        className={`w-12 h-6 rounded-full p-1 transition-all flex items-center ${settings.markdownSupport ? 'bg-primary' : 'bg-gray-300 dark:bg-gray-700'}`}
                                                    >
                                                        <div className={`w-4 h-4 bg-white rounded-full shadow-md transition-all ${settings.markdownSupport ? 'translate-x-6' : 'translate-x-0'}`} />
                                                    </button>
                                                </div>
                                            </section>
                                        </>
                                    )}

                                    {activeTab === 'support' && (
                                        <>
                                            <section className="p-5 rounded-2xl border border-primary/20 bg-primary/5 text-center space-y-2">
                                                <p className="text-[10px] font-black uppercase tracking-[0.2em] text-primary">
                                                    Why &ldquo;Parchments&rdquo;?
                                                </p>
                                                <blockquote className="font-serif italic text-sm text-light-text-primary dark:text-dark-text-primary leading-relaxed max-w-xl mx-auto">
                                                    &ldquo;The cloke that I left at Troas with Carpus, when thou comest, bring with thee, and the books, but especially the parchments.&rdquo;
                                                </blockquote>
                                                <p className="text-[10px] font-mono uppercase tracking-widest text-primary/90">
                                                    2 Timothy 4:13 &middot; KJV
                                                </p>
                                            </section>

                                            <section className="space-y-6">
                                                {/* Header Banner */}
                                                <div className="flex items-start gap-4 p-5 bg-primary/5 border border-primary/20 rounded-2xl">
                                                    <div className="p-3 bg-primary text-white rounded-xl shadow-lg shadow-primary/20 shrink-0">
                                                        <Info size={22} />
                                                    </div>
                                                    <div>
                                                        <h4 className="text-md font-bold text-light-text-primary dark:text-dark-text-primary">Diagnostic Feedback Center</h4>
                                                        <p className="text-xs text-light-text-secondary mt-1 leading-relaxed">
                                                            Your feedback shapes Parchments. Use this secure, local-first console to submit bug reports, share suggestions, or copy complete system diagnostics for troubleshooting.
                                                        </p>
                                                    </div>
                                                </div>

                                                {/* Category Pills */}
                                                <div className="space-y-2">
                                                    <label className="text-[10px] font-black uppercase tracking-wider text-light-text-secondary dark:text-dark-text-secondary">
                                                        Select Feedback Type
                                                    </label>
                                                    <div className="flex flex-wrap gap-2">
                                                        {[
                                                            { id: 'bug', label: 'Bug Report', icon: AlertTriangle, color: 'text-red-500 bg-red-500/10 border-red-500/30 ring-red-500/20' },
                                                            { id: 'suggestion', label: 'Feature Idea', icon: Cpu, color: 'text-amber-500 bg-amber-500/10 border-amber-500/30 ring-amber-500/20' },
                                                            { id: 'question', label: 'Question', icon: Search, color: 'text-blue-500 bg-blue-500/10 border-blue-500/30 ring-blue-500/20' },
                                                            { id: 'praise', label: 'Praise', icon: Zap, color: 'text-rose-500 bg-rose-500/10 border-rose-500/30 ring-rose-500/20' }
                                                        ].map((cat) => {
                                                            const Icon = cat.icon;
                                                            const isSelected = feedbackType === cat.id;
                                                            return (
                                                                <button
                                                                    key={cat.id}
                                                                    onClick={() => setFeedbackType(cat.id as any)}
                                                                    className={`flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs font-bold transition-all duration-200 active:scale-95 cursor-pointer ${
                                                                        isSelected
                                                                            ? `${cat.color} border-current ring-2`
                                                                            : 'border-light-border dark:border-dark-border text-light-text-secondary dark:text-dark-text-secondary hover:bg-light-background dark:hover:bg-dark-background hover:text-light-text-primary dark:hover:text-dark-text-primary'
                                                                    }`}
                                                                >
                                                                    <Icon size={14} />
                                                                    <span>{cat.label}</span>
                                                                </button>
                                                            );
                                                        })}
                                                    </div>
                                                </div>

                                                {/* Contact Details Grid */}
                                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                                    <div className="space-y-2">
                                                        <label className="text-[10px] font-black uppercase tracking-wider text-light-text-secondary dark:text-dark-text-secondary">
                                                            Your Name (Optional)
                                                        </label>
                                                        <input
                                                            type="text"
                                                            value={userName}
                                                            onChange={(e) => setUserName(e.target.value)}
                                                            placeholder="Patrick Udoh"
                                                            className="w-full px-4 py-2.5 bg-light-background dark:bg-dark-background/40 border border-light-border dark:border-dark-border rounded-xl text-xs placeholder-light-text-disabled dark:placeholder-dark-text-secondary/50 focus:outline-none focus:ring-2 focus:ring-primary/20 text-light-text-primary dark:text-dark-text-primary transition-all"
                                                        />
                                                    </div>
                                                    <div className="space-y-2">
                                                        <label className="text-[10px] font-black uppercase tracking-wider text-light-text-secondary dark:text-dark-text-secondary">
                                                            Your Email (Optional)
                                                        </label>
                                                        <input
                                                            type="email"
                                                            value={userEmail}
                                                            onChange={(e) => setUserEmail(e.target.value)}
                                                            placeholder="patrick@example.com"
                                                            className="w-full px-4 py-2.5 bg-light-background dark:bg-dark-background/40 border border-light-border dark:border-dark-border rounded-xl text-xs placeholder-light-text-disabled dark:placeholder-dark-text-secondary/50 focus:outline-none focus:ring-2 focus:ring-primary/20 text-light-text-primary dark:text-dark-text-primary transition-all"
                                                        />
                                                    </div>
                                                </div>

                                                {/* Bug Metrics Panel */}
                                                {feedbackType === 'bug' && (
                                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 bg-red-500/5 border border-red-500/10 rounded-2xl transition-all">
                                                        <div className="space-y-2">
                                                            <label className="text-[9px] font-black uppercase tracking-wider text-red-500 dark:text-red-400 block">
                                                                Bug Severity
                                                            </label>
                                                            <div className="flex gap-2">
                                                                {[
                                                                    { id: 'minor', label: 'Minor ⚙️' },
                                                                    { id: 'major', label: 'Major ⚠️' },
                                                                    { id: 'critical', label: 'Critical 🚨' }
                                                                ].map(opt => (
                                                                    <button
                                                                        key={opt.id}
                                                                        type="button"
                                                                        onClick={() => setBugSeverity(opt.id as any)}
                                                                        className={`flex-1 py-1.5 px-2 rounded-lg border text-[10px] font-bold transition-all duration-200 cursor-pointer ${
                                                                            bugSeverity === opt.id
                                                                                ? 'bg-red-500 text-white border-red-500 shadow-sm shadow-red-500/20'
                                                                                : 'border-light-border dark:border-dark-border text-light-text-secondary dark:text-dark-text-secondary hover:bg-light-background dark:hover:bg-dark-background'
                                                                        }`}
                                                                    >
                                                                        {opt.label}
                                                                    </button>
                                                                ))}
                                                            </div>
                                                        </div>
                                                        <div className="space-y-2">
                                                            <label className="text-[9px] font-black uppercase tracking-wider text-red-500 dark:text-red-400 block">
                                                                Bug Frequency
                                                            </label>
                                                            <div className="flex gap-2">
                                                                {[
                                                                    { id: 'one_off', label: 'Once 📍' },
                                                                    { id: 'intermittent', label: 'Sometimes 🔀' },
                                                                    { id: 'constant', label: 'Constant 🔄' }
                                                                ].map(opt => (
                                                                    <button
                                                                        key={opt.id}
                                                                        type="button"
                                                                        onClick={() => setBugFrequency(opt.id as any)}
                                                                        className={`flex-1 py-1.5 px-2 rounded-lg border text-[10px] font-bold transition-all duration-200 cursor-pointer ${
                                                                            bugFrequency === opt.id
                                                                                ? 'bg-red-500 text-white border-red-500 shadow-sm shadow-red-500/20'
                                                                                : 'border-light-border dark:border-dark-border text-light-text-secondary dark:text-dark-text-secondary hover:bg-light-background dark:hover:bg-dark-background'
                                                                        }`}
                                                                    >
                                                                        {opt.label}
                                                                    </button>
                                                                ))}
                                                            </div>
                                                        </div>
                                                    </div>
                                                )}

                                                {/* Textarea Message */}
                                                <div className="space-y-2">
                                                    <label className="text-[10px] font-black uppercase tracking-wider text-light-text-secondary dark:text-dark-text-secondary">
                                                        Your Message
                                                    </label>
                                                    <textarea
                                                        value={feedbackMessage}
                                                        onChange={(e) => setFeedbackMessage(e.target.value)}
                                                        rows={4}
                                                        placeholder={
                                                            feedbackType === 'bug'
                                                                ? 'What went wrong? Please share step-by-step how to trigger the issue...'
                                                                : feedbackType === 'suggestion'
                                                                ? 'What awesome feature or improvement are you dreaming of? Let us know...'
                                                                : feedbackType === 'question'
                                                                ? 'What are you stuck on or curious about? We are happy to help...'
                                                                : 'We love hearing from you! What has been your favorite part of Parchments?'
                                                        }
                                                        className="w-full p-4 bg-light-background dark:bg-dark-background/40 border border-light-border dark:border-dark-border rounded-2xl text-xs placeholder-light-text-disabled dark:placeholder-dark-text-secondary/50 focus:outline-none focus:ring-2 focus:ring-primary/20 text-light-text-primary dark:text-dark-text-primary resize-y min-h-[100px] transition-all"
                                                    />
                                                </div>

                                                {/* Toggle & Collapsible Drawer */}
                                                <div className="space-y-3">
                                                    <div className="flex items-center justify-between p-4 bg-light-background dark:bg-dark-background/20 border border-light-border dark:border-dark-border rounded-2xl">
                                                        <div className="flex items-start gap-2.5">
                                                            <Shield size={18} className="text-primary mt-0.5 shrink-0" />
                                                            <div>
                                                                <p className="text-xs font-bold text-light-text-primary dark:text-dark-text-primary">Attach Local Diagnostics</p>
                                                                <p className="text-[10px] text-light-text-secondary mt-0.5 leading-relaxed">
                                                                    Includes anonymized app version, database sizes, error traces, and active note structures.
                                                                </p>
                                                            </div>
                                                        </div>
                                                        <button
                                                            onClick={() => setIncludeDiagnostics(!includeDiagnostics)}
                                                            className={`w-10 h-6 rounded-full p-0.5 transition-all flex items-center shrink-0 cursor-pointer ${
                                                                includeDiagnostics ? 'bg-primary shadow-sm shadow-primary/20' : 'bg-gray-300 dark:bg-gray-700'
                                                            }`}
                                                        >
                                                            <div className={`w-5 h-5 bg-white rounded-full shadow-md transition-all ${includeDiagnostics ? 'translate-x-4' : 'translate-x-0'}`} />
                                                        </button>
                                                    </div>

                                                    {includeDiagnostics && diagnosticData && (
                                                        <div className="border border-light-border dark:border-dark-border rounded-2xl overflow-hidden bg-light-background/5 dark:bg-dark-background/5">
                                                            <button
                                                                onClick={() => setShowDiagnosticPreview(!showDiagnosticPreview)}
                                                                className="w-full flex items-center justify-between px-4 py-3 text-xs font-bold text-light-text-secondary dark:text-dark-text-secondary hover:bg-light-background/20 dark:hover:bg-dark-background/20 transition-colors cursor-pointer"
                                                            >
                                                                <span className="flex items-center gap-1.5 uppercase tracking-wider text-[9px] font-black">
                                                                    <Database size={12} /> Preview Diagnostic Details
                                                                </span>
                                                                <span className="text-[9px] uppercase font-black text-primary">
                                                                    {showDiagnosticPreview ? 'Hide Details ▲' : 'Show Details ▼'}
                                                                </span>
                                                            </button>
                                                            {showDiagnosticPreview && (
                                                                <div className="border-t border-light-border dark:border-dark-border p-4 text-[10px] font-mono leading-relaxed bg-light-background dark:bg-black/25 text-light-text-secondary dark:text-dark-text-secondary overflow-y-auto max-h-[220px] custom-scrollbar space-y-3">
                                                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2">
                                                                        <div><span className="text-light-text-disabled uppercase font-bold text-[8px] block tracking-wide">Contact User</span> {userName ? `${userName} (${userEmail || 'No Email'})` : 'Anonymous'}</div>
                                                                        <div><span className="text-light-text-disabled uppercase font-bold text-[8px] block tracking-wide">App Version</span> {diagnosticData.appVersion}</div>
                                                                        <div><span className="text-light-text-disabled uppercase font-bold text-[8px] block tracking-wide">Platform</span> {diagnosticData.platform}</div>
                                                                        <div className="col-span-1 sm:col-span-2"><span className="text-light-text-disabled uppercase font-bold text-[8px] block tracking-wide">Acceleration Engine</span> {diagnosticData.engine || 'Universal Web Engine'}</div>
                                                                        <div><span className="text-light-text-disabled uppercase font-bold text-[8px] block tracking-wide">Active Theme</span> {diagnosticData.settings.theme}</div>
                                                                        <div><span className="text-light-text-disabled uppercase font-bold text-[8px] block tracking-wide">Database Notes</span> {diagnosticData.database.notes}</div>
                                                                        <div><span className="text-light-text-disabled uppercase font-bold text-[8px] block tracking-wide">Database Folders</span> {diagnosticData.database.folders}</div>
                                                                        <div className="col-span-1 sm:col-span-2"><span className="text-light-text-disabled uppercase font-bold text-[8px] block tracking-wide">Installed Bibles</span> {diagnosticData.database.installedBibles}</div>
                                                                        <div><span className="text-light-text-disabled uppercase font-bold text-[8px] block tracking-wide">Storage Used</span> {diagnosticData.storage.estimatedUsage}</div>
                                                                        <div><span className="text-light-text-disabled uppercase font-bold text-[8px] block tracking-wide">AI Features Active</span> {diagnosticData.settings.aiFeaturesEnabled ? 'Yes' : 'No'}</div>
                                                                    </div>
                                                                    
                                                                    {diagnosticData.activeNoteStructure && (
                                                                        <div className="border-t border-light-border dark:border-dark-border/20 pt-2">
                                                                            <span className="text-light-text-disabled uppercase font-bold text-[8px] block tracking-wide mb-1">Active Note Structure (Privacy-Redacted)</span>
                                                                            <pre className="p-2 bg-light-background dark:bg-black/10 rounded border border-light-border/50 dark:border-dark-border/10 overflow-x-auto text-[9px] whitespace-pre-wrap">{diagnosticData.activeNoteStructure}</pre>
                                                                        </div>
                                                                    )}

                                                                    {diagnosticData.runtimeErrors && (
                                                                        <div className="border-t border-light-border dark:border-dark-border/20 pt-2">
                                                                            <span className="text-red-500 uppercase font-bold text-[8px] block tracking-wide mb-1">Session Console Exceptions ({diagnosticData.runtimeErrors.length})</span>
                                                                            <pre className="p-2 bg-red-500/5 dark:bg-red-950/10 rounded border border-red-500/10 overflow-x-auto text-[9px] text-red-600 dark:text-red-400 whitespace-pre-wrap">{diagnosticData.runtimeErrors.join('\n\n')}</pre>
                                                                        </div>
                                                                    )}
                                                                </div>
                                                            )}
                                                        </div>
                                                    )}
                                                </div>

                                                {/* Submit Buttons */}
                                                <div className="flex gap-3">
                                                    <button
                                                        onClick={handleSendEmail}
                                                        className="flex-1 py-3 px-4 bg-primary text-white text-xs font-bold rounded-xl shadow-lg shadow-primary/20 hover:opacity-90 active:scale-[0.98] transition-all flex items-center justify-center gap-2 cursor-pointer"
                                                    >
                                                        <Edit3 size={14} /> Send Email
                                                    </button>
                                                    <button
                                                        onClick={handleCopyReport}
                                                        className="py-3 px-4 bg-light-background dark:bg-dark-background/60 border border-light-border dark:border-dark-border text-light-text-primary dark:text-dark-text-primary text-xs font-bold rounded-xl hover:bg-light-surface dark:hover:bg-dark-surface active:scale-[0.98] transition-all flex items-center justify-center gap-2 cursor-pointer"
                                                    >
                                                        {isCopying ? (
                                                            <>
                                                                <Check size={14} className="text-green-500" />
                                                                <span className="text-green-500">Copied!</span>
                                                            </>
                                                        ) : (
                                                            <>
                                                                <Copy size={14} />
                                                                <span>Copy Markdown Report</span>
                                                            </>
                                                        )}
                                                    </button>
                                                </div>

                                                {/* Application Updates */}
                                                <div className="space-y-3 pt-5 border-t border-light-border dark:border-dark-border">
                                                    <h4 className="text-[10px] font-black uppercase tracking-wider text-light-text-secondary dark:text-dark-text-secondary">Application Updates</h4>
                                                    <div className="p-4 bg-light-background dark:bg-dark-background border border-light-border dark:border-dark-border rounded-xl flex flex-col sm:flex-row items-center justify-between gap-4">
                                                        <div>
                                                            <p className="text-xs font-bold text-light-text-primary dark:text-dark-text-primary flex items-center gap-1.5 animate-pulse">
                                                                <Cpu size={14} className="text-primary" />
                                                                <span>{isTauri ? 'Desktop Update Center' : 'Update Center'}</span>
                                                            </p>
                                                            <p className="text-[10px] text-light-text-secondary mt-1">Check for the latest Parchments releases, security updates, and enhancements.</p>
                                                        </div>
                                                        <button
                                                            onClick={handleCheckForUpdates}
                                                            disabled={updateChecking}
                                                            className="px-5 py-2 bg-primary text-white rounded-xl text-xs font-bold shadow-lg shadow-primary/20 hover:opacity-90 active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed transition-all flex items-center gap-2 cursor-pointer"
                                                        >
                                                            {updateChecking ? (
                                                                <>
                                                                    <CircularProgress size={12} className="text-white" />
                                                                    <span>Checking...</span>
                                                                </>
                                                            ) : (
                                                                <>
                                                                    <Download size={12} />
                                                                    <span>Check for Updates</span>
                                                                </>
                                                            )}
                                                        </button>
                                                    </div>
                                                    {updateStatus && (
                                                        <p className="text-[10px] text-primary font-black uppercase tracking-wide px-1 mt-1">{updateStatus}</p>
                                                    )}
                                                </div>

                                                {/* Acceleration & Engine Architecture */}
                                                <div className="space-y-3 pt-5 border-t border-light-border dark:border-dark-border">
                                                    <h4 className="text-[10px] font-black uppercase tracking-wider text-light-text-secondary dark:text-dark-text-secondary">Execution & Acceleration Engine</h4>
                                                    <div className="p-4 bg-light-background dark:bg-dark-background border border-light-border dark:border-dark-border rounded-xl flex flex-col sm:flex-row items-center justify-between gap-4">
                                                        <div className="flex items-center gap-3">
                                                            <div className={`p-2.5 rounded-xl ${engineInfo ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400' : 'bg-blue-500/10 text-blue-600 dark:text-blue-400'}`}>
                                                                <Cpu size={20} />
                                                            </div>
                                                            <div>
                                                                <p className="text-xs font-bold text-light-text-primary dark:text-dark-text-primary flex items-center gap-2">
                                                                    <span>{engineInfo ? engineInfo.engine : 'Universal Web Engine'}</span>
                                                                    <span className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider ${
                                                                        engineInfo 
                                                                            ? 'bg-amber-500/20 text-amber-700 dark:text-amber-300' 
                                                                            : 'bg-blue-500/20 text-blue-700 dark:text-blue-300'
                                                                    }`}>
                                                                        {engineInfo ? 'Hardware Accelerated' : 'Isomorphic Universal'}
                                                                    </span>
                                                                </p>
                                                                <p className="text-[10px] text-light-text-secondary mt-0.5">
                                                                    {engineInfo 
                                                                        ? `${engineInfo.os.toUpperCase()} • ${engineInfo.arch} • ${engineInfo.cpu_cores} parallel CPU worker threads active`
                                                                        : 'Standard Web Worker concurrency & IndexedDB persistence active.'}
                                                                </p>
                                                            </div>
                                                        </div>
                                                        <div className="text-right shrink-0">
                                                            <span className="text-[10px] font-mono font-bold text-light-text-secondary dark:text-dark-text-secondary px-2.5 py-1 rounded-lg bg-light-surface dark:bg-dark-surface border border-light-border dark:border-dark-border">
                                                                {engineInfo ? `${engineInfo.arch} / ${engineInfo.cpu_cores} Cores` : 'Wasm / WebWorker'}
                                                            </span>
                                                        </div>
                                                    </div>
                                                </div>

                                                {/* Data Sources & Open Licenses */}
                                                <div data-testid="settings-data-licenses" className="space-y-3 pt-5 border-t border-light-border dark:border-dark-border">
                                                    <h4 className="text-[10px] font-black uppercase tracking-wider text-light-text-secondary dark:text-dark-text-secondary">
                                                        Data Sources &amp; Open Licenses
                                                    </h4>
                                                    <div className="p-4 bg-light-background dark:bg-dark-background border border-light-border dark:border-dark-border rounded-xl space-y-3 text-xs">
                                                        <div className="space-y-1">
                                                            <div className="flex items-center justify-between gap-2">
                                                                <span className="font-bold text-light-text-primary dark:text-dark-text-primary">
                                                                    STEPBible Interlinear, Morphology &amp; Lexicons
                                                                </span>
                                                                <span className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase bg-primary/15 text-amber-800 dark:text-amber-300">
                                                                    CC BY 4.0
                                                                </span>
                                                            </div>
                                                            <p className="text-[11px] text-light-text-secondary dark:text-dark-text-secondary leading-relaxed">
                                                                Hebrew OT (TAHOT), Greek NT (TAGNT), morphology codes, and Greek lexicon (TBESG) created by Tyndale House, Cambridge &amp;{' '}
                                                                <a href="https://www.stepbible.org" target="_blank" rel="noreferrer" className="underline hover:text-primary">
                                                                    STEPBible.org
                                                                </a>{' '}
                                                                (
                                                                <a href="https://STEPBible.github.io/STEPBible-Data" target="_blank" rel="noreferrer" className="underline hover:text-primary">
                                                                    STEPBible-Data
                                                                </a>
                                                                ).
                                                            </p>
                                                        </div>

                                                        <div className="space-y-1 pt-2.5 border-t border-light-border/60 dark:border-dark-border/60">
                                                            <div className="flex items-center justify-between gap-2">
                                                                <span className="font-bold text-light-text-primary dark:text-dark-text-primary">
                                                                    Open Scriptures Strong&apos;s Lexicon
                                                                </span>
                                                                <span className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase bg-primary/15 text-amber-800 dark:text-amber-300">
                                                                    CC-BY-SA
                                                                </span>
                                                            </div>
                                                            <p className="text-[11px] text-light-text-secondary dark:text-dark-text-secondary leading-relaxed">
                                                                Hebrew definitions, derivations &amp; pronunciations and Greek root derivations adapted from{' '}
                                                                <a href="https://github.com/openscriptures/strongs" target="_blank" rel="noreferrer" className="underline hover:text-primary">
                                                                    Open Scriptures
                                                                </a>{' '}
                                                                (Ulrik Petersen, David Instone-Brewer, David Troidl).
                                                            </p>
                                                        </div>

                                                        <div className="space-y-1 pt-2.5 border-t border-light-border/60 dark:border-dark-border/60">
                                                            <div className="flex items-center justify-between gap-2">
                                                                <span className="font-bold text-light-text-primary dark:text-dark-text-primary">
                                                                    OpenBible.info Cross-References (TSK)
                                                                </span>
                                                                <span className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase bg-primary/15 text-amber-800 dark:text-amber-300">
                                                                    CC BY 4.0
                                                                </span>
                                                            </div>
                                                            <p className="text-[11px] text-light-text-secondary dark:text-dark-text-secondary leading-relaxed">
                                                                Voted Scripture cross-references provided by{' '}
                                                                <a href="https://www.openbible.info/labs/cross-references/" target="_blank" rel="noreferrer" className="underline hover:text-primary">
                                                                    OpenBible.info
                                                                </a>{' '}
                                                                (expanding the Public Domain Treasury of Scripture Knowledge).
                                                            </p>
                                                        </div>

                                                        <div className="space-y-1 pt-2.5 border-t border-light-border/60 dark:border-dark-border/60">
                                                            <div className="flex items-center justify-between gap-2">
                                                                <span className="font-bold text-light-text-primary dark:text-dark-text-primary">
                                                                    Public Domain, CC0 &amp; Online Bibles
                                                                </span>
                                                                <span className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                                                                    CC0 / PD / YouVersion
                                                                </span>
                                                            </div>
                                                            <p className="text-[11px] text-light-text-secondary dark:text-dark-text-secondary leading-relaxed">
                                                                Berean Standard Bible (CC0 1.0 Public Domain), KJV/WEB/ASV/YLT/Darby/DRC/WLC/TR/LXX, Matthew Henry, JFB, Easton&apos;s &amp; Smith&apos;s Dictionaries, Nave&apos;s Topical Bible (Public Domain), plus optional online licensed translations streamed via YouVersion Platform.
                                                            </p>
                                                        </div>
                                                    </div>
                                                </div>

                                                {/* Links footer */}
                                                <div className="space-y-3 pt-5 border-t border-light-border dark:border-dark-border">
                                                    <h4 className="text-[10px] font-black uppercase tracking-wider text-light-text-secondary dark:text-dark-text-secondary">Documentation & Links</h4>
                                                    <div className="flex flex-wrap gap-3">
                                                        <button
                                                            onClick={() => {
                                                                onClose();
                                                                settings.toggleUserGuide();
                                                            }}
                                                            className="px-4 py-2 bg-primary/10 border border-primary/20 rounded-xl text-xs font-bold text-primary hover:bg-primary/20 transition-all flex items-center gap-2 cursor-pointer active:scale-95"
                                                        >
                                                            <BookOpen size={12} /> Open User Guide (F1)
                                                        </button>
                                                        <a
                                                            href="https://github.com/patrickudo2004/parchments/releases"
                                                            target="_blank"
                                                            rel="noopener noreferrer"
                                                            className="px-4 py-2 bg-light-background dark:bg-dark-background/50 border border-light-border dark:border-dark-border rounded-xl text-xs font-bold text-light-text-primary dark:text-dark-text-primary hover:bg-light-surface dark:hover:bg-dark-surface transition-all flex items-center gap-2"
                                                        >
                                                            <Zap size={12} /> Release Notes
                                                        </a>
                                                        <a
                                                            href="https://github.com/patrickudo2004/parchments"
                                                            target="_blank"
                                                            rel="noopener noreferrer"
                                                            className="px-4 py-2 bg-light-background dark:bg-dark-background/50 border border-light-border dark:border-dark-border rounded-xl text-xs font-bold text-light-text-primary dark:text-dark-text-primary hover:bg-light-surface dark:hover:bg-dark-surface transition-all flex items-center gap-2"
                                                        >
                                                            <Share2 size={12} /> Source Code
                                                        </a>
                                                    </div>
                                                </div>
                                            </section>
                                        </>
                                    )}

                                    {activeTab === 'storage' && (
                                        <>
                                            <section className="grid grid-cols-1 sm:grid-cols-2 gap-3 [&>div]:p-5 sm:[&>div]:p-6 [&>div]:border [&>div]:rounded-2xl transition-all">
                                                <div className="bg-light-background dark:bg-dark-background border-light-border dark:border-dark-border group hover:border-primary/30">
                                                    <div className="flex items-center gap-3 mb-4 text-light-text-primary dark:text-dark-text-primary">
                                                        <div className="p-2 bg-blue-100 dark:bg-blue-900/30 text-blue-600 rounded-lg">
                                                            <Upload size={20} />
                                                        </div>
                                                        <h4 className="font-bold text-sm">Backup Library</h4>
                                                    </div>
                                                    <p className="text-xs text-light-text-secondary mb-4">Export all notes, folders, and settings into a single file.</p>
                                                    <button
                                                        onClick={handleBackup}
                                                        className="w-full py-2 bg-white dark:bg-dark-surface border border-light-border dark:border-dark-border rounded-lg text-sm font-medium hover:bg-gray-50 dark:hover:bg-dark-background transition-colors flex items-center justify-center gap-2 text-light-text-primary dark:text-dark-text-primary"
                                                    >
                                                        <Download size={16} /> Export Now
                                                    </button>
                                                </div>
                                                <div className="bg-light-background dark:bg-dark-background border-light-border dark:border-dark-border group hover:border-primary/30">
                                                    <div className="flex items-center gap-3 mb-4 text-light-text-primary dark:text-dark-text-primary">
                                                        <div className="p-2 bg-green-100 dark:bg-green-900/30 text-green-600 rounded-lg">
                                                            <Database size={20} />
                                                        </div>
                                                        <h4 className="font-bold text-sm">Restore Data</h4>
                                                    </div>
                                                    <p className="text-xs text-light-text-secondary mb-4">Upload a previously exported .json backup file.</p>
                                                    <label className="w-full py-2 bg-white dark:bg-dark-surface border border-light-border dark:border-dark-border rounded-lg text-sm font-medium hover:bg-gray-50 dark:hover:bg-dark-background transition-colors flex items-center justify-center gap-2 cursor-pointer text-light-text-primary dark:text-dark-text-primary">
                                                        <Upload size={16} /> Upload Backup
                                                        <input
                                                            type="file"
                                                            className="hidden"
                                                            accept=".json"
                                                            onChange={(e) => {
                                                                const file = e.target.files?.[0];
                                                                if (file) handleRestore(file);
                                                            }}
                                                        />
                                                    </label>
                                                </div>
                                            </section>

                                            <section className="space-y-4 pt-4">
                                                <div className="flex items-center justify-between">
                                                    <h4 className="text-sm font-bold uppercase tracking-wider text-light-text-secondary dark:text-dark-text-secondary">Offline Manager</h4>
                                                    <div className="relative">
                                                        <input
                                                            type="text"
                                                            value={bibleSearchQuery}
                                                            onChange={(e) => setBibleSearchQuery(e.target.value)}
                                                            placeholder="Search..."
                                                            className="pl-8 pr-2 py-1 bg-light-background dark:bg-dark-background border border-light-border dark:border-dark-border rounded-lg text-[10px] focus:outline-none focus:ring-1 focus:ring-primary/20 text-light-text-primary dark:text-dark-text-primary"
                                                        />
                                                        <Search size={12} className="absolute left-2 top-1/2 -translate-y-1/2 text-light-text-disabled" />
                                                    </div>
                                                </div>
                                                <div className="space-y-1 max-h-[200px] overflow-y-auto custom-scrollbar pr-2">
                                                    {(() => {
                                                        const filtered = installedVersions.filter(v =>
                                                            v.name.toLowerCase().includes(bibleSearchQuery.toLowerCase()) ||
                                                            v.abbreviation.toLowerCase().includes(bibleSearchQuery.toLowerCase())
                                                        );

                                                        if (filtered.length === 0) {
                                                            return <p className="text-xs text-light-text-disabled italic p-3">No matching bibles.</p>;
                                                        }

                                                        return filtered.map((v: BibleVersion, idx) => {
                                                            return (
                                                                <div key={v.id || `off-${idx}`} className="flex items-center justify-between p-3 hover:bg-light-background dark:hover:bg-dark-background rounded-lg transition-colors group">
                                                                    <div className="flex items-center gap-3 text-light-text-primary dark:text-dark-text-primary">
                                                                        <div className="p-1.5 bg-gray-100 dark:bg-gray-800 rounded">
                                                                            <Database size={14} />
                                                                        </div>
                                                                        <div>
                                                                            <p className="text-sm font-medium">{v.name}</p>
                                                                            <p className="text-[10px] text-light-text-disabled uppercase font-bold tracking-tight">Bible • {v.abbreviation}</p>
                                                                        </div>
                                                                    </div>
                                                                    <div className="flex items-center gap-3">

                                                                        <button
                                                                            onClick={() => handleDeleteVersion(v.id)}
                                                                            className="text-xs text-red-500 font-bold opacity-85 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity hover:underline px-2 py-1 min-h-[34px]"
                                                                        >
                                                                            Delete
                                                                        </button>
                                                                    </div>
                                                                </div>
                                                            );
                                                        });
                                                    })()}

                                                    <div key="off-whisper-tiny" className="flex items-center justify-between p-3 hover:bg-light-background dark:hover:bg-dark-background rounded-lg transition-colors group text-light-text-primary dark:text-dark-text-primary">
                                                        <div className="flex items-center gap-3">
                                                            <div className="p-1.5 bg-green-500/10 text-green-600 dark:text-green-400 rounded">
                                                                <CheckCircle2 size={14} />
                                                            </div>
                                                            <div>
                                                                <p className="text-sm font-medium">Whisper AI (Tiny Speech Model)</p>
                                                                <p className="text-[10px] text-light-text-secondary uppercase font-bold tracking-tight">Pre-bundled • 43.3 MB • Zero Download</p>
                                                            </div>
                                                        </div>
                                                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-green-500/10 text-green-600 dark:text-green-400 uppercase tracking-wider">Pre-bundled</span>
                                                    </div>

                                                    <div key="off-minilm-semantic" className="flex items-center justify-between p-3 hover:bg-light-background dark:hover:bg-dark-background rounded-lg transition-colors group text-light-text-primary dark:text-dark-text-primary">
                                                        <div className="flex items-center gap-3">
                                                            <div className="p-1.5 bg-green-500/10 text-green-600 dark:text-green-400 rounded">
                                                                <CheckCircle2 size={14} />
                                                            </div>
                                                            <div>
                                                                <p className="text-sm font-medium">MiniLM Neural Semantic Search</p>
                                                                <p className="text-[10px] text-light-text-secondary uppercase font-bold tracking-tight">Pre-bundled • 23.8 MB • Zero Download</p>
                                                            </div>
                                                        </div>
                                                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-green-500/10 text-green-600 dark:text-green-400 uppercase tracking-wider">Pre-bundled</span>
                                                    </div>
                                                </div>
                                            </section>

                                            <section className="space-y-4 pt-6 border-t border-light-border dark:border-dark-border">
                                                <div className="flex items-center justify-between gap-3 p-4 bg-light-background dark:bg-dark-background rounded-xl border border-light-border dark:border-dark-border">
                                                    <div className="text-light-text-primary dark:text-dark-text-primary">
                                                        <div className="flex items-center gap-2 flex-wrap">
                                                            <p className="text-sm font-bold">Offline Dictation &amp; Accents AI</p>
                                                            <span className="px-1.5 py-0.5 bg-indigo-500/15 text-indigo-600 dark:text-indigo-300 text-[10px] font-bold rounded uppercase">
                                                                {settings.transcriptionTier === 'whisper-small-global'
                                                                    ? 'Whisper Small Multilingual'
                                                                    : settings.transcriptionTier === 'moonshine-fast'
                                                                        ? 'Moonshine Fast'
                                                                        : 'Bundled Tiny + Prompt'}
                                                            </span>
                                                        </div>
                                                        <p className="text-xs text-light-text-secondary mt-1">
                                                            Configure all 3 offline tiers (Bundled Tiny, Moonshine 25× Fast, and Whisper Small Multilingual for global accents) inside Audio &amp; Voices.
                                                        </p>
                                                    </div>
                                                    <button
                                                        type="button"
                                                        onClick={() => setActiveTab('audio')}
                                                        className="px-3 py-1.5 rounded-lg bg-primary/15 text-primary hover:bg-primary/25 text-xs font-bold shrink-0 cursor-pointer"
                                                    >
                                                        Configure Models
                                                    </button>
                                                </div>
                                            </section>

                                            <section className="space-y-4 pt-6 border-t border-light-border dark:border-dark-border">
                                                <div className="flex flex-col gap-3 p-4 bg-light-background dark:bg-dark-background rounded-xl border border-light-border dark:border-dark-border">
                                                    <div>
                                                        <h4 className="text-sm font-bold text-light-text-primary dark:text-dark-text-primary">Device Configuration</h4>
                                                        <p className="text-xs text-light-text-secondary mt-0.5">Identify this device during local Wi-Fi note collaboration.</p>
                                                    </div>
                                                    <div className="space-y-1.5">
                                                        <label className="text-xs font-bold text-light-text-primary dark:text-dark-text-primary">Local Device Name</label>
                                                        <input
                                                            type="text"
                                                            value={deviceName}
                                                            onChange={(e) => updateDeviceName(e.target.value)}
                                                            placeholder="e.g., Patrick's Laptop"
                                                            className="w-full px-4 py-2.5 bg-light-surface dark:bg-dark-surface border border-light-border dark:border-dark-border rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-primary/20 text-light-text-primary dark:text-dark-text-primary font-bold"
                                                        />
                                                    </div>
                                                </div>
                                            </section>

                                            <section className="mt-8 p-6 bg-red-50 dark:bg-red-900/10 border border-red-200 dark:border-red-900/30 rounded-2xl">
                                                <div className="flex items-start gap-4">
                                                    <div className="p-2 bg-red-100 dark:bg-red-900/30 text-red-600 rounded-lg shrink-0">
                                                        <AlertTriangle size={20} />
                                                    </div>
                                                    <div className="flex-1">
                                                        <h4 className="font-bold text-red-600">Danger Zone: Factory Reset</h4>
                                                        <p className="text-xs text-red-500/80 mt-1 mb-4 leading-relaxed">
                                                            Permanently delete all data stored in this browser. This includes all your notes, transcribed audio, and downloaded Bibles. This cannot be undone.
                                                        </p>
                                                        <button
                                                            onClick={handleFactoryReset}
                                                            className="px-6 py-2.5 bg-red-600 text-white rounded-xl text-sm font-bold shadow-lg shadow-red-600/20 hover:bg-red-700 active:scale-95 transition-all flex items-center gap-2"
                                                        >
                                                            <Trash2 size={16} /> Factory Reset Application
                                                        </button>
                                                    </div>
                                                </div>
                                            </section>
                                        </>
                                    )}
                                </motion.div>
                            </AnimatePresence>
                        </div>
                    </div>
                </motion.div>
            </div>

            <AlertModal
                key="settings-alert-modal"
                isOpen={alertConfig.isOpen}
                title={alertConfig.title}
                message={alertConfig.message}
                type={alertConfig.type}
                onClose={() => setAlertConfig(prev => ({ ...prev, isOpen: false }))}
            />

            <ConfirmModal
                key="settings-confirm-modal"
                isOpen={confirmConfig.isOpen}
                title={confirmConfig.title}
                message={confirmConfig.message}
                onConfirm={confirmConfig.onConfirm}
                onCancel={() => setConfirmConfig(prev => ({ ...prev, isOpen: false }))}
                isDanger={confirmConfig.isDanger}
            />
        </AnimatePresence>
    );
};
