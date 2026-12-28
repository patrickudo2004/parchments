import React from 'react';
import { useNoteStore } from '@/stores/noteStore';
import { useUIStore } from '@/stores/uiStore';
import { exportService, type ExportOptions } from '@/lib/export/ExportService';
import { ExportOptionsModal } from '@/components/export/ExportOptionsModal';
import { useState } from 'react';
import { PenTool, Search, Moon, Sun, Settings, Download, Share2, BookOpen, HelpCircle, Compass, Check, PictureInPicture2 } from 'lucide-react';
import { SANCTUARY_THEMES } from '@/lib/theme/sanctuaryThemes';
import { AlertModal } from '@/components/ui/AlertModal';
import { useSyncStore } from '@/stores/syncStore';
import { CollaborationList } from '@/components/editor/CollaborationList';
import { useReadingPlanStore } from '@/stores/readingPlanStore';

export const TopBar: React.FC = () => {
    const { currentNote, hasStudyspace, setCurrentNote } = useNoteStore();
    const {
        theme, themeVariant, setThemeVariant, toggleSettingsModal, toggleSearchModal,
        isExportModalOpen, exportFormat, closeExportModal, openExportModal,
        toggleTemplateModal, toggleNoFolderModal, toggleUserGuide, openShareModal, openScriptureAtlas, enterMiniMode
    } = useUIStore();
    const { identity, isLocalSyncActive, localSyncPeers } = useSyncStore();
    const [showExportMenu, setShowExportMenu] = useState(false);
    const [showThemeMenu, setShowThemeMenu] = useState(false);
    const [isAlertOpen, setIsAlertOpen] = useState(false);
    const [alertMessage, setAlertMessage] = useState('');

    const handleFormatSelect = (format: 'pdf' | 'docx' | 'md' | 'html' | 'txt') => {
        openExportModal(format);
        setShowExportMenu(false);
    };

    const handleNewStudy = () => {
        if (!hasStudyspace) {
            toggleNoFolderModal(true);
            return;
        }

        toggleTemplateModal();
    };

function htmlToReadablePlainText(html: string): string {
    const parser = new DOMParser();
    const doc = parser.parseFromString(html, 'text/html');

    const serializeNode = (node: Node): string => {
        if (node.nodeType === Node.TEXT_NODE) {
            return node.textContent || '';
        }
        if (node.nodeType !== Node.ELEMENT_NODE) return '';
        const el = node as HTMLElement;
        const tag = el.tagName.toLowerCase();

        if (tag === 'br') return '\n';
        if (tag === 'hr') return '\n---\n\n';
        if (
            tag === 'div' &&
            (el.getAttribute('data-type') === 'page-break' || el.classList.contains('page-break'))
        ) {
            return '\n\n--- Page Break ---\n\n';
        }
        if (tag === 'table') {
            const rows = Array.from(el.querySelectorAll('tr'));
            return (
                rows
                    .map((tr) =>
                        Array.from(tr.children)
                            .filter((c) => c.tagName === 'TH' || c.tagName === 'TD')
                            .map((c) => serializeChildren(c).replace(/\s*\n\s*/g, ' ').trim())
                            .join('\t')
                    )
                    .join('\n') + '\n\n'
            );
        }
        if (tag === 'li') {
            const isChecked = el.getAttribute('data-checked');
            const parentTag = el.parentElement?.tagName.toLowerCase();
            const prefix =
                el.getAttribute('data-type') === 'taskItem'
                    ? isChecked === 'true'
                        ? '[x] '
                        : '[ ] '
                    : parentTag === 'ol'
                    ? `${Array.from(el.parentElement!.children).indexOf(el) + 1}. `
                    : '- ';
            return `${prefix}${serializeChildren(el).trim()}\n`;
        }
        if (tag === 'ul' || tag === 'ol') {
            return serializeChildren(el) + '\n';
        }
        if (tag === 'blockquote') {
            const inner = serializeChildren(el).trim();
            return (
                inner
                    .split('\n')
                    .map((line) => (line.trim() ? `> ${line}` : '>'))
                    .join('\n') + '\n\n'
            );
        }
        if (tag === 'pre') {
            return `${el.textContent || ''}\n\n`;
        }
        if (/^h[1-6]$/.test(tag) || tag === 'p') {
            const inner = serializeChildren(el).replace(/\u00A0/g, ' ');
            return `${inner}\n\n`;
        }
        return serializeChildren(el);
    };

    const serializeChildren = (parent: Node): string =>
        Array.from(parent.childNodes).map(serializeNode).join('');

    return serializeChildren(doc.body)
        .replace(/\n{3,}/g, '\n\n')
        .trim() + '\n';
}

    const handleExportConfirm = async (options: ExportOptions) => {
        if (!currentNote) return;

        closeExportModal();
        const activeEditor = useUIStore.getState().activeEditor;
        const titleInput = document.querySelector<HTMLTextAreaElement>('textarea[placeholder="Note Title"]');
        const title = titleInput?.value?.trim() || currentNote.title;
        // Always export the live editor buffer so edits made within the auto-save debounce window are never lost
        const content = activeEditor && !activeEditor.isDestroyed
            ? activeEditor.getHTML()
            : currentNote.content;
        const author = identity ? `Parchments User (${identity.publicKey.slice(0, 8)})` : 'Parchments User';
        const exportOptions = { ...options, author };

        try {
            switch (exportFormat) {
                case 'docx':
                    await exportService.exportToDocx(title, content, exportOptions);
                    break;
                case 'pdf':
                    await exportService.exportToPdf(title, content, exportOptions);
                    break;
                case 'md':
                    await exportService.exportToMarkdown(title, content, exportOptions);
                    break;
                case 'html':
                    await exportService.exportToHtml(title, content, exportOptions);
                    break;
                case 'txt':
                    await exportService.exportToTxt(title, htmlToReadablePlainText(content));
                    break;
            }
        } catch (error) {
            console.error('Export failed', error);
            setAlertMessage('Export failed due to an error. Check console.');
            setIsAlertOpen(true);
        }
    };

    return (
        <header className="h-14 bg-light-surface dark:bg-dark-surface border-b border-light-border dark:border-dark-border flex items-center justify-between px-4 z-[120] relative pt-[var(--safe-area-top,0px)] gap-2">
            {/* Left: Branding & Quick Study / Lectio triggers */}
            <div className="flex items-center gap-3 sm:gap-4 shrink-0">
                <div role="button" tabIndex={0} aria-label="Parchments Home" className="flex items-center gap-2 group cursor-pointer" onClick={() => setCurrentNote(null)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') setCurrentNote(null); }}>
                    <div className="w-8 h-8 sm:w-9 sm:h-9 flex items-center justify-center shrink-0">
                        <img src="/logo.png" alt="Parchments" className="w-full h-full object-contain filter drop-shadow-md group-hover:scale-110 transition-transform" />
                    </div>
                    <span className="font-extrabold text-lg sm:text-xl text-primary tracking-tight hidden lg:block">Parchments</span>
                </div>

                <button
                    onClick={handleNewStudy}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-primary/10 text-primary text-xs font-black uppercase tracking-widest rounded-full hover:bg-primary/20 transition-all active:scale-95 shrink-0"
                >
                    <PenTool size={13} />
                    <span className="hidden sm:inline">New Study</span>
                </button>

                <button
                    onClick={() => useReadingPlanStore.setState({ isLectioModeActive: true, activePlanId: null })} title="Guided Daily Reading Plans & Devotional Study Mode"
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-primary/10 text-primary text-xs font-black uppercase tracking-widest rounded-full hover:bg-primary/20 transition-all active:scale-95 shrink-0"
                >
                    <BookOpen size={13} />
                    <span className="hidden sm:inline">Lectio Mode</span>
                </button>

                <button
                    data-testid="topbar-atlas-btn"
                    onClick={() => openScriptureAtlas()}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-500/12 text-indigo-600 dark:text-indigo-300 border border-indigo-500/25 text-xs font-black uppercase tracking-widest rounded-full hover:bg-indigo-500/20 transition-all active:scale-95 shrink-0 cursor-pointer"
                    title="Scripture Atlas — Visual Bible Explorer, Maps, Scale, Lineages & Calendar"
                >
                    <Compass size={13} />
                    <span className="hidden md:inline">Atlas</span>
                </button>

                <button
                    data-testid="topbar-mini-btn"
                    onClick={() => enterMiniMode()}
                    className="flex items-center gap-1.5 px-2.5 py-1.5 bg-light-background dark:bg-dark-background text-light-text-secondary dark:text-dark-text-secondary hover:text-primary border border-light-border dark:border-dark-border hover:border-primary/40 text-xs font-black uppercase tracking-widest rounded-full transition-all active:scale-95 shrink-0 cursor-pointer"
                    title="Mini Companion Mode — Compact Notes + Bible beside sermons (Ctrl+Shift+M)"
                >
                    <PictureInPicture2 size={13} />
                    <span className="hidden lg:inline">Mini</span>
                </button>
            </div>

            {/* Center: Note Title & Collaboration badge (flex-1 so it truncates and NEVER overlaps buttons) */}
            <div className="flex-1 min-w-0 flex items-center justify-center gap-2 px-2">
                <span className="text-xs sm:text-sm font-semibold text-light-text-secondary dark:text-dark-text-secondary truncate max-w-[140px] sm:max-w-[240px] md:max-w-[320px] text-center">
                    {currentNote?.title || 'Home'}
                </span>
                {currentNote && (
                    <div className="hidden lg:block shrink-0">
                        <CollaborationList noteId={currentNote.id} />
                    </div>
                )}
            </div>

            {/* Right: Actions */}
            <div className="flex items-center gap-1 sm:gap-2 shrink-0">
                {/* Search */}
                <button
                    onClick={() => toggleSearchModal()}
                    data-testid="topbar-search-compact"
                    className="xl:hidden p-2 rounded-full hover:bg-light-background dark:hover:bg-dark-background transition-colors text-light-text-secondary dark:text-dark-text-secondary"
                    title="Universal Search (Ctrl+K)"
                    aria-label="Universal Search"
                >
                    <Search size={18} />
                </button>
                <div
                    className="relative hidden xl:block cursor-pointer group"
                    onClick={() => toggleSearchModal()}
                >
                    <div className="absolute left-3 top-1/2 -translate-y-1/2 text-light-text-secondary dark:text-dark-text-secondary group-hover:text-primary transition-colors">
                        <Search size={15} />
                    </div>
                    <div className="pl-9 pr-3 py-1.5 rounded-full bg-light-background dark:bg-dark-background border border-light-border dark:border-dark-border text-xs text-light-text-disabled w-40 flex items-center justify-between transition-all hover:border-primary/50">
                        <span>Search...</span>
                        <kbd className="text-[10px] font-bold opacity-50 px-1 py-0.5 rounded bg-light-surface dark:bg-dark-surface border border-light-border dark:border-dark-border shadow-sm">Ctrl+K</kbd>
                    </div>
                </div>

                {/* Export Menu */}
                {currentNote && (
                    <div className="relative">
                        <button
                            onClick={() => setShowExportMenu(!showExportMenu)}
                            className="p-2 rounded-full hover:bg-light-background dark:hover:bg-dark-background transition-colors text-light-text-secondary dark:text-dark-text-secondary"
                            title="Export Note"
                        >
                            <Download size={18} />
                        </button>

                        {showExportMenu && (
                            <>
                                <div className="fixed inset-0 z-10" onClick={() => setShowExportMenu(false)} />
                                <div className="absolute right-0 top-full mt-2 w-48 bg-light-surface dark:bg-dark-surface rounded-xl shadow-xl border border-light-border dark:border-dark-border py-2 z-[110] flex flex-col">
                                    <div className="px-4 py-2 border-b border-light-border dark:border-dark-border mb-2">
                                        <p className="text-xs font-bold uppercase tracking-wider text-light-text-secondary">Export As</p>
                                    </div>
                                    {[
                                        { id: 'docx', label: 'Word Document (.docx)' },
                                        { id: 'pdf', label: 'PDF Document (.pdf)' },
                                        { id: 'md', label: 'Markdown (.md)' },
                                        { id: 'html', label: 'HTML File (.html)' },
                                        { id: 'txt', label: 'Plain Text (.txt)' },
                                    ].map(opt => (
                                        <button
                                            key={opt.id}
                                            onClick={() => handleFormatSelect(opt.id as any)}
                                            className="px-4 py-2 text-left text-sm hover:bg-light-background dark:hover:bg-dark-background transition-colors"
                                        >
                                            {opt.label}
                                        </button>
                                    ))}
                                </div>
                            </>
                        )}
                    </div>
                )}

                {/* Share / Receive Pill Button (ALWAYS VISIBLE on Desktop & Tablet!) */}
                <button
                    data-testid="topbar-share-btn"
                    onClick={() => openShareModal(currentNote?.id || null, 'menu')}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-black uppercase tracking-wider transition-all active:scale-95 shrink-0 cursor-pointer border ${
                        isLocalSyncActive
                            ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/35 hover:bg-emerald-500/25'
                            : 'bg-primary/12 text-amber-900 dark:text-primary border-primary/25 hover:bg-primary/22'
                    }`}
                    title={currentNote ? 'Share or Receive a Note' : 'Share or Receive a Shared Note'}
                >
                    {isLocalSyncActive ? (
                        <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shrink-0" />
                    ) : (
                        <Share2 size={13} className="shrink-0" />
                    )}
                    <span className="hidden sm:inline">
                        {isLocalSyncActive ? (
                            `Live${localSyncPeers.length > 0 ? ` · ${localSyncPeers.length}` : ''}`
                        ) : currentNote ? (
                            'Share'
                        ) : (
                            <>
                                Share<span className="hidden lg:inline"> / Receive</span>
                            </>
                        )}
                    </span>
                </button>

                {/* Sanctuary Theme Switcher (6 Themes) */}
                <div className="relative">
                    <button
                        data-testid="topbar-theme-btn"
                        onClick={() => setShowThemeMenu(!showThemeMenu)}
                        className="p-2 rounded-full hover:bg-light-background dark:hover:bg-dark-background transition-colors text-light-text-secondary dark:text-dark-text-secondary cursor-pointer"
                        title="Choose Sanctuary Theme"
                    >
                        {theme === 'dark' ? <Sun size={18} className="text-primary" /> : <Moon size={18} />}
                    </button>
                    {showThemeMenu && (
                        <>
                            <div className="fixed inset-0 z-10" onClick={() => setShowThemeMenu(false)} />
                            <div data-testid="topbar-theme-menu" className="absolute right-0 top-full mt-2 w-56 bg-light-surface dark:bg-dark-surface rounded-2xl shadow-2xl border border-light-border dark:border-dark-border p-2 z-[120] space-y-1">
                                <p className="px-2.5 py-1 text-[10px] font-black uppercase tracking-widest text-light-text-secondary dark:text-dark-text-secondary opacity-70">Sanctuary Themes</p>
                                {SANCTUARY_THEMES.map((t) => {
                                    const active = themeVariant === t.id;
                                    return (
                                        <button
                                            key={t.id}
                                            data-testid={`topbar-theme-${t.id}`}
                                            onClick={() => { setThemeVariant(t.id); setShowThemeMenu(false); }}
                                            className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-left text-xs font-bold transition-colors cursor-pointer ${active ? 'bg-primary/15 text-primary' : 'hover:bg-light-background dark:hover:bg-dark-background text-light-text-primary dark:text-dark-text-primary'}`}
                                        >
                                            <span className="w-4 h-4 rounded-full border shrink-0" style={{ backgroundColor: t.bgHex, borderColor: t.accentHex }} />
                                            <span className="flex-1 truncate">{t.name}</span>
                                            {active && <Check size={13} className="text-primary shrink-0" />}
                                        </button>
                                    );
                                })}
                            </div>
                        </>
                    )}
                </div>

                <button
                    onClick={() => toggleUserGuide()}
                    className="p-2 rounded-full hover:bg-light-background dark:hover:bg-dark-background transition-colors text-light-text-secondary dark:text-dark-text-secondary active:scale-95"
                    title="User Guide & Documentation (F1)"
                >
                    <HelpCircle size={18} />
                </button>

                <button
                    onClick={() => toggleSettingsModal()}
                    className="p-2 rounded-full hover:bg-light-background dark:hover:bg-dark-background transition-colors text-light-text-secondary dark:text-dark-text-secondary"
                    title="Settings"
                >
                    <Settings size={18} />
                </button>
            </div>

            <ExportOptionsModal
                isOpen={isExportModalOpen}
                format={exportFormat || 'docx'}
                onConfirm={handleExportConfirm}
                onCancel={closeExportModal}
            />

            <AlertModal
                isOpen={isAlertOpen}
                title="Export Error"
                message={alertMessage}
                type="error"
                onClose={() => setIsAlertOpen(false)}
            />

        </header>
    );
};
