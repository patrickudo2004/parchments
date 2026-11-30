const http = require('http');
const fs = require('fs');
const path = require('path');
const puppeteer = require('puppeteer-core');
const { zipSync, strToU8 } = require('fflate');

const projectRoot = path.resolve(__dirname, '..');
const distDir = path.join(projectRoot, 'dist');
const resultsDir = path.join(projectRoot, 'test-results', 'v0223-e2e');
const screenshotsDir = path.join(resultsDir, 'screenshots');

fs.mkdirSync(screenshotsDir, { recursive: true });

const MIME_TYPES = {
    '.html': 'text/html',
    '.js': 'application/javascript',
    '.css': 'text/css',
    '.json': 'application/json',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.svg': 'image/svg+xml',
    '.wasm': 'application/wasm',
    '.ico': 'image/x-icon',
    '.mp4': 'video/mp4',
    '.woff': 'font/woff',
    '.woff2': 'font/woff2',
    '.onnx': 'application/octet-stream',
};

// Mock state controlled by test scenarios (no real API key needed locally!)
let mockYouVersionOutage = false;

const MOCK_BIBLES_META = {
    111: {
        id: 111,
        abbreviation: 'NIV11',
        localized_abbreviation: 'NIV',
        title: 'New International Version',
        localized_title: 'New International Version (2011)',
        language_tag: 'en',
        copyright: 'The Holy Bible, New International Version® NIV®. Copyright © 1973, 1978, 1984, 2011 by Biblica, Inc.® Used by permission of Biblica, Inc.® All rights reserved worldwide.',
        publisher_name: 'Biblica, Inc.',
        publisher_url: 'https://www.biblica.com',
    },
    2692: {
        id: 2692,
        abbreviation: 'NASB2020',
        localized_abbreviation: 'NASB',
        title: 'New American Standard Bible 2020',
        localized_title: 'New American Standard Bible (2020)',
        language_tag: 'en',
        copyright: 'New American Standard Bible® (NASB), Copyright © 1960, 1971, 1977, 1995, 2020 by The Lockman Foundation. Used by permission. All rights reserved.',
        publisher_name: 'The Lockman Foundation',
        publisher_url: 'https://www.lockman.org',
    },
    1588: {
        id: 1588,
        abbreviation: 'AMP',
        localized_abbreviation: 'AMP',
        title: 'Amplified Bible',
        localized_title: 'Amplified Bible',
        language_tag: 'en',
        copyright: 'Amplified® Bible (AMP), Copyright © 2015 by The Lockman Foundation. Used by permission. All rights reserved.',
        publisher_name: 'The Lockman Foundation',
        publisher_url: 'https://www.lockman.org',
    },
    149: {
        id: 149,
        abbreviation: 'RVR60',
        localized_abbreviation: 'RVR60',
        title: 'Reina-Valera 1960',
        localized_title: 'Reina-Valera 1960',
        language_tag: 'es',
        copyright: 'Reina-Valera 1960® © Sociedades Bíblicas en América Latina, 1960. Renovado © Sociedades Bíblicas Unidas, 1988.',
        publisher_name: 'Sociedades Bíblicas Unidas',
        publisher_url: 'https://www.unitedbiblesocieties.org',
    },
    128: {
        id: 128,
        abbreviation: 'NVI',
        localized_abbreviation: 'NVI',
        title: 'Nueva Versión Internacional',
        localized_title: 'Nueva Versión Internacional',
        language_tag: 'es',
        copyright: 'La Santa Biblia, Nueva Versión Internacional® NVI® © 1999, 2015, 2022 por Biblica, Inc.®',
        publisher_name: 'Biblica, Inc.',
        publisher_url: 'https://www.biblica.com',
    },
};

function buildMockPassageHtml(bibleId, passage) {
    // Authentic YouVersion Platform HTML format with section headings (.yv-h), verse markers (.yv-v), labels (.yv-vlbl), and footnotes (.yv-n)
    if (passage === 'JHN.3') {
        if (bibleId === '2692') {
            return `<div><div class="p"><span class="yv-h">The New Birth</span><span class="yv-v" v="16"></span><span class="yv-vlbl">16</span>For God so loved the world, that He gave His only Son, so that everyone who believes in Him will not perish, but have eternal life. <span class="yv-v" v="17"></span><span class="yv-vlbl">17</span>For God did not send the Son into the world to judge the world, but so that the world might be saved through Him.</div></div>`;
        }
        return `<div>
            <div class="s1"><span class="yv-h">Jesus Teaches Nicodemus</span></div>
            <div class="p">
                <span class="yv-v" v="1"></span><span class="yv-vlbl">1</span>Now there was a Pharisee, a man named Nicodemus who was a member of the Jewish ruling council.
                <span class="yv-v" v="2"></span><span class="yv-vlbl">2</span>He came to Jesus at night and said, “Rabbi, we know that you are a teacher who has come from God.”
                <span class="yv-v" v="3"></span><span class="yv-vlbl">3</span>Jesus replied, “Very truly I tell you, no one can see the kingdom of God unless they are born again.<span class="yv-n">Or from above</span>”
                <span class="yv-v" v="16"></span><span class="yv-vlbl">16</span>For God so loved the world that he gave his one and only Son, that whoever believes in him shall not perish but have eternal life.
                <span class="yv-v" v="17"></span><span class="yv-vlbl">17</span>For God did not send his Son into the world to condemn the world, but to save the world through him.
                <span class="yv-v" v="18"></span><span class="yv-vlbl">18</span>Whoever believes in him is not condemned, but whoever does not believe stands condemned already.
            </div>
        </div>`;
    }
    if (passage === 'PSA.23') {
        return `<div>
            <div class="s1"><span class="yv-h">Psalm 23</span></div>
            <div class="q1"><span class="yv-v" v="1"></span><span class="yv-vlbl">1</span>The LORD is my shepherd, I lack nothing.</div>
            <div class="q1"><span class="yv-v" v="2"></span><span class="yv-vlbl">2</span>He makes me lie down in green pastures, he leads me beside quiet waters,</div>
            <div class="q1"><span class="yv-v" v="3"></span><span class="yv-vlbl">3</span>he refreshes my soul.</div>
        </div>`;
    }
    if (passage === 'GEN.1') {
        return `<div>
            <div class="s1"><span class="yv-h">The Beginning</span></div>
            <div class="p">
                <span class="yv-v" v="1"></span><span class="yv-vlbl">1</span>In the beginning God created the heavens and the earth.
                <span class="yv-v" v="2"></span><span class="yv-vlbl">2</span>Now the earth was formless and empty, darkness was over the surface of the deep, and the Spirit of God was hovering over the waters.
                <span class="yv-v" v="3"></span><span class="yv-vlbl">3</span>And God said, “Let there be light,” and there was light.
            </div>
        </div>`;
    }
    return `<div><div class="p"><span class="yv-v" v="1"></span><span class="yv-vlbl">1</span>Mock YouVersion NIV verse 1 for ${passage}. <span class="yv-v" v="2"></span><span class="yv-vlbl">2</span>Mock YouVersion NIV verse 2 for ${passage}.</div></div>`;
}

