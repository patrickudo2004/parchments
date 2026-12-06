/**
 * DesktopRecommendedBanner — Honest, Friendly Responsive Guidance Dialog for Panoramic Views on Mobile (<768px).
 * Shown on wide panoramic visualizations (Linear 66-Book Arc, Wide Branching Family Trees, Wide Dual-Track Kings Table)
 * offering:
 *  1) Instant switch to the mobile-native companion view
 *  2) Direct link to download Parchments Desktop
 *  3) Optional "Preview Anyway" escape hatch
 */
import React from 'react';
import { Monitor, Download, ArrowRight } from 'lucide-react';

interface DesktopRecommendedBannerProps {
    testId?: string;
    title: string;
    description: string;
    mobileCompanionLabel?: string;
    onSwitchToMobileCompanion?: () => void;
    onPreviewAnyway: () => void;
}

export const DesktopRecommendedBanner: React.FC<DesktopRecommendedBannerProps> = ({
    testId = 'desktop-recommended-banner',
    title,
    description,
    mobileCompanionLabel,
    onSwitchToMobileCompanion,
    onPreviewAnyway,
}) => {
    return (
        <div
            data-testid={testId}
            className="w-full h-full min-h-[340px] flex items-center justify-center p-5 bg-light-background/95 dark:bg-dark-background/95 backdrop-blur-md"
        >
            <div className="max-w-sm w-full rounded-2xl border border-light-border dark:border-dark-border bg-light-surface dark:bg-dark-surface p-5 text-center space-y-3.5 shadow-2xl">
                <div className="w-11 h-11 rounded-2xl bg-primary/15 text-primary mx-auto flex items-center justify-center">
                    <Monitor size={22} />
                </div>
                <div className="space-y-1">
                    <h3 className="font-black text-sm tracking-tight">{title}</h3>
                    <p className="text-xs opacity-75 leading-relaxed">{description}</p>
                </div>

                <div className="space-y-2 pt-1">
                    {onSwitchToMobileCompanion && mobileCompanionLabel && (
                        <button
                            type="button"
                            onClick={onSwitchToMobileCompanion}
                            className="w-full py-2 px-3 rounded-xl bg-primary text-[#121212] text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer active:scale-[0.99]"
                        >
                            <span>{mobileCompanionLabel}</span>
                            <ArrowRight size={13} />
                        </button>
                    )}

                    <a
                        href="/releases"
                        target="_blank"
                        rel="noreferrer"
                        className="w-full py-2 px-3 rounded-xl border border-primary/40 bg-primary/10 text-primary hover:bg-primary/20 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
                    >
                        <Download size={13} />
                        <span>Download Parchments Desktop</span>
                    </a>
                </div>

                <button
                    type="button"
                    data-testid={`${testId}-preview-btn`}
                    onClick={onPreviewAnyway}
                    className="text-[11px] font-bold opacity-60 hover:opacity-100 underline cursor-pointer"
                >
                    Preview Anyway on Mobile
                </button>
            </div>
        </div>
    );
};
