import type { BibleVersion } from '@/types/database';
import {
    FEATURED_YOUVERSION_ENGLISH,
    isYouVersionId,
    type OnlineBibleMeta,
} from './youversionService';

export interface BibleCopyrightInfo {
    versionId: string;
    abbreviation: string;
    name: string;
    copyrightText: string;
    shortAttribution: string;
    publisherName?: string;
    publisherUrl?: string;
    isOnlineOnly: boolean;
    providerCredit?: string;
}

const BUILTIN_OFFLINE_COPYRIGHTS: Record<string, { name: string; abbreviation: string; copyright: string; short: string }> = {
    kjv: {
        name: 'King James Version (1769)',
        abbreviation: 'KJV',
        copyright: 'King James Version (KJV 1769) — Public Domain. Offline encrypted text stored locally in Parchments.',
        short: 'KJV • Public Domain',
    },
    bsb: {
        name: 'Berean Standard Bible (BSB)',
        abbreviation: 'BSB',
        copyright: 'The Holy Bible, Berean Standard Bible (BSB) is produced in cooperation with Bible Hub, Discovery Bible, OpenBible.com, and the Berean Bible Translation Committee. This text of God\'s Word has been dedicated to the public domain (CC0 1.0).',
        short: 'BSB • Public Domain (CC0)',
    },
    web: {
        name: 'World English Bible (WEB)',
        abbreviation: 'WEB',
        copyright: 'World English Bible (WEB) — Public Domain. No copyright restrictions.',
        short: 'WEB • Public Domain',
    },
    asv: {
        name: 'American Standard Version (1901)',
        abbreviation: 'ASV',
        copyright: 'American Standard Version (ASV 1901) — Public Domain.',
        short: 'ASV • Public Domain',
    },
    tr: {
        name: 'Textus Receptus (Scrivener 1894)',
        abbreviation: 'TR',
        copyright: 'Textus Receptus (Scrivener 1894 Greek New Testament) — Public Domain.',
        short: 'TR • Public Domain',
    },
    wlc: {
        name: 'Westminster Leningrad Codex (WLC)',
        abbreviation: 'WLC',
        copyright: 'Westminster Leningrad Codex (WLC Hebrew Old Testament) — Public Domain.',
        short: 'WLC • Public Domain',
    },
    lxx: {
        name: 'Septuagint (LXX)',
        abbreviation: 'LXX',
        copyright: 'Greek Septuagint (LXX) — Public Domain.',
        short: 'LXX • Public Domain',
    },
    ylt: {
        name: "Young's Literal Translation (1898)",
        abbreviation: 'YLT',
        copyright: "Young's Literal Translation (YLT 1898) — Public Domain.",
        short: 'YLT • Public Domain',
    },
    bbe: {
        name: 'Bible in Basic English (1965)',
        abbreviation: 'BBE',
        copyright: 'Bible in Basic English (BBE) — Public Domain.',
        short: 'BBE • Public Domain',
    },
};

/**
 * Resolves a complete, license-compliant copyright & attribution record for ANY Bible
 * in Parchments (both Offline Encrypted Library and Online Licensed YouVersion translations).
 */
export function resolveBibleCopyright(
    versionId: string,
    opts: {
        offlineVersions?: BibleVersion[];
        onlineVersions?: OnlineBibleMeta[];
        runtimeCopyright?: string;
        runtimePublisherName?: string;
        runtimePublisherUrl?: string;
    } = {}
): BibleCopyrightInfo {
    const normId = (versionId || 'kjv').toLowerCase();

    // 1. Online Licensed YouVersion translation
    if (isYouVersionId(normId)) {
        const online =
            opts.onlineVersions?.find((v) => v.id.toLowerCase() === normId) ||
            FEATURED_YOUVERSION_ENGLISH.find((v) => v.id.toLowerCase() === normId);

        const abbr = online?.abbreviation || normId.toUpperCase();
        const name = online?.name || abbr;
        const publisherName = opts.runtimePublisherName || online?.publisherName || 'Publisher';
        const publisherUrl = opts.runtimePublisherUrl || online?.publisherUrl;
        const rawCopyright = (opts.runtimeCopyright || online?.copyright || '').trim();
        const copyrightText = rawCopyright || `${name}. Used by permission. All rights reserved.`;

        return {
            versionId: normId,
            abbreviation: abbr,
            name,
            copyrightText,
            shortAttribution: `${abbr} • © ${publisherName} • via YouVersion`,
            publisherName,
            publisherUrl,
            isOnlineOnly: true,
            providerCredit: 'Provided via YouVersion',
        };
    }

    // 2. Offline Library translation (check DB record + enrich built-in public-domain notices)
    const dbRec = opts.offlineVersions?.find((v) => v.id.toLowerCase() === normId);
    const builtin = BUILTIN_OFFLINE_COPYRIGHTS[normId];

    const abbr = dbRec?.abbreviation || builtin?.abbreviation || normId.toUpperCase();
    const name = dbRec?.name || builtin?.name || abbr;
    const dbCopyright = (dbRec?.copyright || '').trim();

    // Prefer rich built-in notice if DB only stored generic "Public Domain" or empty
    const isGenericDbNotice = !dbCopyright || /^public domain\.?$/i.test(dbCopyright);
    const copyrightText = !isGenericDbNotice
        ? dbCopyright
        : (builtin?.copyright || `${name} (${abbr}) — Public Domain / Offline Library.`);

    const shortAttribution = builtin?.short
        || (/public domain/i.test(copyrightText)
            ? `${abbr} • Public Domain`
            : `${abbr} • ${copyrightText.slice(0, 64)}${copyrightText.length > 64 ? '…' : ''}`);

    return {
        versionId: normId,
        abbreviation: abbr,
        name,
        copyrightText,
        shortAttribution,
        isOnlineOnly: false,
    };
}
