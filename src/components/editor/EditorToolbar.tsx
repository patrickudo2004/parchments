import React, { useState } from 'react';
import { Editor } from '@tiptap/react';
import {
    Mic,
    Bold,
    Italic,
    Underline,
    Strikethrough,
    List,
    ListOrdered,
    ListChecks,
    IndentIncrease,
    IndentDecrease,
    AlignLeft,
    AlignCenter,
    AlignRight,
    Quote,
    SeparatorHorizontal,
    Table as TableIcon,
    Link as LinkIcon,
    Image as ImageIcon,
    Highlighter,
    Palette,
    Sparkles,
    Undo,
    Redo,
    RotateCcw,
    Heading1,
    Heading2,
    Heading3,
    CaseSensitive,
    Play,
    Save,
    MoreHorizontal,
    ChevronUp
} from 'lucide-react';
import { PromptModal } from '@/components/ui/PromptModal';
import { useUIStore } from '@/stores/uiStore';
import { useNoteStore } from '@/stores/noteStore';
import { inlineDictation } from '@/lib/voice/inlineDictationService';

interface EditorToolbarProps {
    editor: Editor | null;
}

const HIGHLIGHT_SWATCHES = [
    { label: 'Gold', color: '#FEF08A' },
    { label: 'Amber', color: '#FDE68A' },
    { label: 'Mint', color: '#BBF7D0' },
    { label: 'Sky', color: '#BAE6FD' },
    { label: 'Rose', color: '#FECDD3' },
];

const TEXT_COLOR_SWATCHES = [
    { label: 'Antique Gold', color: '#B48834' },
    { label: 'Crimson', color: '#DC2626' },
    { label: 'Ocean', color: '#2563EB' },
    { label: 'Forest', color: '#15803D' },
    { label: 'Muted Slate', color: '#6B7280' },
];

interface ToolbarButtonProps {
    onClick: () => void;
    isActive?: boolean;
    icon: React.ComponentType<{ size?: number }>;
    title?: string;
    disabled?: boolean;
    testId?: string;
}

const Button: React.FC<ToolbarButtonProps> = ({
    onClick,
    isActive,
    icon: Icon,
    title,
    disabled,
    testId,
}) => {
    const isMobile = useUIStore((s) => s.isMobile);
    return (
        <button
            type="button"
            data-testid={testId}
            onClick={onClick}
            onMouseDown={(e) => {
                if (!isMobile) e.preventDefault();
            }}
            title={title}
            disabled={disabled}
            className={`p-1 rounded transition-all flex items-center justify-center min-w-[30px] min-h-[30px] sm:min-w-[31px] sm:min-h-[31px] shrink-0 ${
                isActive
                    ? 'bg-primary text-white shadow-sm'
                    : 'text-light-text-secondary dark:text-dark-text-secondary hover:bg-light-background dark:hover:bg-dark-background hover:text-primary'
            } ${disabled ? 'opacity-30 cursor-not-allowed' : 'cursor-pointer'}`}
        >
            <Icon size={15} />
        </button>
    );
};

