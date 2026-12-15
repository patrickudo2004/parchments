import React, { useEffect, useState, useCallback, useMemo, useRef } from 'react';
import { useEditor, EditorContent, ReactNodeViewRenderer, type Editor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Underline from '@tiptap/extension-underline';
import TextAlign from '@tiptap/extension-text-align';
import Color from '@tiptap/extension-color';
import { TextStyle } from '@tiptap/extension-text-style';
import Highlight from '@tiptap/extension-highlight';
import Placeholder from '@tiptap/extension-placeholder';
import Link from '@tiptap/extension-link';
import BulletList from '@tiptap/extension-bullet-list';
import OrderedList from '@tiptap/extension-ordered-list';
import ListItem from '@tiptap/extension-list-item';
import Blockquote from '@tiptap/extension-blockquote';
import TaskList from '@tiptap/extension-task-list';
import TaskItem from '@tiptap/extension-task-item';
import { Table } from '@tiptap/extension-table';
import TableRow from '@tiptap/extension-table-row';
import TableHeader from '@tiptap/extension-table-header';
import TableCell from '@tiptap/extension-table-cell';
import CharacterCount from '@tiptap/extension-character-count';
import { ScriptureExtension } from './extensions/ScriptureExtension';
import { ScriptureQuoteExtension } from './extensions/ScriptureQuoteExtension';
import { TimestampExtension } from './extensions/TimestampExtension';
import { DocumentRefExtension } from './extensions/DocumentRefExtension';
import { ScriptureTooltipProvider } from './ScriptureTooltip';
import { VoiceNotePlayer } from '@/components/voice/VoiceNotePlayer';
import { RotateCcw, LogOut, Share2, Folder, PlayCircle, Headphones } from 'lucide-react';
import { audioBibleController } from '@/lib/audio/audioBibleController';
import { useAudioBibleStore } from '@/stores/audioBibleStore';
import { EditorToolbar } from './EditorToolbar';
import { FocusExtension } from './extensions/FocusExtension';
import { EnterKeyExtension } from './extensions/EnterKeyExtension';
import { ManualSaveExtension } from './extensions/ManualSaveExtension';
import { TextCaseExtension } from './extensions/TextCaseExtension';
import { useNoteStore } from '@/stores/noteStore';
import { useUIStore } from '@/stores/uiStore';
import Collaboration from '@tiptap/extension-collaboration';
import Image from '@tiptap/extension-image';
import { YjsService } from '@/lib/sync/YjsService';
import { ImageResizer } from './extensions/ImageResizer';
import { useSyncStore } from '@/stores/syncStore';
import { PulpitMode } from './PulpitMode';
import { FrontmatterPanel } from './FrontmatterPanel';

interface RichTextEditorProps {
    activeRoom: string | null;
    identity: { publicKey: string } | null; // Minimal interface needed
    shouldSync: boolean;
}

export const RichTextEditor: React.FC<RichTextEditorProps> = ({ activeRoom, identity, shouldSync }) => {
    const { currentNote, saveCurrentNote, saveLocalAsset, updateCurrentNoteMetadata, updateNoteTranscript, saveTabScrollPosition } = useNoteStore();
    const titleRef = React.useRef<HTMLTextAreaElement>(null);
    const editorScrollRef = React.useRef<HTMLDivElement>(null);
    const latestScrollTopRef = React.useRef<number>(0);
    const editorInstanceRef = React.useRef<Editor | null>(null);
    const {
        writingLayout,
        editorFontFamily,
        editorFontSize,
        editorLineSpacing,
        setEditorStats,
        updateSettings,
        focusedHeadingPos,
        setFocusedHeadingPos,
        enableAutoSave,
        autoSaveFrequency,
        markdownSupport,
        pulpitMode,
        togglePulpitMode
    } = useUIStore();
    const [title, setTitle] = useState(currentNote?.title || '');
    const titleValueRef = useRef(title);
    titleValueRef.current = title;
    const [isSaving, setIsSaving] = useState(false);

    // Guards against double-seeding race: ensures IndexedDB has finished loading
    // before we seed Yjs with local content.
    const [isPersistenceSynced, setIsPersistenceSynced] = useState(false);
    const [isSaveToFolderDialogOpen, setIsSaveToFolderDialogOpen] = useState(false);
    const { folders } = useNoteStore();
    const { showToast, openShareModal, isMiniMode, isSermonMediaDockOpen, toggleSermonMediaDock } = useUIStore();
    const audioMode = useAudioBibleStore((s) => s.mode);
    const audioStatus = useAudioBibleStore((s) => s.status);
    const activeSermonNoteId = useAudioBibleStore((s) => s.activeSermonNoteId);
    const isProofListeningThisNote =
        audioMode === 'sermon-note' &&
        audioStatus !== 'idle' &&
        Boolean(currentNote?.id) &&
        activeSermonNoteId === currentNote?.id;


    // 1. Initialize Yjs Doc for this note
    const { ydoc, provider } = useMemo(() => {
        if (!currentNote || !shouldSync) return { ydoc: null, provider: null };
        return {
            ydoc: YjsService.getDoc(currentNote.id),
            provider: YjsService.getProvider(currentNote.id)
        };
    }, [currentNote?.id, shouldSync, activeRoom, identity]);

    // Wait for IndexedDB persistence to fully load before allowing content seeding.
    // This prevents the double-seed race: without this guard the editor seeds empty content,
    // then IndexedDB finishes loading and Yjs merges — resulting in duplicated text.
    useEffect(() => {
        if (!shouldSync || !currentNote?.id || !ydoc) {
            setIsPersistenceSynced(true); // Non-sync mode: immediately allow seeding
            return;
        }

        setIsPersistenceSynced(false);

        const persistence = YjsService.getPersistence(currentNote.id);
        if (!persistence) {
            setIsPersistenceSynced(true);
            return;
        }

        // whenSynced resolves immediately if already synced, otherwise waits for load
        persistence.whenSynced.then(() => {
            setIsPersistenceSynced(true);
        });
    }, [shouldSync, currentNote?.id, ydoc]);

    // Auto-resize title textarea
    useEffect(() => {
        if (titleRef.current) {
            titleRef.current.style.height = 'auto';
            titleRef.current.style.height = `${titleRef.current.scrollHeight}px`;
        }
    }, [title]);

    // Sync local title state with currentNote
    useEffect(() => {
        if (currentNote) {
            setTitle(currentNote.title);
        }
    }, [currentNote?.id, currentNote?.title]);

    // Title Synchronization via Yjs for Collaboration
    useEffect(() => {
        if (!shouldSync || !ydoc || !currentNote) return;

        const metadata = YjsService.getMetadata(currentNote.id);
        if (!metadata) return;

        // Seed initial title if empty
        const syncedTitle = metadata.get('title');
        if (!syncedTitle && currentNote.title) {
            metadata.set('title', currentNote.title);
            console.log('[Title Sync] Seeded title to Yjs:', currentNote.title);
        } else if (syncedTitle && syncedTitle !== title) {
            // Update local state if Yjs has a different title
            setTitle(syncedTitle);
            console.log('[Title Sync] Updated local title from Yjs:', syncedTitle);
        }

        // Listen for title changes from other collaborators
        const observer = (event: any) => {
            if (event.keysChanged.has('title')) {
                const newTitle = metadata.get('title');
                if (newTitle && newTitle !== title) {
                    setTitle(newTitle);
                    // Also update the note in the database
                    saveCurrentNote(newTitle, currentNote.content);
                    console.log('[Title Sync] Received title update from collaborator:', newTitle);
                }
            }
        };

        metadata.observe(observer);
        return () => metadata.unobserve(observer);
    }, [shouldSync, ydoc, currentNote?.id, currentNote?.content, saveCurrentNote, title]);

    const {
        updateRoomTitle,
        joinedRooms,
        isConnected,
        leaveRoom,
        isLocalSyncActive,
        localSyncRole,
        localSyncMode,
        localSyncNoteId,
        localSyncStatus,
        initializeIdentity,
    } = useSyncStore();

    // Enforce strict read-only when joined as a Presentation Follower on this note!
    const isFollowerReadOnly =
        isLocalSyncActive &&
        localSyncRole === 'guest' &&
        localSyncMode === 'follower' &&
        (!localSyncNoteId || localSyncNoteId === currentNote?.id);

    // Title Discovery for Shared Rooms: Update sidebar title once data is synced
    // BUT: Only update if the activeRoom is a NOTE room, not a FOLDER room
    useEffect(() => {
        if (!activeRoom || !currentNote?.title || currentNote.title === 'Shared Room Note') return;

        // Find if this activeRoom corresponds to a folder
        const activeFolderRoom = joinedRooms.find(r => r.hash === activeRoom && r.type === 'folder');

        // ONLY update title if activeRoom is NOT a folder (i.e., it's a note or unknown)
        // This prevents note titles from overwriting folder titles
        if (!activeFolderRoom) {
            const activeNoteRoom = joinedRooms.find(r => r.hash === activeRoom);
            if (activeNoteRoom && activeNoteRoom.title !== currentNote.title) {
                updateRoomTitle(activeRoom, currentNote.title);
            }
        }
    }, [activeRoom, currentNote?.title, updateRoomTitle, joinedRooms]);

    const activeNoteIdRef = useRef<string | null>(currentNote?.id || null);
    const lastLoadedNoteIdRef = useRef<string | null>(currentNote?.id || null);
    const pendingSaveRef = useRef<{ title: string; content: string; noteId: string } | null>(null);
    const saveTimeoutRef = useRef<any>(null);

    // Synchronously flush pending saves when switching notes
    useEffect(() => {
        const prevNoteId = activeNoteIdRef.current;
        const currentId = currentNote?.id || null;

        if (prevNoteId && currentId && prevNoteId !== currentId) {
            // Cancel pending timeout
            if (saveTimeoutRef.current) {
                clearTimeout(saveTimeoutRef.current);
                saveTimeoutRef.current = null;
            }
            // Flush unsaved edits to the PREVIOUS note ID so they never overwrite the new note
            if (pendingSaveRef.current && pendingSaveRef.current.noteId === prevNoteId) {
                const { title: t, content: c, noteId: nid } = pendingSaveRef.current;
                pendingSaveRef.current = null;
                saveCurrentNote(t, c, nid);
            }
        }

        activeNoteIdRef.current = currentId;
    }, [currentNote?.id, saveCurrentNote]);

    // Restore saved scroll position when opening/switching to a tab
    useEffect(() => {
        const noteId = currentNote?.id;
        if (!noteId) return;
        const savedScroll = useNoteStore.getState().tabScrollPositions[noteId];
        if (typeof savedScroll === 'number' && savedScroll > 0) {
            const raf = requestAnimationFrame(() => {
                if (editorScrollRef.current) {
                    editorScrollRef.current.scrollTop = savedScroll;
                    latestScrollTopRef.current = savedScroll;
                }
            });
            return () => cancelAnimationFrame(raf);
        }
    }, [currentNote?.id]);

    // On unmount, flush any remaining pending save and persist scroll position
    useEffect(() => {
        return () => {
            if (activeNoteIdRef.current) {
                saveTabScrollPosition(activeNoteIdRef.current, latestScrollTopRef.current);
            }
            if (saveTimeoutRef.current) {
                clearTimeout(saveTimeoutRef.current);
                saveTimeoutRef.current = null;
            }
            if (pendingSaveRef.current) {
                const { title: t, content: c, noteId: nid } = pendingSaveRef.current;
                pendingSaveRef.current = null;
                saveCurrentNote(t, c, nid);
            }
        };
    }, [saveCurrentNote, saveTabScrollPosition]);

    // Unified Save Logic via Store
    const saveToDB = async (newTitle: string, newContent: string, targetId?: string) => {
        const idToSave = targetId || activeNoteIdRef.current || currentNote?.id;
        if (!idToSave) return;
        setIsSaving(true);
        try {
            await saveCurrentNote(newTitle, newContent, idToSave);
            if (pendingSaveRef.current?.noteId === idToSave) {
                pendingSaveRef.current = null;
            }
        } finally {
            setIsSaving(false);
        }
    };

    // Debounce Save (respects user autoSaveFrequency setting, min 500ms)
    const debouncedSave = useCallback(
        (t: string, c: string) => {
            if (!enableAutoSave) return;
            const targetId = activeNoteIdRef.current || currentNote?.id;
            if (!targetId) return;

            pendingSaveRef.current = { title: t, content: c, noteId: targetId };

            if (saveTimeoutRef.current) {
                clearTimeout(saveTimeoutRef.current);
            }

            const delayMs = Math.max(500, Math.min(30000, autoSaveFrequency || 2000));
            saveTimeoutRef.current = setTimeout(() => {
                saveTimeoutRef.current = null;
                saveToDB(t, c, targetId);
            }, delayMs);
        },
        [enableAutoSave, autoSaveFrequency, currentNote?.id, saveCurrentNote]
    );

    const editor = useEditor({
        extensions: [
            StarterKit.configure({
                // Ensure none of our manual ones conflict with StarterKit defaults
                bulletList: false,
                orderedList: false,
                blockquote: false,
                listItem: false,
                underline: false, // We import Underline separately
                link: false, // We import Link separately
            }),
            Underline,
            TextStyle,
            Color,
            Highlight.configure({ multicolor: true }),
            BulletList.configure({
                HTMLAttributes: { class: 'pl-4' },
            }),
            OrderedList.configure({
                HTMLAttributes: { class: 'pl-4' },
            }),
            ListItem.extend({
                addKeyboardShortcuts() {
                    return {
                        ...this.parent?.(),
                        Backspace: () => {
                            const { state, commands } = this.editor;
                            const { selection } = state;
                            const { $from, empty } = selection;

                            if (!empty) {
                                return false;
                            }

                            const parentNode = $from.node(-1);
                            if (parentNode && parentNode.type.name === 'listItem') {
                                const isParagraphEmpty = $from.parent.content.size === 0;
                                if (isParagraphEmpty) {
                                    return commands.liftListItem('listItem');
                                }
                            }

                            return false;
                        },
                    };
                },
            }),
            Blockquote.configure({
                HTMLAttributes: { class: 'border-l-4 border-light-border dark:border-dark-border pl-4 italic' },
            }),
            TaskList,
            TaskItem.configure({ nested: true }),
            Table.configure({
                resizable: true,
                HTMLAttributes: { class: 'parchments-table' },
            }),
            TableRow,
            TableHeader,
            TableCell,
            TextAlign.configure({
                types: ['heading', 'paragraph', 'listItem', 'blockquote'],
            }),
            Link.configure({
                openOnClick: false,
                protocols: ['http', 'https', 'mailto'],
                validate: (href) => /^(?:https?:|mailto:)/i.test(href),
                HTMLAttributes: { class: 'text-primary underline cursor-pointer', rel: 'noopener noreferrer nofollow' },
            }),
            Placeholder.configure({
                placeholder: 'Begin your study or sermon notes here...',
            }),
            CharacterCount,
            ScriptureExtension,
            ScriptureQuoteExtension,
            TimestampExtension,
            DocumentRefExtension,
            FocusExtension,
            EnterKeyExtension,
            TextCaseExtension,
            ManualSaveExtension.configure({
                onSave: () => {
                    if (editor && currentNote) {
                        saveToDB(title, editor.getHTML());
                    }
                },
            }),
            Image.extend({
                addAttributes() {
                    return {
                        ...this.parent?.(),
                        'data-asset-name': {
                            default: null,
                            parseHTML: element => element.getAttribute('data-asset-name'),
                            renderHTML: attributes => {
                                if (!attributes['data-asset-name']) return {};
                                return { 'data-asset-name': attributes['data-asset-name'] };
                            },
                        },
                        width: {
                            default: '100%',
                            renderHTML: attributes => ({
                                width: attributes.width,
                            }),
                            parseHTML: element => element.getAttribute('width'),
                        },
                    };
                },
                addNodeView() {
                    return ReactNodeViewRenderer(ImageResizer);
                },
            }).configure({
                allowBase64: true,
                HTMLAttributes: {
                    class: 'rounded-lg shadow-md max-w-full h-auto my-8 mx-auto block cursor-pointer transition-transform hover:scale-[1.01]',
                },
            }),
            // Collaboration logic - only include if shouldSync
            ...(shouldSync && ydoc ? [Collaboration.configure({ document: ydoc })] : []),
        ],
        editorProps: {
            transformPastedHTML(html) {
                return html
                    .replace(/ style="[^"]*"/gi, '')
                    .replace(/ style='[^']*'/gi, '');
            },
            handlePaste: (view, event) => {
                const items = Array.from(event.clipboardData?.items || []);
                const imageItems = items.filter(item => item.type.startsWith('image'));

                if (imageItems.length > 0) {
                    event.preventDefault();
                    imageItems.forEach(async item => {
                        const file = item.getAsFile();
                        if (file) {
                            const result = await saveLocalAsset(file);
                            if (result) {
                                const { url, fileName } = result;
                                view.dispatch(view.state.tr.replaceSelectionWith(
                                    view.state.schema.nodes.image.create({
                                        src: url,
                                        'data-asset-name': fileName
                                    })
                                ));
                            } else {
                                const reader = new FileReader();
                                reader.onload = () => {
                                    if (typeof reader.result === 'string') {
                                        view.dispatch(view.state.tr.replaceSelectionWith(
                                            view.state.schema.nodes.image.create({
                                                src: reader.result
                                            })
                                        ));
                                    }
                                };
                                reader.readAsDataURL(file);
                            }
                        }
                    });
                    return true;
                }
                return false;
            },
            handleDrop: (view, event, _slice, moved) => {
                if (!moved && event.dataTransfer && event.dataTransfer.files && event.dataTransfer.files.length > 0) {
                    const files = Array.from(event.dataTransfer.files);
                    const images = files.filter(file => file.type.startsWith('image'));

                    if (images.length > 0) {
                        event.preventDefault();
                        images.forEach(async file => {
                            const result = await saveLocalAsset(file);
                            if (result) {
                                const { url, fileName } = result;
                                const { schema } = view.state;
                                const coordinates = view.posAtCoords({ left: event.clientX, top: event.clientY });
                                if (coordinates) {
                                    const node = schema.nodes.image.create({
                                        src: url,
                                        'data-asset-name': fileName
                                    });
                                    const transaction = view.state.tr.insert(coordinates.pos, node);
                                    view.dispatch(transaction);
                                }
                            } else {
                                const reader = new FileReader();
                                reader.onload = () => {
                                    if (typeof reader.result === 'string') {
                                        const { schema } = view.state;
                                        const coordinates = view.posAtCoords({ left: event.clientX, top: event.clientY });
                                        if (coordinates) {
                                            const node = schema.nodes.image.create({
                                                src: reader.result
                                            });
                                            const transaction = view.state.tr.insert(coordinates.pos, node);
                                            view.dispatch(transaction);
                                        }
                                    }
                                };
                                reader.readAsDataURL(file);
                            }
                        });
                        return true;
                    }
                }
                return false;
            },
        },
        // When sync is enabled, don't set initial content - let Yjs load from IndexedDB
        // Only set content when in local-only mode
        ...(shouldSync ? {} : { content: currentNote?.content || '' }),
        enableInputRules: markdownSupport ? true : ['scripture', 'scriptureQuote'],
        onCreate: ({ editor: createdEditor }) => {
            editorInstanceRef.current = createdEditor;
        },
        onUpdate: ({ editor }) => {
            if (editor.isDestroyed) return;
            const html = editor.getHTML();
            debouncedSave(titleValueRef.current, html);
            if (shouldSync && ydoc) {
                const text = ydoc.getText('content');
                if (text.toString() !== html) {
                    ydoc.transact(() => {
                        text.delete(0, text.length);
                        text.insert(0, html);
                    }, 'rich-text-editor-sync');
                }
            }
        },
        onDestroy: () => {
            const destroyed = editorInstanceRef.current;
            editorInstanceRef.current = null;
            const ui = useUIStore.getState();
            if (destroyed && ui.activeEditor === destroyed) {
                ui.setEditor(null);
            }
        },
    }, [currentNote?.id, ydoc, provider, shouldSync, activeRoom, identity, markdownSupport]);

    // Seed Yjs with local content if it's empty and we're starting a sync session.
    // IMPORTANT: We guard behind isPersistenceSynced to prevent double-seeding.
    // Without this guard the editor sees an empty YDoc (IndexedDB still loading),
    // seeds local content, then IndexedDB merges — causing duplicated text.
    useEffect(() => {
        if (!isPersistenceSynced) return; // Wait for IndexedDB to finish loading first

        if (editor && !editor.isDestroyed && shouldSync && currentNote?.content && ydoc) {
            const fragment = ydoc.getXmlFragment('default');

            // Get current editor HTML to compare
            const editorHTML = editor.getHTML();
            const isEditorEmpty = editorHTML === '<p></p>' || editorHTML === '';

            console.log('[RichTextEditor] Seeding check (post-persistence-sync):', {
                fragmentLength: fragment.length,
                fragmentToString: fragment.toString().substring(0, 100),
                editorHTML: editorHTML.substring(0, 100),
                isEditorEmpty,
                hasLocalContent: !!currentNote?.content,
                noteId: currentNote?.id
            });

            // Seed only if the fragment is genuinely empty after IndexedDB has loaded
            if ((fragment.length === 0 || isEditorEmpty) && currentNote?.content) {
                console.log('[RichTextEditor] Seeding Yjs doc with local content (post-persistence sync)');
                editor.commands.setContent(currentNote.content);
            }
        }
    }, [editor, isPersistenceSynced, shouldSync, currentNote?.id, currentNote?.content, ydoc]);

    // Clear Yjs cleanup on unmount
    useEffect(() => {
        return () => {
            if (currentNote?.id) {
                // We keep the doc alive in memory while it's being used
                // but we could destroy it if switching notes
            }
        };
    }, [currentNote?.id]);

    const { setEditor } = useUIStore();
    useEffect(() => {
        if (editor && !editor.isDestroyed) {
            setEditor(editor);
            return () => {
                if (useUIStore.getState().activeEditor === editor) {
                    setEditor(null);
                }
            };
        }
    }, [editor, setEditor]);

    // Sync Focus Mode with Editor (only when the target heading changes in the store)
    useEffect(() => {
        if (editor && !editor.isDestroyed) {
            // We only need to tell the editor to switch focus if the target changes
            // The extension's apply() method handles position mapping during edits
            editor.commands.setFocusHeading(focusedHeadingPos);
        }
    }, [focusedHeadingPos, editor]); // Removing editor instance as a trigger if possible, or being careful here.

    // Sync Tiptap editability with pulpitMode AND Presentation Follower read-only lock!
    useEffect(() => {
        if (editor && !editor.isDestroyed) {
            editor.setEditable(!pulpitMode && !isFollowerReadOnly);
        }
    }, [editor, pulpitMode, isFollowerReadOnly]);

    // Sync TipTap content when switching active note (e.g. in Pulpit Mode note switcher or Deck)
    useEffect(() => {
        if (editor && !editor.isDestroyed && currentNote && !shouldSync) {
            if (lastLoadedNoteIdRef.current !== currentNote.id) {
                lastLoadedNoteIdRef.current = currentNote.id;
                editor.commands.setContent(currentNote.content || '');
            }
        }
    }, [editor, currentNote?.id, currentNote?.content, shouldSync]);

    // Zoom Keyboard Shortcuts
    useEffect(() => {
        const handleZoom = (e: KeyboardEvent) => {
            if (e.ctrlKey || e.metaKey) {
                if (e.key === '=' || e.key === '+') {
                    e.preventDefault();
                    updateSettings({ editorFontSize: Math.min(32, editorFontSize + 1) });
                } else if (e.key === '-') {
                    e.preventDefault();
                    updateSettings({ editorFontSize: Math.max(12, editorFontSize - 1) });
                } else if (e.key === '0') {
                    e.preventDefault();
                    updateSettings({ editorFontSize: 18 });
                }
            }
        };

        window.addEventListener('keydown', handleZoom);
        return () => window.removeEventListener('keydown', handleZoom);
    }, [editorFontSize, updateSettings]);

    // Update word count stats
    useEffect(() => {
        if (editor && !editor.isDestroyed) {
            const updateStats = () => {
                if (editor.isDestroyed) return;
                const words = editor.storage.characterCount.words();
                const characters = editor.storage.characterCount.characters();
                setEditorStats(words || 0, characters || 0);
            };

            updateStats(); // Initial update
            editor.on('update', updateStats);

            return () => {
                editor.off('update', updateStats);
            };
        }
    }, [editor, setEditorStats]);

    const handleTitleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
        const newTitle = e.target.value.replace(/\n/g, ''); // Prevent newlines in title
        setTitle(newTitle);

        if (currentNote?.metadata && currentNote.metadata.title !== undefined) {
            updateCurrentNoteMetadata({ title: newTitle });
        }

        // Sync title to Yjs metadata for collaboration
        if (shouldSync && currentNote) {
            YjsService.setMetadata(currentNote.id, 'title', newTitle);
        }

        if (editor) {
            debouncedSave(newTitle, editor.getHTML());
        }
    };

    if (!currentNote) return null;

    if (pulpitMode && editor) {
        return <PulpitMode editor={editor} title={title} onExit={togglePulpitMode} />;
    }

    return (
        <div className="flex-1 flex flex-col h-full bg-white dark:bg-dark-surface overflow-hidden">
            <EditorToolbar editor={editor} />

            {focusedHeadingPos !== null && (
                <div className="bg-primary/5 border-b border-primary/10 px-6 py-2 flex items-center justify-between animate-in slide-in-from-top duration-300">
                    <div className="flex items-center gap-3">
                        <div className="w-6 h-6 rounded bg-primary/20 flex items-center justify-center text-primary">
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" /></svg>
                        </div>
                        <span className="text-[10px] font-black uppercase tracking-widest text-primary">Focused on Section</span>
                    </div>
                    <button
                        onClick={() => setFocusedHeadingPos(null)}
                        className="text-[10px] font-black uppercase tracking-widest bg-primary text-white px-3 py-1 rounded hover:bg-primary-hover transition-colors"
                    >
                        Exit Focus
                    </button>
                </div>
            )}
            <div
                ref={editorScrollRef}
                data-testid="editor-scroll-container"
                onScroll={(e) => {
                    const top = e.currentTarget.scrollTop;
                    latestScrollTopRef.current = top;
                    if (activeNoteIdRef.current) {
                        saveTabScrollPosition(activeNoteIdRef.current, top);
                    }
                }}
                className="flex-1 overflow-y-auto custom-scrollbar"
            >
                <div
                    className={`mx-auto min-h-full transition-all duration-300 ${
                        isMiniMode
                            ? 'py-3 px-3.5 max-w-none'
                            : `py-8 px-4 md:py-16 md:px-8 ${writingLayout === 'centered' ? 'max-w-4xl shadow-sm bg-light-surface dark:bg-dark-background/30' : 'max-w-none'}`
                    }`}
                    style={{
                        fontFamily: editorFontFamily === 'serif' ? '"Source Serif 4", Georgia, serif' : 'Inter, sans-serif',
                    }}
                >
                    {/* Collaborative Import Banner */}
                    {currentNote.isSharedPlaceholder && (
                        <div className="mb-6 p-4 bg-primary/10 border border-primary/20 rounded-2xl flex items-center justify-between flex-wrap gap-4 shadow-sm animate-in slide-in-from-top duration-300">
                            <div className="space-y-1">
                                <h4 className="text-xs font-black uppercase tracking-widest text-primary">Collaborative Shared Note</h4>
                                <p className="text-[11px] text-light-text-secondary dark:text-dark-text-secondary leading-relaxed font-semibold">
                                    Save this note to one of your folders to keep it in your local library.
                                </p>
                            </div>
                            <button
                                onClick={() => setIsSaveToFolderDialogOpen(true)}
                                className="px-4 py-2 bg-primary text-white text-xs font-black uppercase tracking-wider rounded-xl shadow-lg shadow-primary/20 hover:bg-primary-hover transition-all active:scale-95 shrink-0"
                            >
                                Save to Folder
                            </button>
                        </div>
                    )}

                    {/* Note Header / Title — Obsidian-calibrated proportions for long sermon titles */}
                    <textarea
                        ref={titleRef}
                        value={title}
                        onChange={handleTitleChange}
                        readOnly={pulpitMode || isFollowerReadOnly}
                        onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                                e.preventDefault();
                                editor?.chain().focus().run(); // Focus editor on Enter
                            }
                        }}
                        placeholder="Note Title"
                        rows={1}
                        className={`w-full ${isMiniMode ? 'text-lg leading-snug mb-2.5' : 'text-2xl sm:text-[30px] md:text-[32px] leading-tight mb-5'} font-extrabold tracking-tight bg-transparent border-none outline-none focus:ring-0 placeholder:opacity-20 transition-all hover:placeholder:opacity-30 resize-none overflow-hidden block break-words ${focusedHeadingPos !== null ? 'opacity-20 blur-[1px]' : ''} ${pulpitMode ? 'cursor-default pointer-events-none select-none' : ''}`}
                        style={{ height: 'auto' }}
                    />

                    {/* Meta Info */}
                    {!isMiniMode && (
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between mb-6 border-b border-light-border dark:border-dark-border pb-4">
                        <div className="flex flex-wrap items-center gap-2 sm:gap-4 text-xs font-bold text-light-text-disabled uppercase tracking-widest">
                            <span>Created: {new Date(currentNote.createdAt).toLocaleDateString()}</span>
                            <span>•</span>
                            <span className={isSaving ? 'text-primary animate-pulse' : ''}>
                                {isSaving ? 'Saving...' : 'All Saved'}
                            </span>
                            {/* Real-time Sync Connection Badge (only shown during active LAN Wi-Fi sync or room collaboration) */}
                            {shouldSync && (isLocalSyncActive || !!activeRoom) && (
                                <span
                                    className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider transition-all ${
                                        (isLocalSyncActive ? localSyncStatus === 'connected' || localSyncStatus === 'hosting' : isConnected)
                                            ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                                            : 'bg-amber-400/10 text-amber-500 animate-pulse'
                                    }`}
                                >
                                    <span className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${
                                        (isLocalSyncActive ? localSyncStatus === 'connected' || localSyncStatus === 'hosting' : isConnected) ? 'bg-emerald-500' : 'bg-amber-400'
                                    }`} />
                                    {isLocalSyncActive
                                        ? (localSyncStatus === 'connected' || localSyncStatus === 'hosting'
                                            ? (isFollowerReadOnly ? 'Following Live' : 'Sync Connected')
                                            : 'Connecting...')
                                        : (isConnected ? 'Sync Connected' : 'Connecting...')}
                                </span>
                            )}
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                            {/* Watch & Study Media Dock Toggle */}
                            {!isMiniMode && (
                                <button
                                    data-testid="editor-watch-study-btn"
                                    onClick={toggleSermonMediaDock}
                                    className={`flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-lg transition-all text-[10px] font-black uppercase tracking-wider cursor-pointer ${
                                        isSermonMediaDockOpen || currentNote.metadata?.sermonMedia
                                            ? 'bg-red-500/15 text-red-600 dark:text-red-400 hover:bg-red-500/25'
                                            : 'bg-primary/10 text-primary hover:bg-primary hover:text-white'
                                    }`}
                                    title="Watch & Study — Attach YouTube or Local Sermon Audio/Video with Clickable Timestamps"
                                >
                                    <PlayCircle size={12} />
                                    <span>{currentNote.metadata?.sermonMedia ? 'Sermon Media' : 'Watch & Study'}</span>
                                </button>
                            )}
                            {/* Sermon Proof-Listening ("Listen to My Notes") */}
                            {!isMiniMode && (
                                <button
                                    data-testid="editor-listen-note-btn"
                                    onClick={() => {
                                        if (isProofListeningThisNote) {
                                            audioBibleController.togglePlayPause();
                                        } else {
                                            void audioBibleController.playSermonNote(
                                                currentNote.id,
                                                title,
                                                editor?.getHTML() || currentNote.content
                                            );
                                        }
                                    }}
                                    className={`flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-lg transition-all text-[10px] font-black uppercase tracking-wider cursor-pointer ${
                                        isProofListeningThisNote
                                            ? 'bg-primary text-[#121212] shadow-sm'
                                            : 'bg-primary/10 text-primary hover:bg-primary hover:text-white'
                                    }`}
                                    title="Listen to My Notes — Offline proof-listening with distinct Scripture quote voice & preach-time estimate"
                                >
                                    <Headphones size={12} />
                                    <span>{isProofListeningThisNote ? 'Listening...' : 'Listen'}</span>
                                </button>
                            )}
                            {/* Share Note Button */}
                            <button
                                data-testid="editor-share-note-btn"
                                onClick={async () => {
                                    if (!identity) {
                                        await initializeIdentity();
                                    }
                                    openShareModal(currentNote?.id || null, 'menu');
                                }}
                                className="flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-lg bg-primary/10 text-primary hover:bg-primary hover:text-white transition-all text-[10px] font-black uppercase tracking-wider cursor-pointer"
                                title="Share Note"
                            >
                                <Share2 size={12} />
                                <span>Share Note</span>
                            </button>
                            {/* Leave Room Button — only shown in collaborative mode */}
                            {shouldSync && activeRoom && (
                                <button
                                    onClick={() => {
                                        leaveRoom();
                                        useUIStore.getState().showToast('Left the collaborative room', 'info');
                                    }}
                                    className="flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-lg bg-red-500/10 text-red-500 hover:bg-red-500 hover:text-white transition-all text-[10px] font-black uppercase tracking-wider"
                                    title="Leave collaborative room"
                                >
                                    <LogOut size={12} />
                                    <span>Leave Room</span>
                                </button>
                            )}
                            {/* Manual Save Button */}
                            <button
                                onClick={() => saveToDB(title, editor?.getHTML() || '')}
                                disabled={isSaving || !editor}
                                className="flex items-center gap-2 px-3 py-1.5 min-h-[36px] rounded-lg bg-primary/10 text-primary hover:bg-primary hover:text-white transition-all text-[10px] font-black uppercase tracking-wider disabled:opacity-30 disabled:cursor-not-allowed"
                            >
                                <RotateCcw size={12} className={isSaving ? 'animate-spin' : ''} />
                                <span>Save Now</span>
                            </button>
                        </div>
                    </div>
                    )}

                    {/* Document Properties / YAML Frontmatter */}
                    {!isMiniMode && (
                    <FrontmatterPanel
                        pulpitMode={pulpitMode}
                        onMetadataChange={() => {
                            if (currentNote) {
                                debouncedSave(title, editor?.getHTML() || currentNote.content);
                            }
                        }}
                    />
                    )}

                    {/* Voice Note Player (Inline) */}
                    {currentNote.type === 'voice' && (
                        <div className="mb-8">
                            <VoiceNotePlayer
                                audioBlob={currentNote.audioBlob}
                                audioUrl={currentNote.audioUrl}
                                noteId={currentNote.id}
                                initialDuration={currentNote.duration}
                                existingTranscript={currentNote.transcript}
                                onTranscriptSaved={(text) => {
                                    if (currentNote.id) {
                                        updateNoteTranscript(currentNote.id, text);
                                    }
                                }}
                            />

                            {/* Fallback transcript card ONLY for legacy voice notes whose editor content is empty */}
                            {currentNote.transcript && (!currentNote.content || currentNote.content === '<p></p>') && (
                                <div className="mt-6 p-5 bg-light-background/50 dark:bg-dark-background/30 rounded-2xl border border-light-border dark:border-dark-border">
                                    <div className="flex items-center justify-between mb-3">
                                        <h3 className="text-[10px] font-black uppercase tracking-widest text-light-text-secondary dark:text-dark-text-secondary opacity-50">
                                            Voice Transcript
                                        </h3>
                                        <button
                                            onClick={() => navigator.clipboard.writeText(currentNote.transcript || '')}
                                            className="text-[10px] font-black uppercase tracking-widest text-primary hover:underline"
                                        >
                                            Copy Text
                                        </button>
                                    </div>
                                    <p className="text-base leading-relaxed text-light-text-main dark:text-dark-text-main font-medium border-l-2 border-primary/30 pl-4 py-1">
                                        {currentNote.transcript}
                                    </p>
                                </div>
                            )}

                            <div className="mt-6 border-b border-dashed border-light-border dark:border-dark-border opacity-50" />
                        </div>
                    )}

                    {/* Tiptap Editor — Always visible & editable (including on Voice Notes for continued typing, formatting & inline dictation) */}
                    <ScriptureTooltipProvider>
                        <div
                            className={`prose dark:prose-invert max-w-none tiptap-editor ${focusedHeadingPos !== null ? 'focus-active' : ''} ${pulpitMode ? 'pulpit-active select-none' : ''}`}
                            style={{
                                fontSize: pulpitMode ? `${Math.max(editorFontSize * 1.35, 24)}px` : `${editorFontSize}px`,
                                lineHeight: pulpitMode ? 1.8 : editorLineSpacing,
                            }}
                        >
                            <EditorContent editor={editor} />
                        </div>
                    </ScriptureTooltipProvider>
                </div>
            </div>


            {/* Save to Folder Dialog Overlay */}
            {isSaveToFolderDialogOpen && currentNote && (
                <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/50 backdrop-blur-sm p-4 animate-in fade-in duration-200" onClick={() => setIsSaveToFolderDialogOpen(false)}>
                    <div className="w-full max-w-sm bg-light-surface dark:bg-dark-surface rounded-2xl border border-light-border dark:border-dark-border shadow-2xl p-6 space-y-4 animate-in zoom-in-95 duration-200" onClick={(e) => e.stopPropagation()}>
                        <div className="text-center space-y-1">
                            <h4 className="font-extrabold text-base text-light-text-primary dark:text-dark-text-primary">Select Folder</h4>
                            <p className="text-xs text-light-text-secondary dark:text-dark-text-secondary">Choose a folder to save this collaborative note.</p>
                        </div>
                        <div className="max-h-60 overflow-y-auto space-y-1 p-1">
                            {folders.length === 0 ? (
                                <p className="text-xs italic text-light-text-disabled text-center py-4">No folders created yet.</p>
                            ) : (
                                folders.map(folder => (
                                    <button
                                        key={folder.id}
                                        onClick={async () => {
                                            setIsSaveToFolderDialogOpen(false);
                                            const { db } = await import('@/lib/db');
                                            
                                            // Save to DB
                                            await db.notes.add({
                                                id: currentNote.id,
                                                title: title,
                                                content: editor?.getHTML() || currentNote.content,
                                                folderId: folder.id,
                                                tags: [],
                                                type: currentNote.type || 'text',
                                                createdAt: currentNote.createdAt || Date.now(),
                                                updatedAt: Date.now()
                                            });
                                            
                                            // Update local store state
                                            const store = useNoteStore.getState();
                                            const newNote = {
                                                ...currentNote,
                                                title: title,
                                                isSharedPlaceholder: false,
                                                folderId: folder.id
                                            };
                                            useNoteStore.setState({
                                                notes: [...store.notes, newNote],
                                                currentNote: newNote
                                            });
                                            
                                            showToast('Saved note to folder successfully', 'success');
                                        }}
                                        className="w-full p-3 text-left text-xs font-bold rounded-xl hover:bg-light-background dark:hover:bg-dark-background border border-transparent hover:border-primary/20 transition-all flex items-center gap-2"
                                    >
                                        <Folder size={16} className="text-primary" />
                                        <span className="text-light-text-primary dark:text-dark-text-primary">{folder.name}</span>
                                    </button>
                                ))
                            )}
                        </div>
                        <div className="flex justify-end pt-2">
                            <button
                                onClick={() => setIsSaveToFolderDialogOpen(false)}
                                className="px-4 py-2 border border-light-border dark:border-dark-border text-xs font-bold rounded-xl hover:bg-light-background dark:hover:bg-dark-background transition-all text-light-text-secondary dark:text-dark-text-secondary"
                            >
                                Cancel
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div >
    );
};
