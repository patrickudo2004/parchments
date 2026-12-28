import React, { useState } from 'react';
import { Editor, useEditorState } from '@tiptap/react';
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
    ScissorsLineDashed,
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
    Pilcrow,
    Search,
    MoveVertical,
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
    onOpenFind?: () => void;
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

export const EditorToolbar: React.FC<EditorToolbarProps> = ({ editor, onOpenFind }) => {
    const {
        showToast,
        pulpitMode,
        togglePulpitMode,
        isMobile,
        isMiniMode,
        editorLineSpacing,
        editorParagraphSpacing,
        updateSettings,
    } = useUIStore();
    const { saveLocalAsset, currentNote, saveCurrentNote } = useNoteStore();
    const toolbarContainerRef = React.useRef<HTMLDivElement | null>(null);
    const [toolbarWidth, setToolbarWidth] = useState<number>(typeof window !== 'undefined' ? window.innerWidth : 1280);
    const [isLinkPromptOpen, setIsLinkPromptOpen] = useState(false);
    const [previousUrl, setPreviousUrl] = useState('');
    const [isCaseMenuExpanded, setIsCaseMenuExpanded] = useState(false);
    const [openColorMenu, setOpenColorMenu] = useState<'highlight' | 'text' | null>(null);
    const [openTableMenu, setOpenTableMenu] = useState(false);
    const [openSpacingMenu, setOpenSpacingMenu] = useState(false);
    const [showAdvanced, setShowAdvanced] = useState(false);
    const [isSaving, setIsSaving] = useState(false);

    // Subscribe to TipTap selection/transaction changes so toolbar active states NEVER go stale on arrow keys!
    const edState = useEditorState({
        editor,
        selector: ({ editor: ed }) => {
            if (!ed || ed.isDestroyed) {
                return {
                    canUndo: false,
                    canRedo: false,
                    bold: false,
                    italic: false,
                    underline: false,
                    strike: false,
                    highlight: false,
                    textColor: '',
                    bulletList: false,
                    orderedList: false,
                    taskList: false,
                    h1: false,
                    h2: false,
                    h3: false,
                    paragraph: false,
                    alignLeft: false,
                    alignCenter: false,
                    alignRight: false,
                    blockquote: false,
                    table: false,
                    link: false,
                    blockLineHeight: null as number | null,
                    blockParagraphSpacing: null as number | null,
                };
            }
            return {
                canUndo: ed.can().undo(),
                canRedo: ed.can().redo(),
                bold: ed.isActive('bold'),
                italic: ed.isActive('italic'),
                underline: ed.isActive('underline'),
                strike: ed.isActive('strike'),
                highlight: ed.isActive('highlight'),
                textColor: String(ed.getAttributes('textStyle')?.color || ''),
                bulletList: ed.isActive('bulletList'),
                orderedList: ed.isActive('orderedList'),
                taskList: ed.isActive('taskList'),
                h1: ed.isActive('heading', { level: 1 }),
                h2: ed.isActive('heading', { level: 2 }),
                h3: ed.isActive('heading', { level: 3 }),
                paragraph: ed.isActive('paragraph') && !ed.isActive('heading'),
                alignLeft: ed.isActive({ textAlign: 'left' }),
                alignCenter: ed.isActive({ textAlign: 'center' }),
                alignRight: ed.isActive({ textAlign: 'right' }),
                blockquote: ed.isActive('blockquote'),
                table: ed.isActive('table'),
                link: ed.isActive('link'),
                blockLineHeight: ((): number | null => {
                    const { $from } = ed.state.selection;
                    for (let d = $from.depth; d >= 1; d--) {
                        const n = $from.node(d);
                        if (['paragraph', 'heading', 'listItem', 'blockquote'].includes(n.type.name)) {
                            return n.attrs?.lineHeight ?? null;
                        }
                    }
                    return null;
                })(),
                blockParagraphSpacing: ((): number | null => {
                    const { $from } = ed.state.selection;
                    for (let d = $from.depth; d >= 1; d--) {
                        const n = $from.node(d);
                        if (['paragraph', 'heading', 'listItem', 'blockquote'].includes(n.type.name)) {
                            return n.attrs?.paragraphSpacing ?? null;
                        }
                    }
                    return null;
                })(),
            };
        },
    });
    const [isDictating, setIsDictating] = useState(false);
    const [dictateLevel, setDictateLevel] = useState(0);
    const [dictateActivity, setDictateActivity] = useState<{
        phase: 'idle' | 'listening' | 'transcribing';
        interimText: string;
        engineLabel: string;
    }>({ phase: 'idle', interimText: '', engineLabel: '' });

    React.useEffect(() => {
        if (!editor || editor.isDestroyed) return;
        const el = toolbarContainerRef.current;
        if (!el || typeof ResizeObserver === 'undefined') return;
        const update = () => setToolbarWidth(el.clientWidth || window.innerWidth);
        update();
        const ro = new ResizeObserver(update);
        ro.observe(el);
        return () => ro.disconnect();
    }, [editor]);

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
            const titleInput = document.querySelector<HTMLTextAreaElement>('textarea[placeholder="Note Title"]');
            const liveTitle = titleInput ? titleInput.value : currentNote.title;
            await saveCurrentNote(liveTitle, editor.getHTML());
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
        const countMarks = () => {
            let count = 0;
            editor.state.doc.descendants((node) => {
                if (node.isText && node.marks?.some((m) => m.type.name === 'scripture')) {
                    count++;
                }
            });
            return count;
        };
        const before = countMarks();
        const changed = editor.chain().focus().scanScriptures().run();
        const after = countMarks();
        if (changed && after > before) {
            showToast(`Linked ${after - before} scripture reference${after - before === 1 ? '' : 's'}`, 'success');
        } else if (changed) {
            showToast(`Scripture references refreshed (${after} linked)`, 'success');
        } else {
            showToast('No new scripture references found', 'info');
        }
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
                    setOpenSpacingMenu(false);
                    setOpenColorMenu(prev => (prev === 'highlight' ? null : 'highlight'));
                }}
                isActive={Boolean(edState?.highlight) || openColorMenu === 'highlight'}
                icon={Highlighter}
                title="Highlight Color"
                testId="toolbar-highlight-btn"
            />
            <Button
                onClick={() => {
                    setOpenTableMenu(false);
                    setOpenSpacingMenu(false);
                    setOpenColorMenu(prev => (prev === 'text' ? null : 'text'));
                }}
                isActive={Boolean(edState?.textColor) || openColorMenu === 'text'}
                icon={Palette}
                title="Text Color"
                testId="toolbar-color-btn"
            />
        </div>
    );

    // Keep Normal/H1/H2/H3 directly visible on 1440px laptops (toolbarWidth ~1060px),
    // while moving secondary controls into the More tray cleanly below 1280px so nothing ever wraps or clips!
    const useCompactOverflow = isMiniMode || isMobile || toolbarWidth < 1280;
    const showInlineHeadings = !isMiniMode && !isMobile && toolbarWidth >= 880;
    const collapseSecondaryLists = isMiniMode || isMobile || toolbarWidth < 540;
    const showDictateLabel = !isMiniMode && !isMobile && toolbarWidth >= 1340;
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
                            disabled={!edState?.canUndo}
                            icon={Undo}
                            title="Undo (Ctrl+Z)"
                        />
                        <Button
                            onClick={() => editor.chain().focus().redo().run()}
                            disabled={!edState?.canRedo}
                            icon={Redo}
                            title="Redo (Ctrl+Y)"
                        />
                    </div>

                    {/* Basic Formatting Group */}
                    <div className="flex items-center gap-0.5 pr-1.5 border-r border-light-border dark:border-dark-border mr-0.5 shrink-0">
                        <Button
                            onClick={() => editor.chain().focus().toggleBold().run()}
                            isActive={Boolean(edState?.bold)}
                            icon={Bold}
                            title="Bold (Ctrl+B)"
                        />
                        <Button
                            onClick={() => editor.chain().focus().toggleItalic().run()}
                            isActive={Boolean(edState?.italic)}
                            icon={Italic}
                            title="Italic (Ctrl+I)"
                        />
                        <Button
                            onClick={() => editor.chain().focus().toggleUnderline().run()}
                            isActive={Boolean(edState?.underline)}
                            icon={Underline}
                            title="Underline (Ctrl+U)"
                        />
                        {renderHighlightAndColorControls()}
                    </div>

                    {/* Inline Normal + H1 / H2 / H3 on standard desktop (>= 880px toolbar, e.g., 1440px laptop!) */}
                    {showInlineHeadings && (
                        <div className="flex items-center gap-0.5 pr-1.5 border-r border-light-border dark:border-dark-border mr-0.5 shrink-0">
                            <Button
                                onClick={() => editor.chain().focus().setParagraph().run()}
                                isActive={Boolean(edState?.paragraph)}
                                icon={Pilcrow}
                                title="Normal Text / Paragraph"
                                testId="toolbar-normal-btn"
                            />
                            <Button
                                onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()}
                                isActive={Boolean(edState?.h1)}
                                icon={Heading1}
                                title="Heading 1"
                                testId="toolbar-h1-btn"
                            />
                            <Button
                                onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
                                isActive={Boolean(edState?.h2)}
                                icon={Heading2}
                                title="Heading 2"
                                testId="toolbar-h2-btn"
                            />
                            <Button
                                onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}
                                isActive={Boolean(edState?.h3)}
                                icon={Heading3}
                                title="Heading 3"
                                testId="toolbar-h3-btn"
                            />
                        </div>
                    )}

                    {/* Lists & Outlining */}
                    <div className="flex items-center gap-0.5 shrink-0">
                        <Button
                            onClick={() => editor.chain().focus().toggleBulletList().run()}
                            isActive={Boolean(edState?.bulletList)}
                            icon={List}
                            title="Bullet List"
                        />
                        <Button
                            onClick={() => editor.chain().focus().toggleOrderedList().run()}
                            isActive={Boolean(edState?.orderedList)}
                            icon={ListOrdered}
                            title="Numbered List"
                        />
                        {!collapseSecondaryLists && (
                            <>
                                <Button
                                    onClick={() => editor.chain().focus().toggleTaskList().run()}
                                    isActive={Boolean(edState?.taskList)}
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

                    {/* Quick Spacing & Find in Note (accessible on desktop) */}
                    {!isMiniMode && !isMobile && (
                        <div className="flex items-center gap-0.5 pl-1 ml-1 border-l border-light-border dark:border-dark-border shrink-0">
                            <Button
                                onClick={() => {
                                    setOpenColorMenu(null);
                                    setOpenTableMenu(false);
                                    setOpenSpacingMenu((prev) => !prev);
                                }}
                                isActive={openSpacingMenu}
                                icon={MoveVertical}
                                title="Line & Paragraph Spacing"
                                testId="toolbar-spacing-btn"
                            />
                            {onOpenFind && (
                                <Button
                                    onClick={onOpenFind}
                                    icon={Search}
                                    title="Find & Replace in Note (Ctrl+F)"
                                    testId="toolbar-find-btn"
                                />
                            )}
                        </div>
                    )}

                    {/* Full-Width Single-Row Desktop Extended Actions */}
                    {!useCompactOverflow && (
                        <>
                            <div className="w-[1px] h-4 bg-light-border dark:bg-dark-border mx-1 shrink-0" />

                            {/* Alignments */}
                            <div className="flex items-center gap-0.5 pr-1.5 border-r border-light-border dark:border-dark-border mr-0.5 shrink-0">
                                <Button
                                    onClick={() => editor.chain().focus().setTextAlign('left').run()}
                                    isActive={Boolean(edState?.alignLeft)}
                                    icon={AlignLeft}
                                    title="Align Left"
                                />
                                <Button
                                    onClick={() => editor.chain().focus().setTextAlign('center').run()}
                                    isActive={Boolean(edState?.alignCenter)}
                                    icon={AlignCenter}
                                    title="Align Center"
                                />
                                <Button
                                    onClick={() => editor.chain().focus().setTextAlign('right').run()}
                                    isActive={Boolean(edState?.alignRight)}
                                    icon={AlignRight}
                                    title="Align Right"
                                />
                            </div>

                            {/* Quote, Divider, Table, Strike, Clear Formats */}
                            <div className="flex items-center gap-0.5 pr-1.5 border-r border-light-border dark:border-dark-border mr-0.5 shrink-0">
                                <Button
                                    onClick={() => editor.chain().focus().toggleBlockquote().run()}
                                    isActive={Boolean(edState?.blockquote)}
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
                                    onClick={() => editor.chain().focus().setPageBreak().run()}
                                    icon={ScissorsLineDashed}
                                    title="Insert Page Break (Ctrl+Enter)"
                                    testId="toolbar-pagebreak-btn"
                                />
                                <Button
                                    onClick={() => {
                                        setOpenColorMenu(null);
                                        setOpenSpacingMenu(false);
                                        setOpenTableMenu((prev) => !prev);
                                    }}
                                    isActive={Boolean(edState?.table) || openTableMenu}
                                    icon={TableIcon}
                                    title="Insert or Edit Table"
                                    testId="toolbar-table-btn"
                                />
                                <Button
                                    onClick={() => editor.chain().focus().toggleStrike().run()}
                                    isActive={Boolean(edState?.strike)}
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
                                    isActive={Boolean(edState?.link)}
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

            {/* Per-Paragraph Line & Paragraph Spacing Popover Bar */}
            {openSpacingMenu && (
                <div
                    data-testid="toolbar-spacing-menu"
                    className="px-3 py-1.5 border-t border-light-border dark:border-dark-border bg-light-background/95 dark:bg-dark-background/95 flex flex-wrap items-center gap-2 text-[10px]"
                >
                    <span className="font-black uppercase tracking-widest text-primary shrink-0">
                        Selected Paragraph
                    </span>
                    <span className="text-light-text-secondary dark:text-dark-text-secondary font-bold shrink-0">
                        Line:
                    </span>
                    <button
                        type="button"
                        data-testid="spacing-line-default"
                        onMouseDown={(e) => { if (!isMobile) e.preventDefault(); }}
                        onClick={() => editor.chain().focus().setBlockLineHeight(null).run()}
                        className={`px-2 py-0.5 rounded-md font-bold cursor-pointer transition-colors ${
                            edState?.blockLineHeight === null || edState?.blockLineHeight === undefined
                                ? 'bg-primary text-[#121212]'
                                : 'border border-light-border dark:border-dark-border hover:border-primary'
                        }`}
                        title={`Inherit global default (${editorLineSpacing})`}
                    >
                        Default
                    </button>
                    {[1.0, 1.15, 1.35, 1.5, 1.8, 2.0].map((val) => {
                        const isSelected =
                            edState?.blockLineHeight !== null &&
                            edState?.blockLineHeight !== undefined &&
                            Math.abs(edState.blockLineHeight - val) < 0.02;
                        return (
                            <button
                                key={val}
                                type="button"
                                data-testid={`spacing-line-${val}`}
                                onMouseDown={(e) => { if (!isMobile) e.preventDefault(); }}
                                onClick={() => editor.chain().focus().setBlockLineHeight(val).run()}
                                className={`px-2 py-0.5 rounded-md font-bold cursor-pointer transition-colors ${
                                    isSelected
                                        ? 'bg-primary text-[#121212]'
                                        : 'border border-light-border dark:border-dark-border hover:border-primary'
                                }`}
                            >
                                {val.toFixed(val === 1 || val === 2 || val === 1.5 ? 1 : 2)}
                            </button>
                        );
                    })}
                    <div className="w-[1px] h-4 bg-light-border dark:border-dark-border mx-1 hidden sm:block" />
                    <span className="text-light-text-secondary dark:text-dark-text-secondary font-bold shrink-0">
                        Gap:
                    </span>
                    <button
                        type="button"
                        data-testid="spacing-gap-default"
                        onMouseDown={(e) => { if (!isMobile) e.preventDefault(); }}
                        onClick={() => editor.chain().focus().setBlockParagraphSpacing(null).run()}
                        className={`px-2 py-0.5 rounded-md font-bold cursor-pointer transition-colors ${
                            edState?.blockParagraphSpacing === null || edState?.blockParagraphSpacing === undefined
                                ? 'bg-primary text-[#121212]'
                                : 'border border-light-border dark:border-dark-border hover:border-primary'
                        }`}
                        title={`Inherit global default (${editorParagraphSpacing}em)`}
                    >
                        Default
                    </button>
                    {[
                        { label: 'Tight', val: 0.25 },
                        { label: 'Normal', val: 0.55 },
                        { label: 'Relaxed', val: 0.9 },
                        { label: 'Wide', val: 1.3 },
                    ].map((opt) => {
                        const isSelected =
                            edState?.blockParagraphSpacing !== null &&
                            edState?.blockParagraphSpacing !== undefined &&
                            Math.abs(edState.blockParagraphSpacing - opt.val) < 0.05;
                        return (
                            <button
                                key={opt.label}
                                type="button"
                                data-testid={`spacing-gap-${opt.label.toLowerCase()}`}
                                onMouseDown={(e) => { if (!isMobile) e.preventDefault(); }}
                                onClick={() => editor.chain().focus().setBlockParagraphSpacing(opt.val).run()}
                                className={`px-2 py-0.5 rounded-md font-bold cursor-pointer transition-colors ${
                                    isSelected
                                        ? 'bg-primary text-[#121212]'
                                        : 'border border-light-border dark:border-dark-border hover:border-primary'
                                }`}
                            >
                                {opt.label}
                            </button>
                        );
                    })}
                    <div className="w-[1px] h-4 bg-light-border dark:border-dark-border mx-1 hidden sm:block" />
                    <button
                        type="button"
                        data-testid="spacing-apply-default"
                        onMouseDown={(e) => { if (!isMobile) e.preventDefault(); }}
                        onClick={() => {
                            const nextLine = edState?.blockLineHeight ?? editorLineSpacing;
                            const nextGap = edState?.blockParagraphSpacing ?? editorParagraphSpacing;
                            updateSettings({
                                editorLineSpacing: nextLine,
                                editorParagraphSpacing: nextGap,
                            });
                            editor
                                .chain()
                                .focus()
                                .applyBlockLineHeightToAll(null)
                                .applyBlockParagraphSpacingToAll(null)
                                .run();
                            showToast('Applied spacing as default for all notes', 'success');
                        }}
                        className="px-2 py-0.5 rounded-md font-bold border border-primary/40 text-primary hover:bg-primary/10 shrink-0 cursor-pointer"
                        title="Apply this paragraph's spacing as the default across all notes"
                    >
                        Apply as default
                    </button>
                    <button
                        type="button"
                        onMouseDown={(e) => { if (!isMobile) e.preventDefault(); }}
                        onClick={() => setOpenSpacingMenu(false)}
                        className="ml-auto px-2 py-0.5 font-bold text-light-text-disabled hover:text-primary shrink-0 cursor-pointer"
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

                    {/* Headings Normal / H1 / H2 / H3 (shown in tray when not inline) */}
                    {!showInlineHeadings && (
                        <div className="flex items-center gap-0.5 pr-2 border-r border-light-border dark:border-dark-border shrink-0">
                            <Button
                                onClick={() => editor.chain().focus().setParagraph().run()}
                                isActive={Boolean(edState?.paragraph)}
                                icon={Pilcrow}
                                title="Normal Text / Paragraph"
                                testId="mobile-toolbar-normal-btn"
                            />
                            <Button
                                onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()}
                                isActive={Boolean(edState?.h1)}
                                icon={Heading1}
                                title="Heading 1"
                                testId="mobile-toolbar-h1-btn"
                            />
                            <Button
                                onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
                                isActive={Boolean(edState?.h2)}
                                icon={Heading2}
                                title="Heading 2"
                                testId="mobile-toolbar-h2-btn"
                            />
                            <Button
                                onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}
                                isActive={Boolean(edState?.h3)}
                                icon={Heading3}
                                title="Heading 3"
                                testId="mobile-toolbar-h3-btn"
                            />
                        </div>
                    )}

                    {/* Quote, Divider, Strike, Clear */}
                    <div className="flex items-center gap-0.5 pr-2 border-r border-light-border dark:border-dark-border shrink-0">
                        <Button
                            onClick={() => editor.chain().focus().toggleBlockquote().run()}
                            isActive={Boolean(edState?.blockquote)}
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
                            onClick={() => editor.chain().focus().setPageBreak().run()}
                            icon={ScissorsLineDashed}
                            title="Insert Page Break (Ctrl+Enter)"
                            testId="mobile-toolbar-pagebreak-btn"
                        />
                        <Button
                            onClick={() => {
                                setOpenColorMenu(null);
                                setOpenSpacingMenu(false);
                                setOpenTableMenu((prev) => !prev);
                            }}
                            isActive={Boolean(edState?.table) || openTableMenu}
                            icon={TableIcon}
                            title="Insert or Edit Table"
                            testId="mobile-toolbar-table-btn"
                        />
                        <Button
                            onClick={() => editor.chain().focus().toggleStrike().run()}
                            isActive={Boolean(edState?.strike)}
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
                            isActive={Boolean(edState?.alignLeft)}
                            icon={AlignLeft}
                            title="Align Left"
                        />
                        <Button
                            onClick={() => editor.chain().focus().setTextAlign('center').run()}
                            isActive={Boolean(edState?.alignCenter)}
                            icon={AlignCenter}
                            title="Align Center"
                        />
                        <Button
                            onClick={() => editor.chain().focus().setTextAlign('right').run()}
                            isActive={Boolean(edState?.alignRight)}
                            icon={AlignRight}
                            title="Align Right"
                        />
                    </div>

                    {/* Media & Advanced options (duplicate Pulpit button removed) */}
                    <div className="flex items-center gap-1 shrink-0">
                        <Button
                            onClick={setLink}
                            isActive={Boolean(edState?.link)}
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
                        {(isMiniMode || isMobile) && onOpenFind && (
                            <Button
                                onClick={onOpenFind}
                                icon={Search}
                                title="Find & Replace in Note (Ctrl+F)"
                                testId="mobile-toolbar-find-btn"
                            />
                        )}
                        {(isMiniMode || isMobile) && (
                            <Button
                                onClick={() => {
                                    setOpenColorMenu(null);
                                    setOpenTableMenu(false);
                                    setOpenSpacingMenu((prev) => !prev);
                                }}
                                isActive={openSpacingMenu}
                                icon={MoveVertical}
                                title="Line & Paragraph Spacing"
                            />
                        )}

                        {isCaseMenuExpanded ? (
                            <div className="flex items-center gap-1.5 bg-light-background dark:bg-dark-background p-1 rounded-lg border border-primary/20 animate-in fade-in duration-200">
                                <button
                                    type="button"
                                    onMouseDown={(e) => { if (!isMobile) e.preventDefault(); }}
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
                                    onMouseDown={(e) => { if (!isMobile) e.preventDefault(); }}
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
                                    onMouseDown={(e) => { if (!isMobile) e.preventDefault(); }}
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
                                    onMouseDown={(e) => { if (!isMobile) e.preventDefault(); }}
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
