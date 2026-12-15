import React, { useMemo, useState, useEffect } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { MarketingLayout } from './MarketingLayout';
import { ShowcaseVideoCard } from './ShowcaseVideoCard';
import { ArrowRight, Maximize2, X, BookOpen } from 'lucide-react';
// @ts-ignore
import guideContent from '../../../USER_GUIDE.md?raw';

function slugifyHeading(text: string): string {
    return text
        .replace(/[^\p{L}\p{N}\s-]/gu, '')
        .trim()
        .toLowerCase()
        .replace(/\s+/g, '-');
}

function extractText(node: React.ReactNode): string {
    if (typeof node === 'string' || typeof node === 'number') return String(node);
    if (Array.isArray(node)) return node.map(extractText).join('');
    if (React.isValidElement(node)) {
        const props = node.props as { children?: React.ReactNode };
        return extractText(props.children);
    }
    return '';
}

export const UserGuide: React.FC = () => {
    const [zoomImage, setZoomImage] = useState<{ src: string; alt: string } | null>(null);

    const tocItems = useMemo(() => {
        const lines = guideContent.split(/\r?\n/);
        const items: { id: string; label: string }[] = [];
        for (const line of lines) {
            const match = line.match(/^##\s+(.+)$/);
            if (match) {
                const raw = match[1].trim();
                const cleanLabel = raw.replace(/^[^\p{L}\p{N}]+/u, '').trim();
                items.push({ id: slugifyHeading(raw), label: cleanLabel });
            }
        }
        return items;
    }, []);

    useEffect(() => {
        if (!zoomImage) return;
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') setZoomImage(null);
        };
        document.body.style.overflow = 'hidden';
        window.addEventListener('keydown', onKey);
        return () => {
            document.body.style.overflow = '';
            window.removeEventListener('keydown', onKey);
        };
    }, [zoomImage]);

    const jumpTo = (id: string) => {
        const el = document.getElementById(id);
        if (el) {
            const top = el.getBoundingClientRect().top + window.scrollY - 104;
            window.scrollTo({ top, behavior: 'smooth' });
        }
    };

    return (
        <MarketingLayout>
            <div className="max-w-5xl mx-auto px-4 sm:px-6 py-14 sm:py-20 overflow-x-clip space-y-12">
                {/* Embedded 104-Second Complete Product Video Tour */}
                <section aria-label="Guided Product Video Tour" className="space-y-4">
                    <div className="text-center space-y-2">
                        <span className="inline-flex items-center gap-2 px-3 py-1 bg-primary/10 border border-primary/20 rounded-full text-[11px] font-black uppercase tracking-widest text-primary">
                            104-Second Video Walkthrough
                        </span>
                        <h2 className="text-2xl sm:text-3xl font-black tracking-tight text-white">
                            See Parchments in Action Before Reading
                        </h2>
                    </div>
                    <ShowcaseVideoCard />
                    <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                        <a
                            href="/features"
                            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0e0e12] hover:bg-primary hover:text-[#121212] text-white/80 border border-white/10 hover:border-primary text-xs font-bold transition-colors"
                        >
                            <span>Explore Interactive Features &amp; Theme Switcher</span>
                            <ArrowRight size={14} aria-hidden="true" />
                        </a>
                    </div>
                </section>

                {/* Quick Jump Table of Contents */}
                <nav
                    aria-label="User Guide Table of Contents"
                    className="bg-[#0a0a0d] border border-white/10 rounded-xl p-5 sm:p-6 space-y-3.5"
                >
                    <div className="flex items-center gap-2 text-xs font-mono font-bold uppercase tracking-widest text-primary">
                        <BookOpen size={14} aria-hidden="true" />
                        <span>Jump to Section</span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                        {tocItems.map((item, idx) => (
                            <button
                                key={item.id}
                                type="button"
                                onClick={() => jumpTo(item.id)}
                                className="text-left px-3 py-2 rounded-lg bg-[#111116] hover:bg-white/10 border border-white/5 hover:border-primary/40 text-xs text-white/75 hover:text-white transition-colors flex items-baseline gap-2 cursor-pointer touch-manipulation"
                            >
                                <span className="font-mono text-[10px] text-primary shrink-0">
                                    {String(idx + 1).padStart(2, '0')}
                                </span>
                                <span className="truncate">{item.label}</span>
                            </button>
                        ))}
                    </div>
                </nav>

                {/* Rendered Guide Content with Clean Editorial Screenshots */}
                <article className="prose prose-invert prose-primary max-w-none break-words prose-h1:text-3xl sm:prose-h1:text-5xl prose-h1:mb-8 prose-headings:tracking-tight prose-headings:font-black prose-h2:border-b prose-h2:border-white/10 prose-h2:pb-4 prose-h2:mt-16 prose-h2:scroll-mt-28 prose-p:text-white/70 prose-p:leading-relaxed prose-li:text-white/70 prose-a:break-all prose-code:break-words prose-code:text-primary prose-code:bg-white/5 prose-code:px-1.5 prose-code:py-0.5 prose-code:rounded prose-pre:overflow-x-auto prose-pre:max-w-full prose-table:block prose-table:overflow-x-auto prose-table:border prose-table:border-white/10 prose-table:rounded-xl prose-th:bg-white/5 prose-th:px-4 prose-th:py-3 prose-td:px-4 prose-td:py-3 prose-td:border-t prose-td:border-white/5 prose-strong:text-white prose-strong:font-bold prose-blockquote:border-l-4 prose-blockquote:border-primary prose-blockquote:bg-primary/5 prose-blockquote:py-2 prose-blockquote:px-6 prose-blockquote:rounded-r-xl">
                    <ReactMarkdown
                        remarkPlugins={[remarkGfm]}
                        components={{
                            h2: ({ children, ...props }) => {
                                const id = slugifyHeading(extractText(children));
                                return (
                                    <h2 id={id} {...props}>
                                        {children}
                                    </h2>
                                );
                            },
                            img: ({ src, alt }) => {
                                if (!src) return null;
                                const isPortrait = src.includes('feat_mobile_workspace');
                                const isCompactMini = src.includes('feat_mini_companion_peek');
                                return (
                                    <span className="block my-7 not-prose">
                                        <button
                                            type="button"
                                            onClick={() => setZoomImage({ src, alt: alt || 'Parchments screenshot' })}
                                            className={`group relative block w-full text-left bg-[#0c0c0f] border border-white/10 hover:border-primary/50 rounded-lg overflow-hidden transition-colors cursor-zoom-in focus:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                                                isPortrait ? 'max-w-[340px]' : isCompactMini ? 'max-w-[440px]' : ''
                                            }`}
                                            aria-label={`Inspect full resolution: ${alt || 'Guide screenshot'}`}
                                        >
                                            <img
                                                src={src}
                                                alt={alt || ''}
                                                width={isPortrait ? 780 : isCompactMini ? 880 : 1600}
                                                height={isPortrait ? 1688 : isCompactMini ? 1480 : 1000}
                                                loading="lazy"
                                                decoding="async"
                                                className={`w-full h-auto block ${
                                                    isPortrait
                                                        ? 'aspect-[390/844] object-cover'
                                                        : isCompactMini
                                                            ? 'aspect-[440/740] object-cover'
                                                            : 'aspect-[16/10] object-cover'
                                                }`}
                                            />
                                            <span className="absolute bottom-2.5 right-2.5 inline-flex items-center gap-1.5 px-2.5 py-1 bg-[#050505]/90 border border-white/15 text-[11px] font-mono text-white/85 rounded opacity-90 group-hover:opacity-100 group-hover:border-primary/60 group-hover:text-primary transition-colors">
                                                <Maximize2 size={12} aria-hidden="true" />
                                                <span>Zoom</span>
                                            </span>
                                        </button>
                                        {alt && (
                                            <span className="block mt-2.5 text-xs text-white/45 font-mono">
                                                {alt}
                                            </span>
                                        )}
                                    </span>
                                );
                            },
                        }}
                    >
                        {guideContent}
                    </ReactMarkdown>
                </article>
            </div>

            {/* Clean Full-Resolution Lightbox Modal */}
            {zoomImage && (
                <div
                    role="dialog"
                    aria-modal="true"
                    aria-label={zoomImage.alt}
                    onClick={() => setZoomImage(null)}
                    className="fixed inset-0 z-[100] bg-black/95 flex flex-col justify-between p-4 sm:p-6"
                >
                    <div
                        onClick={(e) => e.stopPropagation()}
                        className="flex items-center justify-between gap-4 max-w-6xl w-full mx-auto pb-3 border-b border-white/10"
                    >
                        <div className="text-sm font-bold text-white truncate">{zoomImage.alt}</div>
                        <button
                            type="button"
                            onClick={() => setZoomImage(null)}
                            className="p-2 bg-[#141418] hover:bg-primary hover:text-black border border-white/15 text-white rounded cursor-pointer transition-colors"
                            aria-label="Close screenshot preview"
                        >
                            <X size={18} />
                        </button>
                    </div>
                    <div
                        onClick={(e) => e.stopPropagation()}
                        className="flex-1 flex items-center justify-center overflow-hidden py-4"
                    >
                        <img
                            src={zoomImage.src}
                            alt={zoomImage.alt}
                            className="max-w-full max-h-[82vh] w-auto h-auto object-contain border border-white/15 rounded"
                        />
                    </div>
                </div>
            )}
        </MarketingLayout>
    );
};
