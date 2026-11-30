import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Trash2, ShieldCheck, BookOpen, FileText, X, CheckCircle2, AlertTriangle } from 'lucide-react';
import type { ReadingPlan } from '@/types/database';
import { useReadingPlanStore } from '@/stores/readingPlanStore';
import { useUIStore } from '@/stores/uiStore';

interface DeleteLectioPlanModalProps {
    isOpen: boolean;
    plan: ReadingPlan | null;
    onClose: () => void;
    onDeleted?: (movedToTrash: boolean) => void;
}

export const DeleteLectioPlanModal: React.FC<DeleteLectioPlanModalProps> = ({
    isOpen,
    plan,
    onClose,
    onDeleted,
}) => {
    const { getPlanJournalStats, deletePlan } = useReadingPlanStore();
    const { showToast } = useUIStore();

    const [moveNotesToTrash, setMoveNotesToTrash] = useState(false);
    const [isDeleting, setIsDeleting] = useState(false);
    const [stats, setStats] = useState<{ noteCount: number; completedDays: number; folderName: string | null }>({
        noteCount: 0,
        completedDays: 0,
        folderName: null,
    });

    useEffect(() => {
        if (!isOpen || !plan) return;
        setMoveNotesToTrash(false);
        setIsDeleting(false);
        let cancelled = false;
        getPlanJournalStats(plan.id)
            .then((res) => {
                if (!cancelled) setStats(res);
            })
            .catch(() => {
                if (!cancelled) setStats({ noteCount: 0, completedDays: 0, folderName: null });
            });
        return () => {
            cancelled = true;
        };
    }, [isOpen, plan, getPlanJournalStats]);

    if (!isOpen || !plan) return null;

    const handleConfirmDelete = async () => {
        setIsDeleting(true);
        try {
            await deletePlan(plan.id, { moveNotesToTrash });
            if (moveNotesToTrash && stats.noteCount > 0) {
                showToast(
                    `Deleted "${plan.name}" and moved ${stats.noteCount} journal ${stats.noteCount === 1 ? 'note' : 'notes'} to Trash (30-day recovery).`,
                    'info'
                );
            } else if (stats.noteCount > 0) {
                showToast(
                    `Deleted "${plan.name}". Your ${stats.noteCount} written journal ${stats.noteCount === 1 ? 'note was' : 'notes were'} kept safe!`,
                    'success'
                );
            } else {
                showToast(`Deleted "${plan.name}".`, 'info');
            }
            onDeleted?.(moveNotesToTrash);
            onClose();
        } catch (err) {
            console.error('[DeleteLectioPlanModal] Failed to delete plan:', err);
            showToast('Could not delete reading plan.', 'error');
        } finally {
            setIsDeleting(false);
        }
    };

    return (
        <AnimatePresence>
            <div className="fixed inset-0 z-[180] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
                <motion.div
                    data-testid="delete-lectio-plan-modal"
                    initial={{ opacity: 0, scale: 0.95, y: 12 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.95, y: 12 }}
                    className="w-full max-w-md bg-light-surface dark:bg-dark-surface border border-light-border dark:border-dark-border rounded-3xl shadow-2xl overflow-hidden flex flex-col"
                >
                    {/* Header */}
                    <div className="p-5 border-b border-light-border dark:border-dark-border flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                            <div className="w-10 h-10 rounded-2xl bg-red-500/10 text-red-500 flex items-center justify-center shrink-0">
                                <Trash2 size={20} />
                            </div>
                            <div className="min-w-0">
                                <h3 className="text-base font-black text-light-text-primary dark:text-dark-text-primary tracking-tight">
                                    Delete Reading Plan?
                                </h3>
                                <p className="text-xs text-light-text-secondary dark:text-dark-text-secondary truncate">
                                    {plan.name}
                                </p>
                            </div>
                        </div>
                        <button
                            type="button"
                            onClick={onClose}
                            aria-label="Close modal"
                            className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-full hover:bg-light-background dark:hover:bg-dark-background text-light-text-secondary transition-colors shrink-0"
                        >
                            <X size={18} />
                        </button>
                    </div>

                    {/* Body */}
                    <div className="p-5 space-y-4">
                        {/* Plan Summary Pills */}
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-light-background dark:bg-dark-background border border-light-border dark:border-dark-border font-bold text-light-text-primary dark:text-dark-text-primary">
                                <CheckCircle2 size={13} className="text-emerald-500" />
                                {stats.completedDays} {stats.completedDays === 1 ? 'day' : 'days'} completed
                            </span>
                            <span
                                data-testid="delete-plan-note-count"
                                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-light-background dark:bg-dark-background border border-light-border dark:border-dark-border font-bold text-light-text-primary dark:text-dark-text-primary"
                            >
                                <FileText size={13} className="text-primary" />
                                {stats.noteCount} written journal {stats.noteCount === 1 ? 'note' : 'notes'}
                            </span>
                        </div>

                        {/* Default Protection Notice */}
                        <div
                            className={`p-3.5 rounded-2xl border transition-colors ${
                                moveNotesToTrash
                                    ? 'bg-amber-500/10 border-amber-500/30'
                                    : 'bg-emerald-500/10 border-emerald-500/30'
                            }`}
                        >
                            <div className="flex items-start gap-2.5">
                                {moveNotesToTrash ? (
                                    <AlertTriangle size={18} className="text-amber-500 shrink-0 mt-0.5" />
                                ) : (
                                    <ShieldCheck size={18} className="text-emerald-500 shrink-0 mt-0.5" />
                                )}
                                <div className="space-y-1 text-xs leading-relaxed">
                                    <p className={`font-black ${moveNotesToTrash ? 'text-amber-700 dark:text-amber-300' : 'text-emerald-700 dark:text-emerald-300'}`}>
                                        {moveNotesToTrash
                                            ? 'Linked journal notes will move to 30-Day Trash'
                                            : 'Your written journal notes will be kept safe'}
                                    </p>
                                    <p className="text-light-text-secondary dark:text-dark-text-secondary">
                                        {moveNotesToTrash
                                            ? 'You can still restore them anytime within 30 days from the Trash bin in your File Explorer.'
                                            : `Only the "${plan.name}" schedule and progress tracker will be removed. All written reflections stay in ${stats.folderName || 'your workspace'}.`}
                                    </p>
                                </div>
                            </div>
                        </div>

                        {/* Opt-in Trash Checkbox */}
                        <label
                            className={`flex items-start gap-3 p-3.5 rounded-2xl border cursor-pointer transition-colors select-none min-h-[48px] ${
                                moveNotesToTrash
                                    ? 'bg-red-500/5 border-red-500/30'
                                    : 'bg-light-background/70 dark:bg-dark-background/50 border-light-border dark:border-dark-border hover:border-primary/40'
                            }`}
                        >
                            <input
                                type="checkbox"
                                data-testid="delete-plan-trash-notes-checkbox"
                                checked={moveNotesToTrash}
                                onChange={(e) => setMoveNotesToTrash(e.target.checked)}
                                className="mt-0.5 w-4 h-4 rounded border-light-border text-red-500 focus:ring-red-500 cursor-pointer shrink-0"
                            />
                            <div className="space-y-0.5">
                                <span className="text-xs font-bold text-light-text-primary dark:text-dark-text-primary block">
                                    Also move linked journal notes to Trash
                                </span>
                                <span className="text-[11px] text-light-text-secondary dark:text-dark-text-secondary block">
                                    {stats.noteCount > 0
                                        ? `Moves ${stats.noteCount} journal ${stats.noteCount === 1 ? 'note' : 'notes'} to Trash (recoverable for 30 days).`
                                        : 'No written journal notes found for this plan yet.'}
                                </span>
                            </div>
                        </label>
                    </div>

                    {/* Footer */}
                    <div className="p-4 border-t border-light-border dark:border-dark-border bg-light-background/40 dark:bg-dark-background/30 flex items-center justify-end gap-2.5">
                        <button
                            type="button"
                            onClick={onClose}
                            disabled={isDeleting}
                            className="px-4 py-2.5 min-h-[42px] rounded-xl border border-light-border dark:border-dark-border text-xs font-bold text-light-text-secondary dark:text-dark-text-secondary hover:bg-light-background dark:hover:bg-dark-background transition-colors"
                        >
                            Cancel
                        </button>
                        <button
                            type="button"
                            data-testid="confirm-delete-lectio-plan-btn"
                            disabled={isDeleting}
                            onClick={handleConfirmDelete}
                            className="px-4 py-2.5 min-h-[42px] rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-black uppercase tracking-wider shadow-lg shadow-red-600/20 flex items-center gap-1.5 active:scale-95 transition-all disabled:opacity-50"
                        >
                            {moveNotesToTrash ? <Trash2 size={14} /> : <BookOpen size={14} />}
                            <span>
                                {isDeleting
                                    ? 'Deleting...'
                                    : moveNotesToTrash
                                        ? 'Delete Plan & Trash Notes'
                                        : 'Delete Plan (Keep Notes)'}
                            </span>
                        </button>
                    </div>
                </motion.div>
            </div>
        </AnimatePresence>
    );
};