function startServer(port = 4188) {
    return new Promise((resolve, reject) => {
        const server = http.createServer((req, res) => {
            const parsedUrl = new URL(req.url || '/', `http://localhost:${port}`);
            const pathname = decodeURI(parsedUrl.pathname);

            // Mock Vercel Serverless YouVersion Proxy Endpoints
            if (pathname === '/api/youversion/bibles') {
                if (mockYouVersionOutage) {
                    res.writeHead(503, { 'Content-Type': 'application/json' });
                    res.end(JSON.stringify({ error: 'Simulated YouVersion outage' }));
                    return;
                }
                const lang = (parsedUrl.searchParams.get('lang') || 'en').toLowerCase();
                const bibleId = parsedUrl.searchParams.get('bibleId');
                if (bibleId) {
                    const meta = MOCK_BIBLES_META[Number(bibleId)];
                    res.writeHead(meta ? 200 : 404, { 'Content-Type': 'application/json' });
                    res.end(JSON.stringify(meta || { error: 'Not found' }));
                    return;
                }
                const list = Object.values(MOCK_BIBLES_META).filter((b) => lang === 'all' || b.language_tag === lang);
                res.writeHead(200, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({ data: list, total_size: list.length, next_page_token: null }));
                return;
            }

            if (pathname === '/api/youversion/passages') {
                if (mockYouVersionOutage) {
                    res.writeHead(503, { 'Content-Type': 'application/json', 'Cache-Control': 'private, no-store' });
                    res.end(JSON.stringify({ error: 'Simulated network outage for online Bible proxy' }));
                    return;
                }
                const bibleId = parsedUrl.searchParams.get('bibleId') || '111';
                const passage = (parsedUrl.searchParams.get('passage') || 'JHN.3').toUpperCase();
                const meta = MOCK_BIBLES_META[Number(bibleId)] || MOCK_BIBLES_META[111];
                res.writeHead(200, {
                    'Content-Type': 'application/json',
                    'Cache-Control': 'private, no-store, max-age=0',
                });
                res.end(JSON.stringify({
                    id: passage,
                    reference: passage,
                    content: buildMockPassageHtml(bibleId, passage),
                    bibleId: Number(bibleId),
                    abbreviation: meta.localized_abbreviation || meta.abbreviation,
                    title: meta.localized_title || meta.title,
                    copyright: meta.copyright,
                    publisherName: meta.publisher_name,
                    publisherUrl: meta.publisher_url,
                }));
                return;
            }

            // Static SPA serving
            let reqPath = pathname === '/' ? '/index.html' : pathname;
            let filePath = path.join(distDir, reqPath);
            if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
                filePath = path.join(distDir, 'index.html');
            }
            const ext = path.extname(filePath).toLowerCase();
            const contentType = MIME_TYPES[ext] || 'application/octet-stream';
            try {
                const stat = fs.statSync(filePath);
                res.writeHead(200, { 'Content-Type': contentType, 'Content-Length': stat.size });
                fs.createReadStream(filePath).pipe(res);
            } catch {
                res.writeHead(500);
                res.end('Error loading file');
            }
        });
        server.listen(port, () => resolve(server));
        server.on('error', reject);
    });
}

const report = {
    timestamp: new Date().toISOString(),
    results: [],
    consoleErrors: [],
    pageErrors: [],
};