export const EditorToolbar: React.FC<EditorToolbarProps> = ({ editor }) => {
    const { showToast, pulpitMode, togglePulpitMode, isMobile, isMiniMode } = useUIStore();
    const { saveLocalAsset, currentNote, saveCurrentNote } = useNoteStore();
    const toolbarContainerRef = React.useRef<HTMLDivElement | null>(null);
    const [toolbarWidth, setToolbarWidth] = useState<number>(typeof window !== 'undefined' ? window.innerWidth : 1280);
    const [isLinkPromptOpen, setIsLinkPromptOpen] = useState(false);
    const [previousUrl, setPreviousUrl] = useState('');
    const [isCaseMenuExpanded, setIsCaseMenuExpanded] = useState(false);
    const [openColorMenu, setOpenColorMenu] = useState<'highlight' | 'text' | null>(null);
    const [openTableMenu, setOpenTableMenu] = useState(false);
    const [showAdvanced, setShowAdvanced] = useState(false);
    const [isSaving, setIsSaving] = useState(false);
    const [isDictating, setIsDictating] = useState(false);
    const [dictateLevel, setDictateLevel] = useState(0);
    const [dictateActivity, setDictateActivity] = useState<{
        phase: 'idle' | 'listening' | 'transcribing';
        interimText: string;
        engineLabel: string;
    }>({ phase: 'idle', interimText: '', engineLabel: '' });

    React.useEffect(() => {
        const el = toolbarContainerRef.current;
        if (!el || typeof ResizeObserver === 'undefined') return;
        const update = () => setToolbarWidth(el.clientWidth || window.innerWidth);
        update();
        const ro = new ResizeObserver(update);
        ro.observe(el);
        return () => ro.disconnect();
    }, []);

    React.useEffect(() => {
        const unsub = inlineDictation.subscribe((dictating, err) => {
            setIsDictating(dictating);
            if (err) showToast(err, 'error');
        });
        const unsubLevel = inlineDictation.subscribeAudioLevel((level) => {
            setDictateLevel(level);
        });
        const unsubActivity = inlineDictation.subscribeActivity((act) => {
            setDictateActivity(act);
        });
        return () => {
            unsub();
            unsubLevel();
            unsubActivity();
        };
    }, [showToast]);

    React.useEffect(() => {
        const handleKey = (e: KeyboardEvent) => {
            if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'r') {
                e.preventDefault();
                if (editor && !editor.isDestroyed) {
                    inlineDictation.toggle(editor);
                }
            }
        };
        window.addEventListener('keydown', handleKey);
        return () => window.removeEventListener('keydown', handleKey);
    }, [editor]);

    const handleSave = async () => {
        if (!currentNote || !editor || editor.isDestroyed) return;
        setIsSaving(true);
        try {
            await saveCurrentNote(currentNote.title, editor.getHTML());
            showToast('Note saved successfully', 'success');
        } catch (e) {
            console.error('[Toolbar Save] Error saving note:', e);
            showToast('Failed to save note', 'error');
        } finally {
            setIsSaving(false);
        }
    };

    if (!editor || editor.isDestroyed) return null;

    const handleIndent = () => {
        if (editor.isActive('taskItem')) {
            editor.chain().focus().sinkListItem('taskItem').run();
        } else if (editor.isActive('listItem')) {
            editor.chain().focus().sinkListItem('listItem').run();
        } else {
            editor.chain().focus().insertContent('\u00A0\u00A0\u00A0\u00A0').run();
        }
    };

    const handleOutdent = () => {
        if (editor.isActive('taskItem')) {
            editor.chain().focus().liftListItem('taskItem').run();
        } else if (editor.isActive('listItem')) {
            editor.chain().focus().liftListItem('listItem').run();
        } else {
            const { $from, empty } = editor.state.selection;
            if (empty && $from.parentOffset > 0) {
                const textBefore = $from.parent.textBetween(0, $from.parentOffset);
                const match = textBefore.match(/([\u00A0 ]{1,4})$/);
                if (match) {
                    editor.chain().focus().deleteRange({ from: $from.pos - match[1].length, to: $from.pos }).run();
                }
            }
        }
    };

    const setLink = () => {
        const url = editor?.getAttributes('link').href;
        setPreviousUrl(url || '');
        setIsLinkPromptOpen(true);
    };

    const handleLinkConfirm = (url: string) => {
        setIsLinkPromptOpen(false);
        if (url === null) return;
        if (url === '') {
            editor?.chain().focus().extendMarkRange('link').unsetLink().run();
            return;
        }
        editor?.chain().focus().extendMarkRange('link').setLink({ href: url }).run();
    };

    const handleScan = () => {
        editor.chain().focus().scanScriptures().run();
        showToast('Scripture scan complete', 'success');
    };

    const handleImageClick = async () => {
        const _isTauri = typeof window !== 'undefined' && !!(window as any).__TAURI_INTERNALS__;

        if (_isTauri) {
            try {
                const { open } = await import('@tauri-apps/plugin-dialog');
                const selected = await open({
                    multiple: false,
                    filters: [{
                        name: 'Images',
                        extensions: ['png', 'jpg', 'jpeg', 'gif', 'webp']
                    }]
                });

                if (selected && !Array.isArray(selected)) {
                    const { readFile } = await import('@tauri-apps/plugin-fs');
                    const data = await readFile(selected);
                    const fileName = selected.split(/[/\\]/).pop() || 'image.png';
                    const file = new File([data], fileName, { type: `image/${fileName.split('.').pop()}` });

                    const result = await saveLocalAsset(file);
                    if (result) {
                        const { url, fileName: savedName } = result;
                        editor.chain().focus().setImage({
                            src: url,
                            // @ts-ignore - custom attribute support in Tiptap chain
                            'data-asset-name': savedName
                        }).run();
                    } else {
                        const reader = new FileReader();
                        reader.onload = () => {
                            if (typeof reader.result === 'string') {
                                editor.chain().focus().setImage({ src: reader.result }).run();
                            }
                        };
                        reader.readAsDataURL(file);
                    }
                }
            } catch (error) {
                console.error('Failed to insert image:', error);
                showToast('Failed to insert image', 'error');
            }
        } else {
            const input = document.createElement('input');
            input.type = 'file';
            input.accept = 'image/*';
            input.onchange = async (e: any) => {
                const file = e.target.files?.[0];
                if (file) {
                    const result = await saveLocalAsset(file);
                    if (result) {
                        const { url, fileName } = result;
                        editor.chain().focus().setImage({
                            src: url,
                            // @ts-ignore
                            'data-asset-name': fileName
                        }).run();
                    } else {
                        const reader = new FileReader();
                        reader.onload = () => {
                            if (typeof reader.result === 'string') {
                                editor.chain().focus().setImage({ src: reader.result }).run();
                            }
                        };
                        reader.readAsDataURL(file);
                    }
                }
            };
            input.click();
        }
    };

    const renderHighlightAndColorControls = () => (
        <div className="relative flex items-center gap-0.5 shrink-0">
            <Button
                onClick={() => {
                    setOpenTableMenu(false);
                    setOpenColorMenu(prev => (prev === 'highlight' ? null : 'highlight'));
                }}
                isActive={editor.isActive('highlight') || openColorMenu === 'highlight'}
                icon={Highlighter}
                title="Highlight Color"
                testId="toolbar-highlight-btn"
            />
            <Button
                onClick={() => {
                    setOpenTableMenu(false);
                    setOpenColorMenu(prev => (prev === 'text' ? null : 'text'));
                }}
                isActive={Boolean(editor.getAttributes('textStyle')?.color) || openColorMenu === 'text'}
                icon={Palette}
                title="Text Color"
                testId="toolbar-color-btn"
            />
        </div>
    );

    // Compact overflow mode triggers cleanly when in Mini Mode, Mobile, OR narrow Desktop editor pane (< 1180px)
    // so Desktop NEVER wraps or clips icons at 1440px (with default left sidebar open = 1060px toolbar width),
    // and Mini Mode (440px) moves secondary list buttons into the expandable More tray for 0px clipping!
    const useCompactOverflow = isMiniMode || isMobile || toolbarWidth < 1180;
    const collapseSecondaryLists = isMiniMode || isMobile || toolbarWidth < 540;
    const showDictateLabel = !isMiniMode && !isMobile && toolbarWidth >= 1240;
    const showPulpitInBar = !isMiniMode;

    return (
        <div
            ref={toolbarContainerRef}
            data-testid="editor-toolbar"
            className="border-b border-light-border dark:border-dark-border bg-light-surface dark:bg-dark-surface flex flex-col shrink-0 sticky top-0 z-20 transition-all duration-200 w-full max-w-full h-auto"
        >
            {/* Primary Single-Row Bar (zero wrapping on desktop; smooth scroll + pinned More button when compact) */}
            <div className="w-full flex items-center min-h-[42px]">
                <div
                    className={`flex-1 min-w-0 flex items-center px-2 py-1 gap-0.5 flex-nowrap ${
                        useCompactOverflow ? 'overflow-x-auto custom-scrollbar' : 'overflow-visible'
                    }`}
                >
                    {/* Save button */}
                    <div className="flex items-center gap-0.5 pr-1.5 border-r border-light-border dark:border-dark-border mr-0.5 shrink-0">
                        <button
                            type="button"
                            onClick={handleSave}
                            onMouseDown={(e) => {
                                if (!isMobile) e.preventDefault();
                            }}
                            disabled={isSaving}
                            className={`p-1 rounded transition-all flex items-center justify-center min-w-[30px] min-h-[30px] cursor-pointer ${isSaving ? 'text-primary animate-spin' : 'text-primary hover:bg-primary/10'}`}
                            title="Save note now (Ctrl+S)"
                        >
                            <Save size={15} />
                        </button>
                    </div>

                    {/* Pulpit Presentation Mode Button (hidden in Mini Mode to preserve compact writing tools) */}
                    {showPulpitInBar && (
                        <div className="flex items-center gap-0.5 pr-1.5 border-r border-light-border dark:border-dark-border mr-0.5 shrink-0">
                            <button
                                type="button"
                                onClick={togglePulpitMode}
                                onMouseDown={(e) => {
                                    if (!isMobile) e.preventDefault();
                                }}
                                className={`flex items-center gap-1 px-2.5 py-1 min-h-[30px] rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white transition-all text-[11px] font-black uppercase tracking-wider shrink-0 shadow-sm active:scale-95 cursor-pointer ${pulpitMode ? 'bg-amber-600 hover:bg-amber-700' : ''}`}
                                title="Pulpit Presentation Mode"
                            >
                                <Play size={11} fill="currentColor" />
                                <span className="hidden sm:inline">Pulpit</span>
                            </button>
                        </div>
                    )}

                    {/* Inline Voice Dictation */}
                    <div className="relative flex items-center gap-0.5 pr-1.5 border-r border-light-border dark:border-dark-border mr-0.5 shrink-0">
                        {isDictating && (
                            <div
                                className="absolute inset-0 rounded-lg bg-red-500/20 pointer-events-none transition-transform duration-75"
                                style={{
                                    transform: `scale(${1.1 + dictateLevel * 0.4})`,
                                    opacity: Math.max(0.3, dictateLevel * 0.85)
                                }}
                            />
                        )}
                        <button
                            type="button"
                            data-testid="inline-dictate-btn"
                            aria-label={isDictating ? 'Stop Voice Dictation' : 'Voice Dictate at Cursor'}
                            onClick={() => {
                                const ed = editor || useUIStore.getState().activeEditor;
                                if (ed) {
                                    inlineDictation.toggle(ed);
                                }
                            }}
                            onMouseDown={(e) => {
                                if (!isMobile) e.preventDefault();
                            }}
                            style={isDictating ? { transform: `scale(${1 + dictateLevel * 0.12})` } : undefined}
                            className={`relative flex items-center gap-1 px-2 py-1 rounded-lg transition-all duration-75 text-[11px] font-black uppercase tracking-wider shrink-0 min-h-[30px] active:scale-95 cursor-pointer ${
                                isDictating
                                    ? 'bg-red-500 hover:bg-red-600 text-white shadow-md shadow-red-500/30'
                                    : 'text-light-text-secondary dark:text-dark-text-secondary hover:bg-light-background dark:hover:bg-dark-background hover:text-primary'
                            }`}
                            title={isDictating ? 'Stop Voice Dictation (Ctrl+Shift+R)' : 'Voice Dictate at Cursor (Ctrl+Shift+R)'}
                        >
                            <Mic size={15} className={isDictating ? 'text-white' : ''} />
                            {showDictateLabel && <span>{isDictating ? 'Listening...' : 'Dictate'}</span>}
                        </button>
                    </div>

                    {/* Undo/Redo */}
                    <div className="flex items-center gap-0.5 pr-1.5 border-r border-light-border dark:border-dark-border mr-0.5 shrink-0">
                        <Button
                            onClick={() => editor.chain().focus().undo().run()}
                            disabled={!editor.can().undo()}
                            icon={Undo}
                            title="Undo (Ctrl+Z)"
                        />
                        <Button
                            onClick={() => editor.chain().focus().redo().run()}
                            disabled={!editor.can().redo()}
                            icon={Redo}
                            title="Redo (Ctrl+Y)"
                        />
                    </div>

                    {/* Basic Formatting Group */}
                    <div className="flex items-center gap-0.5 pr-1.5 border-r border-light-border dark:border-dark-border mr-0.5 shrink-0">
                        <Button
                            onClick={() => editor.chain().focus().toggleBold().run()}
                            isActive={editor.isActive('bold')}
                            icon={Bold}
                            title="Bold (Ctrl+B)"
                        />
                        <Button
                            onClick={() => editor.chain().focus().toggleItalic().run()}
                            isActive={editor.isActive('italic')}
                            icon={Italic}
                            title="Italic (Ctrl+I)"
                        />
                        <Button
                            onClick={() => editor.chain().focus().toggleUnderline().run()}
                            isActive={editor.isActive('underline')}
                            icon={Underline}
                            title="Underline (Ctrl+U)"
                        />
                        {renderHighlightAndColorControls()}
                    </div>

                    {/* Lists & Outlining */}
                    <div className="flex items-center gap-0.5 shrink-0">
                        <Button
                            onClick={() => editor.chain().focus().toggleBulletList().run()}
                            isActive={editor.isActive('bulletList')}
                            icon={List}
                            title="Bullet List"
                        />
                        <Button
                            onClick={() => editor.chain().focus().toggleOrderedList().run()}
                            isActive={editor.isActive('orderedList')}
                            icon={ListOrdered}
                            title="Numbered List"
                        />
                        {!collapseSecondaryLists && (
                            <>
                                <Button
                                    onClick={() => editor.chain().focus().toggleTaskList().run()}
                                    isActive={editor.isActive('taskList')}
                                    icon={ListChecks}
                                    title="Checklist"
                                    testId="toolbar-tasklist-btn"
                                />
                                <Button
                                    onClick={handleOutdent}
                                    icon={IndentDecrease}
                                    title="Outdent (Shift+Tab)"
                                    testId="toolbar-outdent-btn"
                                />
                                <Button
                                    onClick={handleIndent}
                                    icon={IndentIncrease}
                                    title="Indent (Tab)"
                                    testId="toolbar-indent-btn"
                                />
                            </>
                        )}
                    </div>

                    {/* Full-Width Single-Row Desktop Extended Actions */}
                    {!useCompactOverflow && (
                        <>
                            <div className="w-[1px] h-4 bg-light-border dark:bg-dark-border mx-1 shrink-0" />

                            {/* Secondary List Controls when collapsed on narrow Mini Mode / Mobile */}
                    {collapseSecondaryLists && (
                        <div className="flex items-center gap-0.5 pr-2 border-r border-light-border dark:border-dark-border shrink-0">
                            <Button
                                onClick={() => editor.chain().focus().toggleTaskList().run()}
                                isActive={editor.isActive('taskList')}
                                icon={ListChecks}
                                title="Checklist"
                                testId="mobile-toolbar-tasklist-btn"
                            />
                            <Button
                                onClick={handleOutdent}
                                icon={IndentDecrease}
                                title="Outdent (Shift+Tab)"
                                testId="mobile-toolbar-outdent-btn"
                            />
                            <Button
                                onClick={handleIndent}
                                icon={IndentIncrease}
                                title="Indent (Tab)"
                                testId="mobile-toolbar-indent-btn"
                            />
                        </div>
                    )}

                    {/* Headings H1 / H2 / H3 */}
                            <div className="flex items-center gap-0.5 pr-1.5 border-r border-light-border dark:border-dark-border mr-0.5 shrink-0">
                                <Button
                                    onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()}
                                    isActive={editor.isActive('heading', { level: 1 })}
                                    icon={Heading1}
                                    title="Heading 1"
                                    testId="toolbar-h1-btn"
                                />
                                <Button
                                    onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
                                    isActive={editor.isActive('heading', { level: 2 })}
                                    icon={Heading2}
                                    title="Heading 2"
                                    testId="toolbar-h2-btn"
                                />
                                <Button
                                    onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}
                                    isActive={editor.isActive('heading', { level: 3 })}
                                    icon={Heading3}
                                    title="Heading 3"
                                    testId="toolbar-h3-btn"
                                />
                            </div>

                            {/* Alignments */}
                            <div className="flex items-center gap-0.5 pr-1.5 border-r border-light-border dark:border-dark-border mr-0.5 shrink-0">
                                <Button
                                    onClick={() => editor.chain().focus().setTextAlign('left').run()}
                                    isActive={editor.isActive({ textAlign: 'left' })}
                                    icon={AlignLeft}
                                    title="Align Left"
                                />
                                <Button
                                    onClick={() => editor.chain().focus().setTextAlign('center').run()}
                                    isActive={editor.isActive({ textAlign: 'center' })}
                                    icon={AlignCenter}
                                    title="Align Center"
                                />
                                <Button
                                    onClick={() => editor.chain().focus().setTextAlign('right').run()}
                                    isActive={editor.isActive({ textAlign: 'right' })}
                                    icon={AlignRight}
                                    title="Align Right"
                                />
                            </div>

                            {/* Quote, Divider, Table, Strike, Clear Formats */}
                            <div className="flex items-center gap-0.5 pr-1.5 border-r border-light-border dark:border-dark-border mr-0.5 shrink-0">
                                <Button
                                    onClick={() => editor.chain().focus().toggleBlockquote().run()}
                                    isActive={editor.isActive('blockquote')}
                                    icon={Quote}
                                    title="Blockquote"
                                />
                                <Button
                                    onClick={() => editor.chain().focus().setHorizontalRule().run()}
                                    icon={SeparatorHorizontal}
                                    title="Insert Horizontal Divider Line"
                                    testId="toolbar-hr-btn"
                                />
                                <Button
                                    onClick={() => {
                                        setOpenColorMenu(null);
                                        setOpenTableMenu((prev) => !prev);
                                    }}
                                    isActive={editor.isActive('table') || openTableMenu}
                                    icon={TableIcon}
                                    title="Insert or Edit Table"
                                    testId="toolbar-table-btn"
                                />
                                <Button
                                    onClick={() => editor.chain().focus().toggleStrike().run()}
                                    isActive={editor.isActive('strike')}
                                    icon={Strikethrough}
                                    title="Strikethrough"
                                />
                                <Button
                                    onClick={() => editor.chain().focus().clearNodes().unsetAllMarks().run()}
                                    icon={RotateCcw}
                                    title="Clear All Formatting"
                                />
                            </div>

                            {/* Right side options (now aligned cleanly on Row 1!) */}
                            <div className="flex items-center gap-0.5 shrink-0">
                                {isCaseMenuExpanded ? (
                                    <div className="flex items-center gap-1 bg-light-background dark:bg-dark-background p-0.5 rounded-lg border border-primary/20">
                                        <button
                                            type="button"
                                            onClick={() => {
                                                editor.chain().focus().uppercase().run();
                                                setIsCaseMenuExpanded(false);
                                            }}
                                            onMouseDown={(e) => { if (!isMobile) e.preventDefault(); }}
                                            className="px-1.5 py-0.5 text-[10px] font-black uppercase text-primary hover:bg-primary/10 rounded cursor-pointer"
                                        >
                                            UPPER
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => {
                                                editor.chain().focus().lowercase().run();
                                                setIsCaseMenuExpanded(false);
                                            }}
                                            onMouseDown={(e) => { if (!isMobile) e.preventDefault(); }}
                                            className="px-1.5 py-0.5 text-[10px] font-black lowercase text-primary hover:bg-primary/10 rounded cursor-pointer"
                                        >
                                            lower
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => {
                                                editor.chain().focus().capitalize().run();
                                                setIsCaseMenuExpanded(false);
                                            }}
                                            onMouseDown={(e) => { if (!isMobile) e.preventDefault(); }}
                                            className="px-1.5 py-0.5 text-[10px] font-black capitalize text-primary hover:bg-primary/10 rounded cursor-pointer"
                                        >
                                            Title
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setIsCaseMenuExpanded(false)}
                                            onMouseDown={(e) => { if (!isMobile) e.preventDefault(); }}
                                            className="p-0.5 text-light-text-disabled hover:text-primary cursor-pointer"
                                            title="Close"
                                        >
                                            <RotateCcw size={11} className="rotate-45" />
                                        </button>
                                    </div>
                                ) : (
                                    <Button
                                        onClick={() => setIsCaseMenuExpanded(true)}
                                        icon={CaseSensitive}
                                        title="Text Case Transformations"
                                    />
                                )}

                                <Button
                                    onClick={handleScan}
                                    icon={Sparkles}
                                    title="Scan for Scripture References"
                                />
                                <Button
                                    onClick={setLink}
                                    isActive={editor.isActive('link')}
                                    icon={LinkIcon}
                                    title="Insert/Edit Link"
                                />
                                <Button
                                    onClick={handleImageClick}
                                    icon={ImageIcon}
                                    title="Insert Image"
                                />
                            </div>
                        </>
                    )}
                </div>

                {useCompactOverflow && (
                    <button
                        type="button"
                        data-testid="toolbar-more-btn"
                        onClick={() => setShowAdvanced(!showAdvanced)}
                        onMouseDown={(e) => { if (!isMobile) e.preventDefault(); }}
                        className={`p-1.5 mx-1.5 rounded-lg border border-light-border/70 dark:border-dark-border transition-all flex items-center justify-center shrink-0 min-w-[32px] min-h-[32px] cursor-pointer ${
                            showAdvanced
                                ? 'bg-primary text-[#121212] border-primary shadow-sm'
                                : 'bg-light-background dark:bg-dark-background text-light-text-secondary dark:text-dark-text-secondary hover:text-primary'
                        }`}
                        title={showAdvanced ? 'Hide extra formatting tools' : 'More formatting tools (Headings, Align, Table, Link, Image, Scan)'}
                    >
                        {showAdvanced ? <ChevronUp size={15} /> : <MoreHorizontal size={15} />}
                    </button>
                )}
            </div>

            {/* Color / Highlight Popover Bar (non-clipping on desktop & mobile) */}
            {openColorMenu && (
                <div className="px-3 py-1.5 border-t border-light-border dark:border-dark-border bg-light-background/90 dark:bg-dark-background/95 flex items-center gap-2 overflow-x-auto no-scrollbar">
                    <span className="text-[10px] font-black uppercase tracking-widest text-light-text-secondary dark:text-dark-text-secondary shrink-0">
                        {openColorMenu === 'highlight' ? 'Highlight:' : 'Text Color:'}
                    </span>
                    {(openColorMenu === 'highlight' ? HIGHLIGHT_SWATCHES : TEXT_COLOR_SWATCHES).map((swatch) => (
                        <button
                            key={swatch.color}
                            type="button"
                            onMouseDown={(e) => { if (!isMobile) e.preventDefault(); }}
                            onClick={() => {
                                if (openColorMenu === 'highlight') {
                                    editor.chain().focus().toggleHighlight({ color: swatch.color }).run();
                                } else {
                                    editor.chain().focus().setColor(swatch.color).run();
                                }
                                setOpenColorMenu(null);
                            }}
                            title={swatch.label}
                            className="w-6 h-6 rounded-full border border-black/20 dark:border-white/25 hover:scale-110 transition-transform shrink-0 shadow-sm"
                            style={{ backgroundColor: swatch.color }}
                        />
                    ))}
                    <button
                        type="button"
                        onMouseDown={(e) => { if (!isMobile) e.preventDefault(); }}
                        onClick={() => {
                            if (openColorMenu === 'highlight') {
                                editor.chain().focus().unsetHighlight().run();
                            } else {
                                editor.chain().focus().unsetColor().run();
                            }
                            setOpenColorMenu(null);
                        }}
                        className="px-2 py-1 text-[10px] font-bold rounded-md border border-light-border dark:border-dark-border text-light-text-secondary hover:text-primary shrink-0"
                    >
                        Clear
                    </button>
                    <button
                        type="button"
                        onClick={() => setOpenColorMenu(null)}
                        className="ml-auto px-2 py-0.5 text-[10px] font-bold text-light-text-disabled hover:text-primary shrink-0"
                    >
                        Done
                    </button>
                </div>
            )}

            {/* Table Actions Popover Bar (non-clipping on desktop & mobile) */}
            {openTableMenu && (
                <div
                    data-testid="toolbar-table-menu"
                    className="px-3 py-1.5 border-t border-light-border dark:border-dark-border bg-light-background/95 dark:bg-dark-background/95 flex items-center gap-1.5 overflow-x-auto no-scrollbar"
                >
                    <span className="text-[10px] font-black uppercase tracking-widest text-light-text-secondary dark:text-dark-text-secondary shrink-0 mr-1">
                        Table:
                    </span>
                    {!editor.isActive('table') ? (
                        <>
                            {([
                                { label: '2×3 Table', rows: 3, cols: 2 },
                                { label: '3×3 Table', rows: 3, cols: 3 },
                                { label: '4×4 Table', rows: 4, cols: 4 },
                            ] as const).map((preset) => (
                                <button
                                    key={preset.label}
                                    type="button"
                                    data-testid={`toolbar-table-insert-${preset.cols}x${preset.rows}`}
                                    onMouseDown={(e) => { if (!isMobile) e.preventDefault(); }}
                                    onClick={() => {
                                        editor.chain().focus().insertTable({ rows: preset.rows, cols: preset.cols, withHeaderRow: true }).run();
                                        setOpenTableMenu(false);
                                    }}
                                    className="px-2.5 py-1 text-[11px] font-bold rounded-md bg-primary/15 text-primary hover:bg-primary hover:text-white transition-colors shrink-0 cursor-pointer"
                                >
                                    + {preset.label}
                                </button>
                            ))}
                        </>
                    ) : (
                        <>
                            <button
                                type="button"
                                onMouseDown={(e) => { if (!isMobile) e.preventDefault(); }}
                                onClick={() => editor.chain().focus().addRowBefore().run()}
                                className="px-2 py-1 text-[10px] font-bold rounded-md border border-light-border dark:border-dark-border hover:border-primary text-light-text-primary dark:text-dark-text-primary shrink-0 cursor-pointer"
                            >
                                + Row Above
                            </button>
                            <button
                                type="button"
                                onMouseDown={(e) => { if (!isMobile) e.preventDefault(); }}
                                onClick={() => editor.chain().focus().addRowAfter().run()}
                                className="px-2 py-1 text-[10px] font-bold rounded-md border border-light-border dark:border-dark-border hover:border-primary text-light-text-primary dark:text-dark-text-primary shrink-0 cursor-pointer"
                            >
                                + Row Below
                            </button>
                            <button
                                type="button"
                                onMouseDown={(e) => { if (!isMobile) e.preventDefault(); }}
                                onClick={() => editor.chain().focus().deleteRow().run()}
                                className="px-2 py-1 text-[10px] font-bold rounded-md border border-light-border dark:border-dark-border hover:border-red-500 text-light-text-secondary hover:text-red-500 shrink-0 cursor-pointer"
                            >
                                − Row
                            </button>
                            <button
                                type="button"
                                onMouseDown={(e) => { if (!isMobile) e.preventDefault(); }}
                                onClick={() => editor.chain().focus().addColumnBefore().run()}
                                className="px-2 py-1 text-[10px] font-bold rounded-md border border-light-border dark:border-dark-border hover:border-primary text-light-text-primary dark:text-dark-text-primary shrink-0 cursor-pointer"
                            >
                                + Col Left
                            </button>
                            <button
                                type="button"
                                onMouseDown={(e) => { if (!isMobile) e.preventDefault(); }}
                                onClick={() => editor.chain().focus().addColumnAfter().run()}
                                className="px-2 py-1 text-[10px] font-bold rounded-md border border-light-border dark:border-dark-border hover:border-primary text-light-text-primary dark:text-dark-text-primary shrink-0 cursor-pointer"
                            >
                                + Col Right
                            </button>
                            <button
                                type="button"
                                onMouseDown={(e) => { if (!isMobile) e.preventDefault(); }}
                                onClick={() => editor.chain().focus().deleteColumn().run()}
                                className="px-2 py-1 text-[10px] font-bold rounded-md border border-light-border dark:border-dark-border hover:border-red-500 text-light-text-secondary hover:text-red-500 shrink-0 cursor-pointer"
                            >
                                − Col
                            </button>
                            <button
                                type="button"
                                onMouseDown={(e) => { if (!isMobile) e.preventDefault(); }}
                                onClick={() => editor.chain().focus().toggleHeaderRow().run()}
                                className="px-2 py-1 text-[10px] font-bold rounded-md border border-light-border dark:border-dark-border hover:border-primary text-light-text-primary dark:text-dark-text-primary shrink-0 cursor-pointer"
                            >
                                Header Row
                            </button>
                            <button
                                type="button"
                                data-testid="toolbar-table-delete-btn"
                                onMouseDown={(e) => { if (!isMobile) e.preventDefault(); }}
                                onClick={() => {
                                    editor.chain().focus().deleteTable().run();
                                    setOpenTableMenu(false);
                                }}
                                className="px-2 py-1 text-[10px] font-bold rounded-md bg-red-500/15 text-red-500 hover:bg-red-500 hover:text-white transition-colors shrink-0 cursor-pointer"
                            >
                                Delete Table
                            </button>
                        </>
                    )}
                    <button
                        type="button"
                        onClick={() => setOpenTableMenu(false)}
                        className="ml-auto px-2 py-0.5 text-[10px] font-bold text-light-text-disabled hover:text-primary shrink-0 cursor-pointer"
                    >
                        Done
                    </button>
                </div>
            )}

            {/* Secondary Expandable Tray — flex-wrap h-auto so ALL icons (including Link, Image, Scan, Case) are 100% visible with zero clipping! */}
            {useCompactOverflow && showAdvanced && (
                <div
                    data-testid="toolbar-advanced-tray"
                    className="w-full flex flex-wrap items-center px-2 py-1.5 gap-1 border-t border-light-border dark:border-dark-border bg-light-background/50 dark:bg-dark-background/40"
                >
                    {/* Secondary List Controls when collapsed on narrow Mini Mode / Mobile */}
                    {collapseSecondaryLists && (
                        <div className="flex items-center gap-0.5 pr-2 border-r border-light-border dark:border-dark-border shrink-0">
                            <Button
                                onClick={() => editor.chain().focus().toggleTaskList().run()}
                                isActive={editor.isActive('taskList')}
                                icon={ListChecks}
                                title="Checklist"
                                testId="mobile-toolbar-tasklist-btn"
                            />
                            <Button
                                onClick={handleOutdent}
                                icon={IndentDecrease}
                                title="Outdent (Shift+Tab)"
                                testId="mobile-toolbar-outdent-btn"
                            />
                            <Button
                                onClick={handleIndent}
                                icon={IndentIncrease}
                                title="Indent (Tab)"
                                testId="mobile-toolbar-indent-btn"
                            />
                        </div>
                    )}

                    {/* Headings H1 / H2 / H3 */}
                    <div className="flex items-center gap-0.5 pr-2 border-r border-light-border dark:border-dark-border shrink-0">
                        <Button
                            onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()}
                            isActive={editor.isActive('heading', { level: 1 })}
                            icon={Heading1}
                            title="Heading 1"
                            testId="mobile-toolbar-h1-btn"
                        />
                        <Button
                            onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
                            isActive={editor.isActive('heading', { level: 2 })}
                            icon={Heading2}
                            title="Heading 2"
                            testId="mobile-toolbar-h2-btn"
                        />
                        <Button
                            onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}
                            isActive={editor.isActive('heading', { level: 3 })}
                            icon={Heading3}
                            title="Heading 3"
                            testId="mobile-toolbar-h3-btn"
                        />
                    </div>

                    {/* Quote, Divider, Strike, Clear */}
                    <div className="flex items-center gap-0.5 pr-2 border-r border-light-border dark:border-dark-border shrink-0">
                        <Button
                            onClick={() => editor.chain().focus().toggleBlockquote().run()}
                            isActive={editor.isActive('blockquote')}
                            icon={Quote}
                            title="Quote"
                        />
                        <Button
                            onClick={() => editor.chain().focus().setHorizontalRule().run()}
                            icon={SeparatorHorizontal}
                            title="Horizontal Divider Line"
                            testId="mobile-toolbar-hr-btn"
                        />
                        <Button
                            onClick={() => {
                                setOpenColorMenu(null);
                                setOpenTableMenu((prev) => !prev);
                            }}
                            isActive={editor.isActive('table') || openTableMenu}
                            icon={TableIcon}
                            title="Insert or Edit Table"
                            testId="mobile-toolbar-table-btn"
                        />
                        <Button
                            onClick={() => editor.chain().focus().toggleStrike().run()}
                            isActive={editor.isActive('strike')}
                            icon={Strikethrough}
                            title="Strikethrough"
                        />
                        <Button
                            onClick={() => editor.chain().focus().clearNodes().unsetAllMarks().run()}
                            icon={RotateCcw}
                            title="Clear All Formatting"
                        />
                    </div>

                    {/* Alignment */}
                    <div className="flex items-center gap-0.5 pr-2 border-r border-light-border dark:border-dark-border shrink-0">
                        <Button
                            onClick={() => editor.chain().focus().setTextAlign('left').run()}
                            isActive={editor.isActive({ textAlign: 'left' })}
                            icon={AlignLeft}
                            title="Align Left"
                        />
                        <Button
                            onClick={() => editor.chain().focus().setTextAlign('center').run()}
                            isActive={editor.isActive({ textAlign: 'center' })}
                            icon={AlignCenter}
                            title="Align Center"
                        />
                        <Button
                            onClick={() => editor.chain().focus().setTextAlign('right').run()}
                            isActive={editor.isActive({ textAlign: 'right' })}
                            icon={AlignRight}
                            title="Align Right"
                        />
                    </div>

                    {/* Media & Advanced options (duplicate Pulpit button removed) */}
                    <div className="flex items-center gap-1 shrink-0">
                        <Button
                            onClick={setLink}
                            isActive={editor.isActive('link')}
                            icon={LinkIcon}
                            title="Insert/Edit Link"
                        />
                        <Button
                            onClick={handleImageClick}
                            icon={ImageIcon}
                            title="Insert Image"
                        />
                        <Button
                            onClick={handleScan}
                            icon={Sparkles}
                            title="Scan for Scripture References"
                        />

                        {isCaseMenuExpanded ? (
                            <div className="flex items-center gap-1.5 bg-light-background dark:bg-dark-background p-1 rounded-lg border border-primary/20 animate-in fade-in duration-200">
                                <button
                                    type="button"
                                    onClick={() => {
                                        editor.chain().focus().uppercase().run();
                                        setIsCaseMenuExpanded(false);
                                    }}
                                    className="px-2.5 py-1 text-xs font-black uppercase text-primary hover:bg-primary/10 rounded-md min-h-[32px] flex items-center justify-center"
                                >
                                    UP
                                </button>
                                <button
                                    type="button"
                                    onClick={() => {
                                        editor.chain().focus().lowercase().run();
                                        setIsCaseMenuExpanded(false);
                                    }}
                                    className="px-2.5 py-1 text-xs font-black lowercase text-primary hover:bg-primary/10 rounded-md min-h-[32px] flex items-center justify-center"
                                >
                                    low
                                </button>
                                <button
                                    type="button"
                                    onClick={() => {
                                        editor.chain().focus().capitalize().run();
                                        setIsCaseMenuExpanded(false);
                                    }}
                                    className="px-2.5 py-1 text-xs font-black capitalize text-primary hover:bg-primary/10 rounded-md min-h-[32px] flex items-center justify-center"
                                >
                                    Title
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setIsCaseMenuExpanded(false)}
                                    className="p-1.5 text-light-text-disabled hover:text-primary min-w-[32px] min-h-[32px] flex items-center justify-center"
                                >
                                    <RotateCcw size={12} className="rotate-45" />
                                </button>
                            </div>
                        ) : (
                            <Button
                                onClick={() => setIsCaseMenuExpanded(true)}
                                icon={CaseSensitive}
                                title="Text Case"
                            />
                        )}
                    </div>
                </div>
            )}

            {/* Live Dictation Activity Bar — visible only while actively dictating */}
            {isDictating && (
                <div
                    data-testid="inline-dictation-status-bar"
                    className="w-full flex items-center justify-between gap-2 px-3 py-1.5 border-t border-red-500/25 bg-red-500/[0.06] text-xs"
                >
                    <div className="flex items-center gap-2 min-w-0 flex-1">
                        <span
                            className={`w-2 h-2 rounded-full shrink-0 ${
                                dictateActivity.phase === 'transcribing'
                                    ? 'bg-amber-500 animate-ping'
                                    : 'bg-red-500 animate-pulse'
                            }`}
                        />
                        {/* Live mic energy bar */}
                        <div className="w-12 h-1.5 rounded-full bg-light-border dark:bg-dark-border overflow-hidden shrink-0">
                            <div
                                className="h-full bg-red-500 transition-all duration-75"
                                style={{ width: `${Math.max(8, Math.round(dictateLevel * 100))}%` }}
                            />
                        </div>
                        <span className="font-bold text-[11px] text-red-600 dark:text-red-400 shrink-0">
                            {dictateActivity.phase === 'transcribing' ? 'Transcribing...' : 'Listening'}
                        </span>
                        {dictateActivity.interimText && (
                            <span className="text-[11px] italic text-light-text-secondary dark:text-dark-text-secondary truncate">
                                “{dictateActivity.interimText}”
                            </span>
                        )}
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                        <button
                            type="button"
                            data-testid="dictation-switch-engine-btn"
                            onClick={() => useUIStore.getState().toggleSettingsModal('audio')}
                            className="px-2 py-0.5 rounded-full bg-indigo-500/15 text-indigo-600 dark:text-indigo-300 text-[10px] font-bold hover:bg-indigo-500/25 cursor-pointer"
                            title="Switch or download upgraded offline dictation AI model"
                        >
                            {dictateActivity.engineLabel || 'Switch AI'}
                        </button>
                        <button
                            type="button"
                            onClick={() => void inlineDictation.stop()}
                            className="px-2 py-0.5 rounded-md bg-red-600 text-white text-[10px] font-black uppercase tracking-wider hover:bg-red-500 cursor-pointer"
                        >
                            Stop
                        </button>
                    </div>
                </div>
            )}

            <PromptModal
                isOpen={isLinkPromptOpen}
                title="Insert Link"
                label="URL"
                defaultValue={previousUrl}
                placeholder="https://example.com"
                onConfirm={handleLinkConfirm}
                onCancel={() => setIsLinkPromptOpen(false)}
            />
        </div>
    );
};
