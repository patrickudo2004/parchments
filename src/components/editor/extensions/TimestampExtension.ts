import { Node, mergeAttributes } from '@tiptap/core';
import { Plugin } from '@tiptap/pm/state';
import { formatSermonTimestamp, sermonMediaBus } from '@/lib/sermon/sermonMediaUtils';
import { useUIStore } from '@/stores/uiStore';

declare module '@tiptap/core' {
    interface Commands<ReturnType> {
        sermonTimestamp: {
            insertSermonTimestamp: (seconds: number) => ReturnType;
        };
    }
}

/**
 * Clickable inline sermon timestamp chip (e.g. "⏱ 14:32").
 * Clicking seeks the attached Watch & Study YouTube/local media dock straight to that second.
 */
export const TimestampExtension = Node.create({
    name: 'sermonTimestamp',
    group: 'inline',
    inline: true,
    atom: true,
    selectable: true,

    addAttributes() {
        return {
            seconds: {
                default: 0,
                parseHTML: (element) => {
                    const raw = element.getAttribute('data-sermon-timestamp');
                    const parsed = Number(raw);
                    return Number.isFinite(parsed) && parsed >= 0 ? Math.floor(parsed) : 0;
                },
                renderHTML: (attributes) => ({
                    'data-sermon-timestamp': String(Math.max(0, Math.floor(Number(attributes.seconds) || 0))),
                }),
            },
        };
    },

    parseHTML() {
        return [
            {
                tag: 'span[data-sermon-timestamp]',
            },
        ];
    },

    renderHTML({ HTMLAttributes, node }) {
        const seconds = Math.max(0, Math.floor(Number(node.attrs.seconds) || 0));
        const label = formatSermonTimestamp(seconds);
        return [
            'span',
            mergeAttributes(HTMLAttributes, {
                'data-sermon-timestamp': String(seconds),
                contenteditable: 'false',
                role: 'button',
                tabindex: '0',
                title: `Jump sermon media to ${label}`,
                class: 'sermon-timestamp-chip inline-flex items-center gap-1 px-1.5 py-0.5 mx-0.5 rounded-md bg-amber-500/15 hover:bg-amber-500/25 text-amber-700 dark:text-amber-300 border border-amber-500/30 font-mono text-[0.78em] font-bold cursor-pointer select-none transition-colors align-baseline',
            }),
            `⏱ ${label}`,
        ];
    },

    addCommands() {
        return {
            insertSermonTimestamp:
                (seconds: number) =>
                ({ commands }) => {
                    const cleanSec = Math.max(0, Math.floor(Number(seconds) || 0));
                    return commands.insertContent([
                        {
                            type: this.name,
                            attrs: { seconds: cleanSec },
                        },
                        {
                            type: 'text',
                            text: ' ',
                        },
                    ]);
                },
        };
    },

    addProseMirrorPlugins() {
        return [
            new Plugin({
                props: {
                    handleDOMEvents: {
                        click: (_view, event) => {
                            const target = event.target as HTMLElement | null;
                            const chip = target?.closest?.('[data-sermon-timestamp]') as HTMLElement | null;
                            if (!chip) return false;

                            const seconds = Number(chip.getAttribute('data-sermon-timestamp'));
                            if (!Number.isFinite(seconds)) return false;

                            event.preventDefault();
                            event.stopPropagation();

                            const ui = useUIStore.getState();
                            ui.requestMediaSeek(seconds);
                            const sought = sermonMediaBus.seekTo(seconds);
                            if (!sought) {
                                ui.showToast(`Opened media dock at ${formatSermonTimestamp(seconds)}`, 'info');
                            }
                            return true;
                        },
                    },
                },
            }),
        ];
    },
});
