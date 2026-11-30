import React from 'react';
import { Cloud, ShieldCheck, ExternalLink } from 'lucide-react';
import type { BibleVersion } from '@/types/database';
import type { OnlineBibleMeta } from '@/lib/bible/youversionService';
import { resolveBibleCopyright } from '@/lib/bible/bibleCopyrights';

interface BibleCopyrightFooterProps {
    versionIds: string[];
    offlineVersions: BibleVersion[];
    onlineVersions: OnlineBibleMeta[];
    runtimeMetaByVersion?: Record<string, { copyright?: string; publisherName?: string; publisherUrl?: string }>;
    compact?: boolean;
}

export const BibleCopyrightFooter: React.FC<BibleCopyrightFooterProps> = ({
    versionIds,
    offlineVersions,
    onlineVersions,
    runtimeMetaByVersion,
    compact = false,
}) => {
    const uniqueIds = Array.from(new Set(versionIds.map((v) => v.toLowerCase()))).filter(Boolean);
    if (uniqueIds.length === 0) return null;

    return (
        <footer
            data-testid="bible-copyright-footer"
            className={`${compact ? 'mt-8 pt-4' : 'mt-12 pt-5'} border-t border-light-border/60 dark:border-dark-border/60 space-y-2.5 text-left`}
        >
            {uniqueIds.map((vid) => {
                const rt = runtimeMetaByVersion?.[vid];
                const info = resolveBibleCopyright(vid, {
                    offlineVersions,
                    onlineVersions,
                    runtimeCopyright: rt?.copyright,
                    runtimePublisherName: rt?.publisherName,
                    runtimePublisherUrl: rt?.publisherUrl,
                });

                return (
                    <div
                        key={vid}
                        data-testid={`copyright-notice-${vid}`}
                        className="text-[11px] leading-relaxed text-light-text-disabled dark:text-dark-text-secondary/75 space-y-1"
                    >
                        <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-black uppercase tracking-wider text-[10px] text-light-text-secondary dark:text-dark-text-secondary">
                                {info.abbreviation}
                            </span>
                            <span className="opacity-50">•</span>
                            <span className="font-semibold text-light-text-secondary dark:text-dark-text-secondary">
                                {info.name}
                            </span>
                            {info.isOnlineOnly ? (
                                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-sky-500/10 text-sky-600 dark:text-sky-400 text-[9px] font-black uppercase tracking-wider">
                                    <Cloud size={9} />
                                    Online Licensed
                                </span>
                            ) : (
                                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 text-[9px] font-black uppercase tracking-wider">
                                    <ShieldCheck size={9} />
                                    Offline Library
                                </span>
                            )}
                        </div>
                        <p className="text-[10.5px] leading-relaxed opacity-85">
                            {info.copyrightText}
                        </p>
                        {info.isOnlineOnly && (
                            <div className="flex flex-wrap items-center gap-2 text-[10px] opacity-80">
                                <span>{info.providerCredit || 'Provided via YouVersion'}</span>
                                {info.publisherUrl && (
                                    <>
                                        <span>•</span>
                                        <a
                                            href={info.publisherUrl}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="inline-flex items-center gap-0.5 text-primary hover:underline font-semibold"
                                        >
                                            <span>{info.publisherName || 'Publisher'}</span>
                                            <ExternalLink size={9} />
                                        </a>
                                    </>
                                )}
                            </div>
                        )}
                    </div>
                );
            })}
        </footer>
    );
};