function record(suite, name, passed, details = '') {
    report.results.push({ suite, name, passed, details });
    console.log(`  ${passed ? '[PASS]' : '[FAIL]'} ${suite} :: ${name}${details ? ' -> ' + details : ''}`);
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function resolveBrowserExecutable() {
    const candidates = [
        'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
        'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
        'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
        'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    ];
    for (const p of candidates) {
        if (fs.existsSync(p)) return p;
    }
    throw new Error('Could not find Edge or Chrome executable for Puppeteer.');
}

async function waitForAppReady(page) {
    await page.waitForFunction(() => {
        return Boolean(window.useBibleStore && window.useUIStore && window.useNoteStore && window.useReadingPlanStore);
    }, { timeout: 25000 });
    await sleep(1000);
    await page.evaluate(async () => {
        const ns = window.useNoteStore.getState();
        if (!ns.hasStudyspace) {
            await ns.selectStorageFoundation('browser');
        }
    });
    await sleep(1500);
    await page.evaluate(async () => {
        const ns = window.useNoteStore.getState();
        const note = await ns.createNote(null, 'YouVersion Study Note');
        ns.setCurrentNote(note);
        window.useUIStore.getState().setTheme('light');
        window.useBibleStore.getState().setBibleFocus({ book: 'John', chapter: 3, verse: 16 });
        window.useUIStore.getState().openRightSidebar('bible');
    });
    await page.waitForSelector('[data-testid="bible-verse-row-16"]', { timeout: 25000 });
    await sleep(400);
}

async function runTests() {
    if (!fs.existsSync(path.join(distDir, 'index.html'))) {
        throw new Error('dist/index.html missing — run npm run build first.');
    }

    const port = 4188;
    const server = await startServer(port);
    const executablePath = resolveBrowserExecutable();
    console.log(`[v0.2.23 E2E] Server (with mock YouVersion proxy) started on http://localhost:${port}`);

    const browser = await puppeteer.launch({
        executablePath,
        headless: 'new',
        args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-gpu', '--window-size=1440,900'],
    });

    try {
        const page = await browser.newPage();
        await page.setViewport({ width: 1440, height: 900 });

        let allowSimulated503Errors = false;
        page.on('console', (m) => {
            if (m.type() === 'error') {
                const txt = m.text();
                if (allowSimulated503Errors && (txt.includes('503') || txt.includes('Service Unavailable'))) return;
                report.consoleErrors.push(txt);
            }
        });
        page.on('pageerror', (e) => report.pageErrors.push(e.message));

        // Stub clipboard
        await page.evaluateOnNewDocument(() => {
            window.__copiedTexts = [];
            try {
                Object.defineProperty(navigator, 'clipboard', {
                    value: {
                        writeText: async (txt) => { window.__copiedTexts.push(txt); },
                        readText: async () => window.__copiedTexts[window.__copiedTexts.length - 1] || '',
                    },
                    configurable: true,
                });
            } catch {}
        });

        await page.goto(`http://localhost:${port}/app`, { waitUntil: 'domcontentloaded', timeout: 30000 });
        await waitForAppReady(page);

        // ============================================================
        // SCENARIO 1: Offline KJV Universal Copyright + Pre-Enabled Online Options
        // ============================================================
        console.log('\n--- Scenario 1: Offline KJV Universal Copyright & Pre-Enabled Online Switcher ---');
        const s1 = await page.evaluate(() => {
            const select = document.querySelector('[data-testid="bible-version-select"]');
            const optgroups = select ? Array.from(select.querySelectorAll('optgroup')).map(g => g.label) : [];
            const options = select ? Array.from(select.querySelectorAll('option')).map(o => ({ value: o.value, text: o.textContent?.trim() })) : [];
            const footer = document.querySelector('[data-testid="bible-copyright-footer"]');
            const kjvNotice = document.querySelector('[data-testid="copyright-notice-kjv"]');
            return {
                optgroups,
                options,
                hasFooter: Boolean(footer),
                kjvNoticeText: kjvNotice ? kjvNotice.innerText : '',
            };
        });
        record('OfflineCopyright', 'Offline KJV displays universal Public Domain copyright footer', s1.hasFooter && /Public Domain/i.test(s1.kjvNoticeText) && /Offline Library/i.test(s1.kjvNoticeText), s1.kjvNoticeText.slice(0, 120));
        record('OnlineDefaults', 'Bible switcher groups Offline Library and pre-enabled Online Licensed (NIV, NASB, AMP)', s1.optgroups.some(l => /Offline/i.test(l)) && s1.optgroups.some(l => /Online Licensed/i.test(l)) && ['yv-111', 'yv-2692', 'yv-1588'].every(id => s1.options.some(o => o.value === id)), JSON.stringify(s1.optgroups));

        // ============================================================
        // SCENARIO 2: Online Licensed NIV Streaming, Copyright Footer & ZERO Disk Persistence
        // ============================================================
        console.log('\n--- Scenario 2: Online Licensed NIV Streaming & Zero-Disk Compliance ---');
        await page.select('[data-testid="bible-version-select"]', 'yv-111');
        await sleep(900);

        const s2 = await page.evaluate(async () => {
            const badge = document.querySelector('[data-testid="bible-online-badge"]');
            const bodyText = document.body.innerText;
            const nivNotice = document.querySelector('[data-testid="copyright-notice-yv-111"]');
            const nivVersesInIdb = await new Promise((resolve) => {
                const req = indexedDB.open('ParchmentsDB');
                req.onerror = () => resolve(-1);
                req.onsuccess = () => {
                    const idb = req.result;
                    if (!idb.objectStoreNames.contains('bibleVerses')) {
                        idb.close();
                        return resolve(0);
                    }
                    const tx = idb.transaction('bibleVerses', 'readonly');
                    const store = tx.objectStore('bibleVerses');
                    let count = 0;
                    const idx = store.indexNames.contains('versionId') ? store.index('versionId') : null;
                    if (idx) {
                        const cReq = idx.count('yv-111');
                        cReq.onsuccess = () => { idb.close(); resolve(cReq.result); };
                        cReq.onerror = () => { idb.close(); resolve(-1); };
                    } else {
                        const cur = store.openCursor();
                        cur.onsuccess = (e) => {
                            const cursor = e.target.result;
                            if (cursor) {
                                if (cursor.value?.versionId === 'yv-111') count++;
                                cursor.continue();
                            } else {
                                idb.close();
                                resolve(count);
                            }
                        };
                    }
                };
            });
            const rawLocalStorage = JSON.stringify(localStorage);
            const hasVerseTextInLocalStorage = rawLocalStorage.includes('gave his one and only Son');
            const hasFootnoteLeaked = bodyText.includes('Or from above');
            const hasHeadingLeaked = bodyText.includes('Jesus Teaches Nicodemus');
            return {
                hasBadge: Boolean(badge),
                badgeText: badge ? (badge.textContent || badge.getAttribute('aria-label') || '').trim() : '',
                hasNivText: bodyText.includes('gave his one and only Son'),
                hasFootnoteLeaked,
                hasHeadingLeaked,
                nivNoticeText: nivNotice ? nivNotice.innerText : '',
                hasPublisherLink: Boolean(nivNotice && nivNotice.querySelector('a[href*="biblica.com"]')),
                nivVersesInIdb,
                hasVerseTextInLocalStorage,
            };
        });
        record('OnlineStreaming', 'Online NIV streams & parses YouVersion HTML cleanly (strips footnotes/headings)', s2.hasNivText && !s2.hasFootnoteLeaked && !s2.hasHeadingLeaked, JSON.stringify({ hasNivText: s2.hasNivText, hasFootnoteLeaked: s2.hasFootnoteLeaked, hasHeadingLeaked: s2.hasHeadingLeaked }));
        record('OnlineStreaming', 'Online badge renders when viewing NIV', s2.hasBadge && /Online/i.test(s2.badgeText), s2.badgeText);
        record('OnlineCopyright', 'NIV chapter footer renders Biblica copyright, publisher link & Provided via YouVersion', /Biblica/i.test(s2.nivNoticeText) && /Provided via YouVersion/i.test(s2.nivNoticeText) && s2.hasPublisherLink, s2.nivNoticeText.slice(0, 160));
        record('LicenseCompliance', 'ZERO licensed YouVersion verses stored in IndexedDB or localStorage (strict RAM-only)', s2.nivVersesInIdb === 0 && !s2.hasVerseTextInLocalStorage, JSON.stringify({ nivVersesInIdb: s2.nivVersesInIdb, hasVerseTextInLocalStorage: s2.hasVerseTextInLocalStorage }));

        // Scroll Bible Reader down slightly so copyright footer is in view for Light screenshot
        await page.evaluate(() => {
            const footer = document.querySelector('[data-testid="bible-copyright-footer"]');
            if (footer) footer.scrollIntoView({ block: 'end' });
        });
        await sleep(300);
        await page.screenshot({ path: path.join(screenshotsDir, '01_desktop_niv_online_copyright_light.png') });

        // Capture Dark Mode NIV screenshot too
        await page.evaluate(() => window.useUIStore.getState().setTheme('dark'));
        await sleep(350);
        await page.screenshot({ path: path.join(screenshotsDir, '02_desktop_niv_online_copyright_dark.png') });
        await page.evaluate(() => window.useUIStore.getState().setTheme('light'));
        await sleep(250);

        // ============================================================
        // SCENARIO 3: Hybrid Online NIV + Offline KJV Parallel Mode
        // ============================================================
        console.log('\n--- Scenario 3: Hybrid Online NIV + Offline KJV Parallel Mode ---');
        await page.evaluate(() => {
            window.useBibleStore.getState().addParallelVersion('kjv');
        });
        await sleep(900);

        const s3 = await page.evaluate(() => {
            const text = document.body.innerText;
            const nivNotice = document.querySelector('[data-testid="copyright-notice-yv-111"]');
            const kjvNotice = document.querySelector('[data-testid="copyright-notice-kjv"]');
            return {
                hasNiv: text.includes('gave his one and only Son'),
                hasKjv: text.includes('only begotten Son'),
                hasBothFooters: Boolean(nivNotice && kjvNotice),
            };
        });
        record('HybridParallel', 'Parallel Mode compares Online NIV side-by-side with Offline KJV + dual copyright footer', s3.hasNiv && s3.hasKjv && s3.hasBothFooters, JSON.stringify(s3));
        await page.screenshot({ path: path.join(screenshotsDir, '03_desktop_hybrid_parallel_niv_kjv.png') });

        // Exit parallel mode back to single Online NIV
        await page.evaluate(() => {
            window.useBibleStore.getState().removeParallelVersion('kjv');
        });
        await sleep(500);

        // ============================================================
        // SCENARIO 4: Multi-Verse Selection, Pinning & Copy in Online NIV (Human Abbreviation)
        // ============================================================
        console.log('\n--- Scenario 4: Multi-Verse Selection & Pinning in Online NIV ---');
        await page.evaluate(() => {
            const v16 = document.querySelector('[data-testid="bible-verse-row-16"]');
            if (v16) {
                v16.scrollIntoView({ block: 'center' });
            }
        });
        await sleep(200);
        await page.click('[data-testid="bible-verse-row-16"]');
        await sleep(250);
        await page.evaluate(() => {
            document.querySelector('[data-testid="bible-verse-row-18"]')?.scrollIntoView({ block: 'center' });
        });
        await sleep(150);
        await page.keyboard.down('Shift');
        await page.click('[data-testid="bible-verse-row-18"]');
        await page.keyboard.up('Shift');
        await sleep(300);

        const s4Ref = await page.evaluate(() => {
            const el = document.querySelector('[data-testid="bible-selection-ref"]');
            return el ? el.innerText.trim() : '';
        });
        await page.click('[data-testid="bible-copy-standard-btn"]');
        await sleep(250);

        // Re-select John 3:16–18 because Copy auto-clears selection bar cleanly
        await page.click('[data-testid="bible-verse-row-16"]');
        await sleep(200);
        await page.keyboard.down('Shift');
        await page.click('[data-testid="bible-verse-row-18"]');
        await page.keyboard.up('Shift');
        await sleep(250);
        await page.click('[data-testid="bible-pin-selection-btn"]');
        await sleep(300);

        const s4Check = await page.evaluate(() => {
            const copied = window.__copiedTexts[window.__copiedTexts.length - 1] || '';
            const pins = window.useResearchStore ? window.useResearchStore.getState().pinnedItems : [];
            const lastPin = pins[pins.length - 1];
            return {
                copied,
                lastPinTitle: lastPin?.title || '',
                lastPinContent: lastPin?.content || '',
            };
        });
        record('OnlineSelection', 'Multi-verse selection, copy & pin in Online NIV uses human (NIV) citation, never (YV-111)', /JOHN 3:16[–-]18/i.test(s4Ref) && !s4Ref.includes('YV-111') && s4Check.copied.includes('John 3:16–18 (NIV)') && (!s4Check.lastPinTitle || s4Check.lastPinTitle.includes('(NIV)')), JSON.stringify({ s4Ref, copiedTail: s4Check.copied.slice(-45), lastPinTitle: s4Check.lastPinTitle }));

        // ============================================================
        // SCENARIO 5: Note Hover Tooltip & Pulpit Mode Online NIV + Offline Outage Fallback
        // ============================================================
        console.log('\n--- Scenario 5: Tooltip & Pulpit Online NIV + Simulated Outage Fallback ---');
        await page.evaluate(async () => {
            window.useUIStore.getState().closeRightSidebar();
            const ns = window.useNoteStore.getState();
            const note = await ns.createNote(null, 'YouVersion Online & Fallback Test');
            const html = '<p>Today we meditate on <span class="scripture-ref" data-book="John" data-chapter="3" data-verse="16">John 3:16</span> and later <span class="scripture-ref" data-book="Romans" data-chapter="8" data-verse="28">Romans 8:28</span>.</p>';
            ns.setCurrentNote({ ...note, content: html });
            await new Promise(r => setTimeout(r, 250));
            const ed = window.useUIStore.getState().activeEditor;
            if (ed && !ed.isDestroyed) {
                ed.commands.setContent(html);
            }
        });
        await sleep(700);

        // Hover John 3:16 with Online NIV active
        const refEl = await page.$('.scripture-ref[data-book="John"][data-chapter="3"][data-verse="16"]');
        if (refEl) {
            await refEl.hover();
            await sleep(700);
        }
        const s5TooltipOnline = await page.evaluate(() => {
            const tip = document.querySelector('[data-scripture-tooltip="true"]');
            const cpLine = document.querySelector('[data-testid="tooltip-copyright-line"]');
            return {
                open: Boolean(tip),
                text: tip ? tip.innerText : '',
                cpLine: cpLine ? cpLine.innerText : '',
            };
        });
        record('TooltipOnline', 'Hovering John 3:16 with Online NIV shows NIV text + compact 1-line Biblica/YouVersion attribution', s5TooltipOnline.open && s5TooltipOnline.text.includes('one and only Son') && /Biblica/i.test(s5TooltipOnline.cpLine) && /YouVersion/i.test(s5TooltipOnline.cpLine), s5TooltipOnline.cpLine);
        await page.screenshot({ path: path.join(screenshotsDir, '04_desktop_tooltip_niv_online.png') });

        // Dismiss tooltip and simulate network outage (503) for uncached Romans 8!
        await page.mouse.move(10, 10);
        await sleep(400);
        mockYouVersionOutage = true;
        allowSimulated503Errors = true;

        // 5b. Hover Romans 8:28 during outage -> must gracefully fall back to offline KJV within 2.5s!
        const romEl = await page.$('.scripture-ref[data-book="Romans"][data-chapter="8"][data-verse="28"]');
        if (romEl) {
            await romEl.hover();
            await sleep(900);
        }
        const s5TooltipFallback = await page.evaluate(() => {
            const tip = document.querySelector('[data-scripture-tooltip="true"]');
            const cpLine = document.querySelector('[data-testid="tooltip-copyright-line"]');
            return {
                open: Boolean(tip),
                text: tip ? tip.innerText : '',
                cpLine: cpLine ? cpLine.innerText : '',
            };
        });
        record('OfflineFallback', 'Note hover tooltip auto-falls back to offline KJV when YouVersion proxy is unreachable', s5TooltipFallback.open && /all things work together for good/i.test(s5TooltipFallback.text) && /Offline/i.test(s5TooltipFallback.text) && /Public Domain/i.test(s5TooltipFallback.cpLine), s5TooltipFallback.cpLine);

        // 5c. Pulpit Mode modal on Romans 8:28 during outage -> must stay readable with Offline Fallback badge!
        await page.mouse.move(10, 10);
        await sleep(300);
        await page.evaluate(() => {
            const ui = window.useUIStore.getState();
            if (!ui.pulpitMode) ui.togglePulpitMode();
        });
        await sleep(500);
        await page.evaluate(() => {
            const r = document.querySelector('.scripture-ref[data-book="Romans"][data-chapter="8"][data-verse="28"]');
            if (r) r.click();
        });
        await sleep(900);
        const s5PulpitFallback = await page.evaluate(() => {
            const badge = document.querySelector('[data-testid="pulpit-modal-version-badge"]');
            const fallbackBadge = document.querySelector('[data-testid="pulpit-offline-fallback-badge"]');
            const footer = document.querySelector('[data-testid="pulpit-copyright-footer"]');
            return {
                badge: badge ? badge.innerText.trim() : '',
                hasFallbackBadge: Boolean(fallbackBadge),
                footer: footer ? footer.innerText.trim() : '',
                hasKjvText: document.body.innerText.includes('all things work together for good'),
            };
        });
        record('PulpitSafety', 'Pulpit Mode auto-falls back to offline KJV during Wi-Fi outage with Offline Fallback badge', s5PulpitFallback.hasKjvText && s5PulpitFallback.hasFallbackBadge && /Public Domain/i.test(s5PulpitFallback.footer), JSON.stringify(s5PulpitFallback));
        await page.screenshot({ path: path.join(screenshotsDir, '05_desktop_pulpit_offline_fallback.png') });

        // Close Pulpit Mode and verify BibleReader offline notice card on uncached Romans 8!
        await page.keyboard.press('Escape');
        await sleep(200);
        await page.evaluate(() => {
            const ui = window.useUIStore.getState();
            if (ui.pulpitMode) ui.togglePulpitMode();
            ui.openRightSidebar('bible');
            window.useBibleStore.getState().setBibleFocus({ book: 'Romans', chapter: 8, verse: 28 });
        });
        await sleep(900);
        const s5ReaderOfflineCard = await page.evaluate(() => {
            const card = document.querySelector('[data-testid="bible-online-offline-card"]');
            const switchBtn = document.querySelector('[data-testid="bible-switch-offline-btn"]');
            return {
                hasCard: Boolean(card),
                cardText: card ? card.innerText : '',
                hasSwitchBtn: Boolean(switchBtn),
            };
        });
        record('OfflineCard', 'BibleReader shows calm offline card with 1-click Switch to Offline when online NIV cannot connect', s5ReaderOfflineCard.hasCard && s5ReaderOfflineCard.hasSwitchBtn, s5ReaderOfflineCard.cardText.slice(0, 120));
        await page.screenshot({ path: path.join(screenshotsDir, '06_desktop_reader_offline_card.png') });

        // Test 1-click Switch to Offline button
        await page.click('[data-testid="bible-switch-offline-btn"]');
        await sleep(600);
        const switchedBackToOffline = await page.evaluate(() => ({
            mainVersion: window.useBibleStore.getState().mainVersion,
            hasRomansText: document.body.innerText.includes('all things work together for good'),
        }));
        record('OfflineCard', '1-click Switch to Offline restores local Romans 8 reading immediately', switchedBackToOffline.mainVersion === 'kjv' && switchedBackToOffline.hasRomansText, JSON.stringify(switchedBackToOffline));

        // Restore online mock!
        mockYouVersionOutage = false;
        allowSimulated503Errors = false;

        // Switch back to NIV & verify Pulpit Mode online NIV as well
        await page.evaluate(() => {
            window.useBibleStore.getState().setMainVersion('yv-111');
            window.useBibleStore.getState().setBibleFocus({ book: 'John', chapter: 3, verse: 16 });
        });
        await sleep(600);

        // ============================================================
        // SCENARIO 6: Bible Search Overlay Online Hint Banner
        // ============================================================
        console.log('\n--- Scenario 6: Bible Search Overlay Online Hint Banner ---');
        await page.evaluate(() => {
            window.useBibleStore.getState().setSearchOpen(true);
        });
        await sleep(400);
        const s6Search = await page.evaluate(() => {
            const hint = document.querySelector('[data-testid="search-online-offline-hint"]');
            return {
                hasHint: Boolean(hint),
                hintText: hint ? hint.innerText.trim() : '',
            };
        });
        record('SearchOverlay', 'Bible Search Overlay explains offline keyword search -> opens in NIV (Online)', s6Search.hasHint && s6Search.hintText.includes('NIV'), s6Search.hintText);
        await page.evaluate(() => window.useBibleStore.getState().setSearchOpen(false));
        await sleep(250);

        // ============================================================
        // SCENARIO 7: Lectio Mode with Online Licensed NIV + Copyright Footer
        // ============================================================
        console.log('\n--- Scenario 7: Lectio Mode Online NIV & Copyright Footer ---');
        await page.evaluate(async () => {
            window.useUIStore.getState().closeRightSidebar();
            const rps = window.useReadingPlanStore.getState();
            const today = new Date().toISOString().split('T')[0];
            const plan = await rps.createCuratedPlan(
                'YouVersion NIV Study Plan',
                today,
                today,
                'curated',
                [{ day: 1, title: 'God So Loved', passages: [{ book: 'John', chapter: 3, verseStart: 16, verseEnd: 18 }] }]
            );
            await rps.startDailySession(plan.id);
        });
        await sleep(1100);

        const s7Lectio = await page.evaluate(() => {
            const badge = document.querySelector('[data-testid="lectio-online-badge"]');
            const content = document.querySelector('[data-testid="lectio-scripture-content"]');
            const cp = content ? content.querySelector('[data-testid="copyright-notice-yv-111"]') : null;
            return {
                hasBadge: Boolean(badge),
                hasNivText: content ? content.innerText.includes('one and only Son') : false,
                hasCopyrightFooter: Boolean(cp) && /Biblica/i.test(cp?.innerText || '') && /Provided via YouVersion/i.test(cp?.innerText || ''),
            };
        });
        record('LectioOnline', 'Lectio Mode streams Online NIV with Online badge and Biblica/YouVersion copyright footer', s7Lectio.hasBadge && s7Lectio.hasNivText && s7Lectio.hasCopyrightFooter, JSON.stringify(s7Lectio));
        await page.screenshot({ path: path.join(screenshotsDir, '07_desktop_lectio_niv_online.png') });

        await page.evaluate(() => window.useReadingPlanStore.getState().exitLectioMode());
        await sleep(400);

        // ============================================================
        // SCENARIO 8: Settings Two-Tier Bible Versions UI & Multi-Language Directory
        // ============================================================
        console.log('\n--- Scenario 8: Settings Two-Tier UI & Multi-Language YouVersion Directory ---');
        await page.evaluate(() => {
            const ui = window.useUIStore.getState();
            if (!ui.isSettingsModalOpen) ui.toggleSettingsModal('bible');
        });
        await sleep(600);

        const s8Initial = await page.evaluate(() => {
            const sec = document.querySelector('[data-testid="youversion-online-section"]');
            const nirvCard = document.querySelector('[data-testid="yv-card-yv-110"]');
            const prefSelect = document.querySelector('[data-testid="settings-preferred-version-select"]');
            return {
                hasSection: Boolean(sec),
                hasZeroMbLabel: sec ? sec.innerText.includes('0 MB') : false,
                hasNirvCard: Boolean(nirvCard),
                hasOfflineEncryptedBadge: /100%\s+Local\s*&\s*Encrypted/i.test(document.body.innerText),
                prefHasNiv: prefSelect ? Array.from(prefSelect.querySelectorAll('option')).some(o => o.value === 'yv-111') : false,
            };
        });
        record('SettingsTwoTier', 'Settings Bible tab shows Online Licensed (YouVersion 0 MB) + Local Encrypted Offline tiers', s8Initial.hasSection && s8Initial.hasZeroMbLabel && s8Initial.hasNirvCard && s8Initial.hasOfflineEncryptedBadge && s8Initial.prefHasNiv, JSON.stringify(s8Initial));

        // Toggle NIrV ON + Browse Spanish YouVersion catalog and enable RVR60!
        await page.click('[data-testid="yv-toggle-yv-110"]');
        await sleep(300);
        await page.click('[data-testid="yv-browse-all-btn"]');
        await sleep(500);
        await page.select('[data-testid="yv-catalog-lang-select"]', 'es');
        await sleep(600);
        await page.click('[data-testid="yv-dir-toggle-yv-149"]');
        await sleep(350);

        const s8Directory = await page.evaluate(() => {
            const enabled = window.useBibleStore.getState().enabledOnlineVersions.map(v => v.id);
            const dirText = document.querySelector('[data-testid="yv-catalog-directory"]')?.innerText || '';
            return {
                hasNirvEnabled: enabled.includes('yv-110'),
                hasRvr60Enabled: enabled.includes('yv-149'),
                dirHasRvr60: dirText.includes('Reina-Valera 1960'),
            };
        });
        record('SettingsDirectory', 'Enabling featured NIrV & Spanish RVR60 from YouVersion directory updates Bible switcher live', s8Directory.hasNirvEnabled && s8Directory.hasRvr60Enabled && s8Directory.dirHasRvr60, JSON.stringify(s8Directory));
        await page.screenshot({ path: path.join(screenshotsDir, '08_desktop_settings_two_tier_light.png') });

        // Capture Dark Settings screenshot
        await page.evaluate(() => window.useUIStore.getState().setTheme('dark'));
        await sleep(350);
        await page.screenshot({ path: path.join(screenshotsDir, '09_desktop_settings_two_tier_dark.png') });

        // Clean up test toggle & close Settings
        await page.evaluate(() => {
            window.useBibleStore.getState().disableOnlineVersion('yv-149');
            window.useBibleStore.getState().disableOnlineVersion('yv-110');
            const ui = window.useUIStore.getState();
            if (ui.isSettingsModalOpen) ui.toggleSettingsModal();
            ui.setTheme('light');
        });
        await sleep(400);

        // ============================================================
        // SCENARIO 9: 360x800 Android Mobile & 768x1024 Touch Tablet Visual & Overflow Audit
        // ============================================================
        console.log('\n--- Scenario 9: 360x800 Mobile & 768x1024 Tablet Responsive Audit ---');
        await page.setViewport({ width: 360, height: 800, isMobile: true, hasTouch: true });
        await page.evaluate(() => {
            window.dispatchEvent(new Event('resize'));
            window.useBibleStore.getState().setMainVersion('yv-111');
            window.useBibleStore.getState().setBibleFocus({ book: 'John', chapter: 3, verse: 16 });
            window.useUIStore.getState().openRightSidebar('bible');
        });
        await sleep(900);

        const s9Mobile = await page.evaluate(() => {
            const badge = document.querySelector('[data-testid="bible-online-badge"]');
            const footer = document.querySelector('[data-testid="copyright-notice-yv-111"]');
            return {
                scrollWidth: document.documentElement.scrollWidth,
                innerWidth: window.innerWidth,
                hasBadge: Boolean(badge),
                hasFooter: Boolean(footer),
                hasNivText: document.body.innerText.includes('one and only Son'),
            };
        });
        record('Mobile360', '360x800 Android Mobile renders Online NIV + Online badge + Copyright Footer with 0px horizontal overflow', s9Mobile.scrollWidth <= s9Mobile.innerWidth + 1 && s9Mobile.hasBadge && s9Mobile.hasFooter && s9Mobile.hasNivText, JSON.stringify(s9Mobile));
        await page.screenshot({ path: path.join(screenshotsDir, '10_mobile_360_niv_online_light.png') });

        await page.evaluate(() => {
            window.useUIStore.getState().setTheme('dark');
            const f = document.querySelector('[data-testid="bible-copyright-footer"]');
            if (f) f.scrollIntoView({ block: 'end' });
        });
        await sleep(350);
        await page.screenshot({ path: path.join(screenshotsDir, '11_mobile_360_niv_copyright_dark.png') });

        // Check Settings Two-Tier on 360px Mobile too!
        await page.evaluate(() => {
            const ui = window.useUIStore.getState();
            ui.setTheme('light');
            if (!ui.isSettingsModalOpen) ui.toggleSettingsModal('bible');
        });
        await sleep(500);
        const s9MobileSettings = await page.evaluate(() => ({
            scrollWidth: document.documentElement.scrollWidth,
            innerWidth: window.innerWidth,
            hasSection: Boolean(document.querySelector('[data-testid="youversion-online-section"]')),
        }));
        record('Mobile360', '360x800 Mobile Settings Two-Tier Bible Versions fits cleanly with 0px overflow', s9MobileSettings.scrollWidth <= s9MobileSettings.innerWidth + 1 && s9MobileSettings.hasSection, JSON.stringify(s9MobileSettings));
        await page.screenshot({ path: path.join(screenshotsDir, '12_mobile_360_settings_two_tier.png') });

        // 768x1024 Touch Tablet check
        await page.setViewport({ width: 768, height: 1024, isMobile: false, hasTouch: true });
        await page.evaluate(() => {
            window.dispatchEvent(new Event('resize'));
            const ui = window.useUIStore.getState();
            if (ui.isSettingsModalOpen) ui.toggleSettingsModal();
            ui.openRightSidebar('bible');
        });
        await sleep(500);
        const s9Tablet = await page.evaluate(() => ({
            scrollWidth: document.documentElement.scrollWidth,
            innerWidth: window.innerWidth,
            hasBadge: Boolean(document.querySelector('[data-testid="bible-online-badge"]')),
            hasFooter: Boolean(document.querySelector('[data-testid="bible-copyright-footer"]')),
        }));
        record('Tablet768', '768x1024 Touch Tablet renders Online NIV & Copyright Footer with 0px overflow', s9Tablet.scrollWidth <= s9Tablet.innerWidth + 1 && s9Tablet.hasBadge && s9Tablet.hasFooter, JSON.stringify(s9Tablet));

        // ============================================================
        // SCENARIO 10: Universal Bible XML Importer (Zefania, OSIS, Beblia, OpenSong, Zipped UTF-16 XML & Rollback)
        // ============================================================
        console.log('\n--- Scenario 10: Universal Bible XML Importer (Zefania, OSIS, Beblia, OpenSong, ZIP) ---');
        await page.setViewport({ width: 1440, height: 900, isMobile: false, hasTouch: false });
        await page.evaluate(() => {
            window.dispatchEvent(new Event('resize'));
            window.useUIStore.getState().setTheme('light');
        });
        await sleep(350);

        const xmlFixDir = path.join(resultsDir, 'xml-fixtures');
        fs.mkdirSync(xmlFixDir, { recursive: true });

        // 10a. Zefania XML with UTF-8 BOM, <INFORMATION> metadata, <CAPTION>, <NOTE>, <GRAM>, <STYLE>, entities, empty self-closing <VERS/>
        const zefPath = path.join(xmlFixDir, 'sample_zefania.xml');
        fs.writeFileSync(zefPath, '\uFEFF' + `<?xml version="1.0" encoding="utf-8"?>
<XMLBIBLE biblename="Zefania Fallback Name">
  <INFORMATION>
    <title>Bible in Basic English (Zefania Sample)</title>
    <identifier>BBEX</identifier>
    <language>ENG</language>
    <rights>Public Domain — Zefania XML Sample Rights</rights>
  </INFORMATION>
  <BIBLEBOOK bnumber="43" bname="John">
    <CHAPTER cnumber="3">
      <CAPTION vref="16">God's Great Love</CAPTION>
      <VERS vnumber="16"><STYLE css="color:#b91c1c">For God had such love for the world</STYLE> <NOTE type="x-study">Footnote should be stripped</NOTE>that he gave his <GRAM str="G3439">only Son</GRAM>, so that whoever has faith in him may not come to destruction &amp; may have eternal life&#8217;s joy.</VERS>
      <VERS vnumber="17">God did not send his Son into the world to be judge of the world; he sent him so that the world might have salvation through him.</VERS>
      <VERS vnumber="99"/>
    </CHAPTER>
  </BIBLEBOOK>
</XMLBIBLE>`, 'utf8');

        // 10b. OSIS XML with BOTH milestone (<verse sID/>..<verse eID/>) + container (<verse osisID>) + Apocrypha Tobit guard!
        const osisPath = path.join(xmlFixDir, 'sample_osis.osis');
        fs.writeFileSync(osisPath, `<?xml version="1.0" encoding="utf-8"?>
<osis xmlns="http://www.bibletechnologies.net/2003/OSIS/namespace">
  <osisText osisIDWork="Bible.en.OSISX" xml:lang="en">
    <header><work osisWork="Bible.en.OSISX"><title>OSIS Mixed Test Edition</title><rights>Public Domain OSIS Test</rights></work></header>
    <div type="book" osisID="Gen">
      <chapter osisID="Gen.1" sID="Gen.1"/>
      <p><verse sID="Gen.1.1" osisID="Gen.1.1"/>In the beginning <divineName>God</divineName> created the <note>strip me</note>heaven and the earth.<verse eID="Gen.1.1"/></p>
      <chapter eID="Gen.1"/>
    </div>
    <div type="book" osisID="Mal">
      <chapter osisID="Mal.1" sID="Mal.1"/>
      <p><verse sID="Mal.1.1" osisID="Mal.1.1"/>The burden of the word of the LORD to Israel by Malachi.<verse eID="Mal.1.1"/></p>
      <chapter eID="Mal.1"/>
    </div>
    <div type="book" osisID="Tob">
      <chapter osisID="Tob.1" sID="Tob.1"/>
      <p><verse sID="Tob.1.1" osisID="Tob.1.1"/>Tobit apocrypha text that must NOT overwrite Malachi!<verse eID="Tob.1.1"/></p>
      <chapter eID="Tob.1"/>
    </div>
    <div type="book" osisID="John">
      <chapter osisID="John.3">
        <verse osisID="John.3.16">OSIS container verse for John three sixteen.</verse>
      </chapter>
    </div>
  </osisText>
</osis>`, 'utf8');

        // 10c. Beblia XML (testing <testament name="New"><book number="4"> = John!)
        const bebliaPath = path.join(xmlFixDir, 'sample_beblia.xml');
        fs.writeFileSync(bebliaPath, `<?xml version="1.0" encoding="UTF-8"?>
<bible translation="Beblia Sample Bible" abbreviation="BEBX" status="Public Domain Beblia">
  <testament name="New">
    <book number="4">
      <chapter number="3">
        <verse number="16">Beblia New Testament book 4 mapped accurately to John 3:16.</verse>
      </chapter>
    </book>
  </testament>
</bible>`, 'utf8');

        // 10d. OpenSong XML (<b n="Psalms"><c n="23"><v n="1">)
        const opensongPath = path.join(xmlFixDir, 'sample_opensong.xml');
        fs.writeFileSync(opensongPath, `<?xml version="1.0" encoding="UTF-8"?>
<bible name="OpenSong Sample" abbr="OSNG">
  <b n="Psalms">
    <c n="23">
      <v n="1">The Lord is my shepherd, OpenSong XML verified.</v>
    </c>
  </b>
</bible>`, 'utf8');

        // 10e. Zipped UTF-16LE Zefania XML (.zip containing UTF-16LE BOM .xml!)
        const zipPath = path.join(xmlFixDir, 'sample_zefania_utf16.zip');
        const utf16XmlStr = `<?xml version="1.0" encoding="utf-16"?>
<XMLBIBLE>
  <INFORMATION>
    <title>Zipped UTF-16 Zefania Sample</title>
    <identifier>Z16X</identifier>
    <language>ENG</language>
    <rights>Public Domain — Zipped UTF-16 XML Notice</rights>
  </INFORMATION>
  <BIBLEBOOK bnumber="43">
    <CHAPTER cnumber="3">
      <VERS vnumber="16">Zipped UTF-16 Zefania John 3:16 decrypted cleanly!</VERS>
    </CHAPTER>
  </BIBLEBOOK>
</XMLBIBLE>`;
        const utf16Buf = Buffer.concat([Buffer.from([0xFF, 0xFE]), Buffer.from(utf16XmlStr, 'utf16le')]);
        const zipBytes = zipSync({ 'nested/zefania_utf16.xml': new Uint8Array(utf16Buf) });
        fs.writeFileSync(zipPath, Buffer.from(zipBytes));

        // 10f. Malformed / empty XML for clean error rollback verification
        const badXmlPath = path.join(xmlFixDir, 'broken_empty.xml');
        fs.writeFileSync(badXmlPath, '<?xml version="1.0"?><notabible><foo>bar</foo></notabible>', 'utf8');

        const waitForVersionDownloaded = async (vid) => {
            await page.waitForFunction(async (targetId) => {
                return await new Promise((resolve) => {
                    const req = indexedDB.open('ParchmentsDB');
                    req.onerror = () => resolve(false);
                    req.onsuccess = () => {
                        const idb = req.result;
                        const tx = idb.transaction('bibleVersions', 'readonly');
                        const getReq = tx.objectStore('bibleVersions').get(targetId);
                        getReq.onsuccess = () => {
                            const val = getReq.result;
                            idb.close();
                            resolve(Boolean(val && val.isDownloaded));
                        };
                        getReq.onerror = () => { idb.close(); resolve(false); };
                    };
                });
            }, { timeout: 20000 }, vid);
        };

        const openSettingsBibleTab = async () => {
            await page.evaluate(() => {
                const ui = window.useUIStore.getState();
                if (!ui.isSettingsModalOpen) ui.toggleSettingsModal('bible');
            });
            await page.waitForSelector('[data-testid="custom-bible-file-input"]', { timeout: 10000 });
            await sleep(300);
        };

        // Upload 10a: Zefania XML
        await openSettingsBibleTab();
        const fileInput1 = await page.$('[data-testid="custom-bible-file-input"]');
        await fileInput1.uploadFile(zefPath);
        await waitForVersionDownloaded('bbex');
        await sleep(500);

        // Verify AES-GCM encryption in IndexedDB + extracted metadata + clean reader display + copyright footer!
        const s10ZefIdb = await page.evaluate(async () => {
            return await new Promise((resolve) => {
                const req = indexedDB.open('ParchmentsDB');
                req.onsuccess = () => {
                    const idb = req.result;
                    const tx = idb.transaction(['bibleVersions', 'bibleVerses'], 'readonly');
                    const vReq = tx.objectStore('bibleVersions').get('bbex');
                    const verseReq = tx.objectStore('bibleVerses').get('bbex-john-3-16');
                    tx.oncomplete = () => {
                        idb.close();
                        resolve({
                            version: vReq.result,
                            rawEncryptedText: verseReq.result?.text || '',
                        });
                    };
                };
            });
        });

        await page.evaluate(() => {
            const ui = window.useUIStore.getState();
            if (ui.isSettingsModalOpen) ui.toggleSettingsModal();
            window.useBibleStore.getState().setMainVersion('bbex');
            window.useBibleStore.getState().setBibleFocus({ book: 'John', chapter: 3, verse: 16 });
            ui.openRightSidebar('bible');
        });
        await sleep(700);
        const s10ZefUi = await page.evaluate(() => {
            const body = document.body.innerText;
            const footer = document.querySelector('[data-testid="copyright-notice-bbex"]')?.innerText || '';
            return {
                hasDecryptedText: body.includes('For God had such love for the world') && body.includes('only Son') && body.includes("eternal life’s joy"),
                leakedFootnote: body.includes('Footnote should be stripped'),
                leakedCaption: body.includes("God's Great Love"),
                footer,
            };
        });
        record('XmlImport', 'Zefania XML imports via Web Worker, encrypts AES-GCM (ENC::v1::), strips footnotes/captions, decodes entities & populates copyright footer',
            s10ZefIdb.rawEncryptedText.startsWith('ENC::v1::') &&
            s10ZefIdb.version?.name === 'Bible in Basic English (Zefania Sample)' &&
            s10ZefUi.hasDecryptedText && !s10ZefUi.leakedFootnote && !s10ZefUi.leakedCaption &&
            s10ZefUi.footer.includes('Public Domain — Zefania XML Sample Rights'),
            JSON.stringify({ encrypted: s10ZefIdb.rawEncryptedText.startsWith('ENC::v1::'), name: s10ZefIdb.version?.name, ...s10ZefUi })
        );

        // Upload 10b: OSIS XML (milestone + container + Apocrypha guard)
        await openSettingsBibleTab();
        const fileInput2 = await page.$('[data-testid="custom-bible-file-input"]');
        await fileInput2.uploadFile(osisPath);
        await waitForVersionDownloaded('osisx');
        await sleep(400);

        await page.evaluate(() => {
            const ui = window.useUIStore.getState();
            if (ui.isSettingsModalOpen) ui.toggleSettingsModal();
            window.useBibleStore.getState().setMainVersion('osisx');
            window.useBibleStore.getState().setBibleFocus({ book: 'Malachi', chapter: 1, verse: 1 });
            ui.openRightSidebar('bible');
        });
        await sleep(600);
        const s10OsisMal = await page.evaluate(() => document.body.innerText);
        await page.evaluate(() => {
            window.useBibleStore.getState().setBibleFocus({ book: 'John', chapter: 3, verse: 16 });
        });
        await sleep(500);
        const s10OsisJhn = await page.evaluate(() => document.body.innerText);
        record('XmlImport', 'OSIS XML imports milestone + container verses & blocks Apocrypha from overwriting Malachi',
            s10OsisMal.includes('burden of the word of the LORD to Israel by Malachi') &&
            !s10OsisMal.includes('Tobit apocrypha') &&
            s10OsisJhn.includes('OSIS container verse for John three sixteen'),
            JSON.stringify({ malOk: s10OsisMal.includes('Malachi'), tobitBlocked: !s10OsisMal.includes('Tobit'), jhnOk: s10OsisJhn.includes('OSIS container') })
        );

        // Upload 10c: Beblia XML
        await openSettingsBibleTab();
        const fileInput3 = await page.$('[data-testid="custom-bible-file-input"]');
        await fileInput3.uploadFile(bebliaPath);
        await waitForVersionDownloaded('bebx');
        await sleep(400);
        await page.evaluate(() => {
            const ui = window.useUIStore.getState();
            if (ui.isSettingsModalOpen) ui.toggleSettingsModal();
            window.useBibleStore.getState().setMainVersion('bebx');
            window.useBibleStore.getState().setBibleFocus({ book: 'John', chapter: 3, verse: 16 });
            ui.openRightSidebar('bible');
        });
        await sleep(600);
        const s10BebliaOk = await page.evaluate(() => document.body.innerText.includes('Beblia New Testament book 4 mapped accurately to John 3:16'));
        record('XmlImport', 'Beblia XML maps NT book index accurately & renders decrypted verses', s10BebliaOk, String(s10BebliaOk));

        // Upload 10d: OpenSong XML
        await openSettingsBibleTab();
        const fileInput4 = await page.$('[data-testid="custom-bible-file-input"]');
        await fileInput4.uploadFile(opensongPath);
        await waitForVersionDownloaded('osng');
        await sleep(400);
        await page.evaluate(() => {
            const ui = window.useUIStore.getState();
            if (ui.isSettingsModalOpen) ui.toggleSettingsModal();
            window.useBibleStore.getState().setMainVersion('osng');
            window.useBibleStore.getState().setBibleFocus({ book: 'Psalms', chapter: 23, verse: 1 });
            ui.openRightSidebar('bible');
        });
        await sleep(600);
        const s10OpenSongOk = await page.evaluate(() => document.body.innerText.includes('The Lord is my shepherd, OpenSong XML verified.'));
        record('XmlImport', 'OpenSong XML (<b n="Psalms"><c n="23"><v n="1">) imports & renders cleanly', s10OpenSongOk, String(s10OpenSongOk));

        // Upload 10e: Zipped UTF-16LE Zefania XML
        await openSettingsBibleTab();
        const fileInput5 = await page.$('[data-testid="custom-bible-file-input"]');
        await fileInput5.uploadFile(zipPath);
        await waitForVersionDownloaded('sample-zefania-utf16');
        await sleep(500);
        await page.evaluate(() => {
            const ui = window.useUIStore.getState();
            if (ui.isSettingsModalOpen) ui.toggleSettingsModal();
            window.useBibleStore.getState().setMainVersion('sample-zefania-utf16');
            window.useBibleStore.getState().setBibleFocus({ book: 'John', chapter: 3, verse: 16 });
            ui.openRightSidebar('bible');
        });
        await sleep(600);
        const s10ZipRes = await page.evaluate(() => ({
            hasText: document.body.innerText.includes('Zipped UTF-16 Zefania John 3:16 decrypted cleanly!'),
            footer: document.querySelector('[data-testid="copyright-notice-sample-zefania-utf16"]')?.innerText || '',
        }));
        record('XmlImport', 'Zipped UTF-16LE Zefania XML unzips, decodes UTF-16 BOM, enriches title/copyright & renders cleanly',
            s10ZipRes.hasText && s10ZipRes.footer.includes('Zipped UTF-16 Zefania Sample') && s10ZipRes.footer.includes('Zipped UTF-16 XML Notice'),
            JSON.stringify(s10ZipRes)
        );

        // Upload 10f: Malformed XML -> clean alert error + zero orphaned DB record
        await openSettingsBibleTab();
        allowSimulated503Errors = true;
        const fileInput6 = await page.$('[data-testid="custom-bible-file-input"]');
        await fileInput6.uploadFile(badXmlPath);
        await sleep(900);
        const s10BadRes = await page.evaluate(async () => {
            const hasErrDialog = /Import Failed/i.test(document.body.innerText) && /No valid Bible verses/i.test(document.body.innerText);
            const orphan = await new Promise((resolve) => {
                const req = indexedDB.open('ParchmentsDB');
                req.onsuccess = () => {
                    const idb = req.result;
                    const tx = idb.transaction('bibleVersions', 'readonly');
                    const g = tx.objectStore('bibleVersions').get('broken-empty');
                    g.onsuccess = () => { idb.close(); resolve(Boolean(g.result)); };
                };
            });
            return { hasErrDialog, orphan };
        });
        allowSimulated503Errors = false;
        record('XmlImport', 'Malformed/empty XML surfaces clear Import Failed alert and cleans up partial DB entry', s10BadRes.hasErrDialog && !s10BadRes.orphan, JSON.stringify(s10BadRes));
        await page.screenshot({ path: path.join(screenshotsDir, '13_desktop_xml_import_settings.png') });

        // Filter expected deliberate malformed-XML worker log if emitted
        report.consoleErrors = report.consoleErrors.filter((e) => !e.includes('No valid Bible verses were found'));

        // Zero console/page errors assertion
        record('Stability', 'Zero unexpected console errors & zero uncaught page errors', report.consoleErrors.length === 0 && report.pageErrors.length === 0, JSON.stringify({ consoleErrors: report.consoleErrors, pageErrors: report.pageErrors }));

        fs.writeFileSync(path.join(resultsDir, 'report.json'), JSON.stringify(report, null, 2));
        const passed = report.results.filter((r) => r.passed).length;
        const total = report.results.length;
        console.log(`\n========================================`);
        console.log(`v0.2.23 E2E SUMMARY: ${passed}/${total} PASSED`);
        console.log(`========================================`);
        if (passed < total) {
            process.exitCode = 1;
        }
    } finally {
        await browser.close();
        server.close();
    }
}

runTests().catch((err) => {
    console.error('[v0.2.23 E2E] Fatal error:', err);
    process.exit(1);
});
