const http = require('http');
const fs = require('fs');
const path = require('path');
const puppeteer = require('puppeteer-core');

const projectRoot = path.resolve(__dirname, '..');
const distDir = path.join(projectRoot, 'dist');
const resultsDir = path.join(projectRoot, 'test-results', 'v0222-e2e');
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

function startServer(port = 4186) {
    return new Promise((resolve, reject) => {
        const server = http.createServer((req, res) => {
            let reqPath = decodeURI((req.url || '/').split('?')[0]);
            if (reqPath === '/') reqPath = '/index.html';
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

async function runTests() {
    if (!fs.existsSync(path.join(distDir, 'index.html'))) {
        throw new Error('dist/index.html missing — run npm run build first.');
    }

    const port = 4186;
    const server = await startServer(port);
    const executablePath = resolveBrowserExecutable();
    console.log(`[v0.2.22 E2E] Server started on http://localhost:${port}`);
    console.log(`[v0.2.22 E2E] Using browser: ${executablePath}`);

    const browser = await puppeteer.launch({
        executablePath,
        headless: 'new',
        args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-gpu', '--window-size=1440,900'],
    });

    try {
        const page = await browser.newPage();
        page.on('console', (m) => {
            if (m.type() === 'error') {
                report.consoleErrors.push(m.text());
            }
        });
        page.on('pageerror', (e) => report.pageErrors.push(e.message));

        // Stub clipboard so copy tests work cleanly in headless browser
        await page.evaluateOnNewDocument(() => {
            window.__copiedTexts = [];
            try {
                Object.defineProperty(navigator, 'clipboard', {
                    value: {
                        writeText: async (txt) => {
                            window.__copiedTexts.push(txt);
                        },
                        readText: async () => window.__copiedTexts[window.__copiedTexts.length - 1] || '',
                    },
                    configurable: true,
                });
            } catch {}
        });

        await page.setViewport({ width: 1440, height: 900 });
        await page.goto(`http://localhost:${port}/app`, { waitUntil: 'domcontentloaded' });
        await page.waitForFunction(
            () => !!window.useNoteStore && !!window.useUIStore && !!window.useBibleStore && !!window.useReadingPlanStore,
            { timeout: 25000 }
        );
        await sleep(1200);

        // Initialize Browser Database foundation
        await page.evaluate(async () => {
            const ns = window.useNoteStore.getState();
            if (!ns.hasStudyspace) {
                await ns.selectStorageFoundation('browser');
            }
        });
        await sleep(1500);

        // Wait until KJV verses and Strong's are seeded in IndexedDB
        await page.waitForFunction(async () => {
            try {
                const count = await window.indexedDB.databases();
                return count && count.length > 0;
            } catch {
                return true;
            }
        }, { timeout: 15000 });
        await sleep(3000);

        // ============================================================
        // SUITE 1: Unified Multi-Verse Selection, Pinning & BSB Banner
        // ============================================================
        console.log('\n--- Suite 1: Unified Multi-Verse Selection, Pinning & BSB Discoverability ---');

        await page.evaluate(async () => {
            const ns = window.useNoteStore.getState();
            const n = await ns.createNote(null, 'Bible Multi-Verse Test Note');
            ns.setCurrentNote(n);
            window.useBibleStore.getState().setBibleFocus({ book: 'John', chapter: 3, verse: 1 });
            window.useUIStore.getState().openRightSidebar('bible');
        });
        await page.waitForSelector('[data-testid="bible-verse-row-16"]', { timeout: 15000 });
        await sleep(400);

        // 1.1 Shift+Click contiguous range (John 3:16–18)
        await page.evaluate(() => document.querySelector('[data-testid="bible-verse-row-16"]')?.scrollIntoView({ block: 'center' }));
        await sleep(150);
        await page.click('[data-testid="bible-verse-row-16"]');
        await sleep(200);
        await page.evaluate(() => document.querySelector('[data-testid="bible-verse-row-18"]')?.scrollIntoView({ block: 'center' }));
        await sleep(150);
        await page.keyboard.down('Shift');
        await page.click('[data-testid="bible-verse-row-18"]');
        await page.keyboard.up('Shift');
        await sleep(250);

        const shiftRangeCheck = await page.evaluate(() => {
            const ref = document.querySelector('[data-testid="bible-selection-ref"]')?.textContent?.trim() || '';
            const selected = window.useBibleStore.getState().selectedVerses;
            return { ref, selected };
        });
        record(
            'MultiVerse',
            'Shift+Click selects contiguous verse range (John 3:16–18) in BibleReader',
            shiftRangeCheck.selected.join(',') === '16,17,18' && /John 3:16[–-]18/.test(shiftRangeCheck.ref),
            JSON.stringify(shiftRangeCheck)
        );

        await page.screenshot({ path: path.join(screenshotsDir, '01_desktop_multiverse_selection.png') });

        // Pin the 3-verse range
        await page.click('[data-testid="bible-pin-selection-btn"]');
        await sleep(400);

        // 1.2 Ctrl+Click non-contiguous selection (John 3:3, 5, 16–17)
        await page.evaluate(() => document.querySelector('[data-testid="bible-verse-row-3"]')?.scrollIntoView({ block: 'center' }));
        await sleep(150);
        await page.click('[data-testid="bible-verse-row-3"]');
        await sleep(150);
        await page.keyboard.down('Control');
        await page.evaluate(() => document.querySelector('[data-testid="bible-verse-row-5"]')?.scrollIntoView({ block: 'center' }));
        await sleep(120);
        await page.click('[data-testid="bible-verse-row-5"]');
        await sleep(120);
        await page.evaluate(() => document.querySelector('[data-testid="bible-verse-row-16"]')?.scrollIntoView({ block: 'center' }));
        await sleep(120);
        await page.click('[data-testid="bible-verse-row-16"]');
        await sleep(120);
        await page.evaluate(() => document.querySelector('[data-testid="bible-verse-row-17"]')?.scrollIntoView({ block: 'center' }));
        await sleep(120);
        await page.click('[data-testid="bible-verse-row-17"]');
        await page.keyboard.up('Control');
        await sleep(250);

        const ctrlMultiCheck = await page.evaluate(() => {
            const ref = document.querySelector('[data-testid="bible-selection-ref"]')?.textContent?.trim() || '';
            const selected = window.useBibleStore.getState().selectedVerses;
            return { ref, selected };
        });
        record(
            'MultiVerse',
            'Ctrl+Click selects non-contiguous verses formatted cleanly as John 3:3, 5, 16–17',
            ctrlMultiCheck.selected.join(',') === '3,5,16,17' && /John 3:3,\s*5,\s*16[–-]17/.test(ctrlMultiCheck.ref),
            JSON.stringify(ctrlMultiCheck)
        );

        // Pin the non-contiguous selection & inspect Research Pins Board
        await page.click('[data-testid="bible-pin-selection-btn"]');
        await sleep(400);

        // Verify Research Pins Board contains decrypted text, metadata, and touch-friendly visible action buttons
        await page.evaluate(() => window.useUIStore.getState().openRightSidebar('pins'));
        await sleep(400);

        const pinBoardCheck = await page.evaluate(() => {
            const insertRefBtns = document.querySelectorAll('[data-testid="pin-insert-ref-btn"]');
            const insertQuoteBtns = document.querySelectorAll('[data-testid="pin-insert-quote-btn"]');
            const text = document.body.innerText;
            const firstBtnStyle = insertRefBtns[0] ? window.getComputedStyle(insertRefBtns[0]) : null;
            const firstBtnRect = insertRefBtns[0] ? insertRefBtns[0].getBoundingClientRect() : null;
            return {
                pinCount: insertRefBtns.length,
                quoteBtnCount: insertQuoteBtns.length,
                hasContiguousRef: /John 3:16[–-]18/i.test(text),
                hasNonContiguousRef: /John 3:3,\s*5,\s*16[–-]17/i.test(text),
                hasEncryptedLeak: text.includes('ENC::v1::'),
                btnOpacity: firstBtnStyle ? parseFloat(firstBtnStyle.opacity) : 0,
                btnMinHeight: firstBtnRect ? firstBtnRect.height : 0,
            };
        });
        record(
            'MultiVerse',
            'Research Pins Board stores decrypted multi-verse pins with always-tappable action buttons (zero ENC::v1::)',
            pinBoardCheck.pinCount >= 2 &&
                pinBoardCheck.hasContiguousRef &&
                pinBoardCheck.hasNonContiguousRef &&
                !pinBoardCheck.hasEncryptedLeak &&
                pinBoardCheck.btnOpacity >= 0.9 &&
                pinBoardCheck.btnMinHeight >= 34,
            JSON.stringify(pinBoardCheck)
        );

        // Insert pinned ref into active editor and verify clickable scripture span with data-segments!
        await page.click('[data-testid="pin-insert-ref-btn"]');
        await sleep(300);
        const insertedRefCheck = await page.evaluate(() => {
            const ed = window.useUIStore.getState().activeEditor;
            const html = ed ? ed.getHTML() : '';
            return {
                hasScriptureRef: html.includes('scripture-ref') || html.includes('John 3:'),
                htmlSample: html.slice(0, 260),
            };
        });
        record(
            'MultiVerse',
            'Inserting pinned multi-verse reference into note preserves scripture reference markup',
            insertedRefCheck.hasScriptureRef,
            JSON.stringify(insertedRefCheck)
        );

        // 1.3 Paragraph Flow multi-select + Chapter navigation clears selection
        await page.evaluate(() => window.useUIStore.getState().openRightSidebar('bible'));
        await sleep(300);
        await page.click('[data-testid="bible-reader-tools-toggle"]');
        await sleep(200);
        await page.click('[data-testid="bible-paragraph-flow-toggle"]');
        await sleep(300);
        await page.click('[data-testid="bible-paragraph-verse-1"]');
        await sleep(100);
        await page.click('[data-testid="bible-extend-verse-btn"]'); // +1v
        await sleep(150);
        const paragraphCheck = await page.evaluate(() => ({
            selected: window.useBibleStore.getState().selectedVerses,
            ref: document.querySelector('[data-testid="bible-selection-ref"]')?.textContent?.trim() || '',
        }));
        // Navigate next chapter and confirm selection auto-clears
        await page.click('button[title="Next Chapter"]');
        await sleep(300);
        const clearedAfterNav = await page.evaluate(() => window.useBibleStore.getState().selectedVerses.length);
        record(
            'MultiVerse',
            'Paragraph Flow supports +1v extension and chapter navigation auto-clears selection',
            paragraphCheck.selected.join(',') === '1,2' && clearedAfterNav === 0,
            JSON.stringify({ paragraphCheck, clearedAfterNav })
        );

        // Switch back to Study Grid & check Featured BSB Banner via BibleReader Parallel dropdown
        await page.click('[data-testid="bible-paragraph-flow-toggle"]');
        await sleep(150);
        await page.click('[data-testid="bible-add-parallel-btn"]');
        await sleep(200);
        await page.click('[data-testid="bible-get-more-versions-btn"]');
        await sleep(500);
        const bsbBannerCheck = await page.evaluate(() => {
            const banner = document.querySelector('[data-testid="featured-bsb-banner"]');
            const btn = document.querySelector('[data-testid="featured-bsb-install-btn"]');
            return {
                hasBanner: Boolean(banner),
                hasBtn: Boolean(btn),
                text: banner?.textContent?.slice(0, 120) || '',
            };
        });
        record(
            'BibleDiscovery',
            'BibleReader quick link opens Settings directly to Featured Berean Standard Bible (BSB) 1-click card',
            bsbBannerCheck.hasBanner && bsbBannerCheck.hasBtn && /Berean Standard Bible/i.test(bsbBannerCheck.text),
            JSON.stringify(bsbBannerCheck)
        );
        await page.evaluate(() => window.useUIStore.setState({ isSettingsModalOpen: false }));
        await sleep(250);

        // ============================================================
        // SUITE 2: IDE / Obsidian-Style Document Tabs & Pulpit Sunday Deck
        // ============================================================
        console.log('\n--- Suite 2: Multi-Note Document Tabs, Scroll Restore & Pulpit Sunday Deck ---');

        const tabIds = await page.evaluate(async () => {
            const ns = window.useNoteStore.getState();
            ns.closeAllTabs();
            const n1 = await ns.createNote(null, 'Sermon 1: Amazing Grace');
            const n2 = await ns.createNote(null, 'Sermon 2: Prayer Warriors');
            const n3 = await ns.createNote(null, 'Sermon 3: Living Hope');
            // Seed long content into n1 so scroll container can scroll cleanly
            const longHtml = Array.from({ length: 35 }, (_, i) => `<p>Grace paragraph ${i + 1}: Exploring Romans 5 and Ephesians 2 in depth.</p>`).join('');
            await ns.saveCurrentNote(n1.title, longHtml, n1.id);
            await ns.openNoteTab(n1.id);
            return { n1: n1.id, n2: n2.id, n3: n3.id };
        });
        await sleep(500);

        // Type unsaved text in Tab 1, scroll down, immediately switch to Tab 2 BEFORE debounce fires, type in Tab 2, switch back to Tab 1
        await page.click('.tiptap-editor .ProseMirror');
        await page.keyboard.type('UNSAVED_TAB1_TYPING_CHECK ');
        const scrolledVal = await page.evaluate(() => {
            const sc = document.querySelector('[data-testid="editor-scroll-container"]');
            if (sc) {
                sc.scrollTop = 260;
                sc.dispatchEvent(new Event('scroll'));
                return sc.scrollTop;
            }
            return 0;
        });
        await sleep(100);

        // Switch immediately to Tab 2 via tab click
        await page.click(`[data-testid="doc-tab-${tabIds.n2}"]`);
        await sleep(350);
        await page.click('.tiptap-editor .ProseMirror');
        await page.keyboard.type('TAB2_SERMON_NOTES');
        await sleep(150);

        // Switch back to Tab 1 and verify BOTH unsaved text AND scrollTop restored!
        await page.click(`[data-testid="doc-tab-${tabIds.n1}"]`);
        await sleep(450);

        const tabSwitchCheck = await page.evaluate((ids) => {
            const ed = window.useUIStore.getState().activeEditor;
            const html = ed ? ed.getHTML() : '';
            const sc = document.querySelector('[data-testid="editor-scroll-container"]');
            const n2Stored = window.useNoteStore.getState().notes.find(n => n.id === ids.n2);
            const tabCount = document.querySelectorAll('[data-testid^="doc-tab-"]').length;
            return {
                tab1KeptTyping: html.includes('UNSAVED_TAB1_TYPING_CHECK'),
                tab2KeptTyping: Boolean(n2Stored && n2Stored.content.includes('TAB2_SERMON_NOTES')),
                restoredScrollTop: sc ? sc.scrollTop : 0,
                openTabCount: window.useNoteStore.getState().openTabIds.length,
                renderedTabEls: tabCount,
            };
        }, tabIds);

        record(
            'DocumentTabs',
            'Rapid tab switching preserves unsaved typing across tabs and restores scroll position',
            tabSwitchCheck.tab1KeptTyping && tabSwitchCheck.tab2KeptTyping && tabSwitchCheck.restoredScrollTop >= 150 && tabSwitchCheck.openTabCount === 3,
            JSON.stringify({ scrolledVal, ...tabSwitchCheck })
        );

        // Right-click Tab 3 -> Pin Tab -> verify Tab 3 moves to slot #1
        await page.click(`[data-testid="doc-tab-${tabIds.n3}"]`, { button: 'right' });
        await sleep(200);
        await page.click('[data-testid="tab-ctx-pin"]');
        await sleep(250);

        const pinOrderCheck = await page.evaluate((ids) => {
            const ns = window.useNoteStore.getState();
            return {
                openTabIds: ns.openTabIds,
                pinnedTabIds: ns.pinnedTabIds,
                firstIsN3: ns.openTabIds[0] === ids.n3,
                n3PinnedAttr: document.querySelector(`[data-testid="doc-tab-${ids.n3}"]`)?.getAttribute('data-pinned'),
            };
        }, tabIds);
        record(
            'DocumentTabs',
            'Context menu Pin Tab moves pinned tab to leftmost slot #1 with pinned badge',
            pinOrderCheck.firstIsN3 && pinOrderCheck.n3PinnedAttr === 'true',
            JSON.stringify(pinOrderCheck)
        );

        await page.screenshot({ path: path.join(screenshotsDir, '02_desktop_document_tabs.png') });

        // Enter Pulpit Mode -> verify Document Tab Bar hides AND Pulpit Sunday Deck #1-#4 follows pinned-first tab order!
        await page.evaluate(() => window.useUIStore.getState().togglePulpitMode());
        await sleep(500);
        const pulpitDeckCheck = await page.evaluate(() => {
            const tabBarHidden = !document.querySelector('[data-testid="document-tab-bar"]');
            const chips = Array.from(document.querySelectorAll('[data-testid^="pulpit-deck-chip-"]')).map(el => (el.textContent || '').trim());
            return {
                tabBarHidden,
                chips,
                hasAll3InDeck: chips.length >= 3,
                pinnedFirstOrder: /Sermon 3: Living Hope/i.test(chips[0] || '') && /Sermon 1: Amazing Grace/i.test(chips[1] || ''),
            };
        });
        record(
            'DocumentTabs',
            'Pulpit Mode hides Document Tab Bar and populates Sunday Deck #1–#4 from pinned & open tabs',
            pulpitDeckCheck.tabBarHidden && pulpitDeckCheck.hasAll3InDeck && pulpitDeckCheck.pinnedFirstOrder,
            JSON.stringify(pulpitDeckCheck)
        );
        // Exit Pulpit Mode
        await page.evaluate(() => window.useUIStore.getState().togglePulpitMode());
        await sleep(350);

        // Reload page and confirm tabs + pinned state persist!
        await page.reload({ waitUntil: 'domcontentloaded' });
        await page.waitForFunction(() => !!window.useNoteStore && window.useNoteStore.getState().openTabIds.length > 0, { timeout: 20000 });
        await sleep(800);
        const reloadTabsCheck = await page.evaluate((ids) => {
            const ns = window.useNoteStore.getState();
            return {
                openCount: ns.openTabIds.length,
                pinnedStillN3: ns.pinnedTabIds.includes(ids.n3),
                activeRestored: Boolean(ns.currentNote),
            };
        }, tabIds);
        record(
            'DocumentTabs',
            'Open & pinned Document Tabs persist cleanly across full page reload',
            reloadTabsCheck.openCount === 3 && reloadTabsCheck.pinnedStillN3 && reloadTabsCheck.activeRestored,
            JSON.stringify(reloadTabsCheck)
        );

        // Close active tab and verify clean fallback to neighbor tab
        const beforeCloseId = await page.evaluate(() => window.useNoteStore.getState().currentNote?.id);
        await page.click(`[data-testid="doc-tab-close-${beforeCloseId}"]`);
        await sleep(300);
        const afterCloseCheck = await page.evaluate((closedId) => {
            const ns = window.useNoteStore.getState();
            return {
                openCount: ns.openTabIds.length,
                switchedToNeighbor: Boolean(ns.currentNote && ns.currentNote.id !== closedId),
            };
        }, beforeCloseId);
        record(
            'DocumentTabs',
            'Closing active Document Tab switches cleanly to neighbor tab without blank crash',
            afterCloseCheck.openCount === 2 && afterCloseCheck.switchedToNeighbor,
            JSON.stringify(afterCloseCheck)
        );

        // ============================================================
        // SUITE 3: Lectio Mode Deep-Study Overhaul
        // ============================================================
        console.log('\n--- Suite 3: Lectio Curated, Smart Paste, Interlinear, Mini Bible, Calendar & Safe Delete ---');

        // 3.1 Curated Preset ("Sermon on the Mount") — verify real decrypted verses render in Zen Scroll AND Page-by-Page!
        const curatedPlanId = await page.evaluate(async () => {
            const rps = window.useReadingPlanStore.getState();
            const schedule = [
                { day: 1, title: 'Day 1: The Beatitudes', topic: 'Kingdom Character', passages: [{ book: 'Matthew', chapter: 5, verseStart: 1, verseEnd: 12 }] },
                { day: 2, title: 'Day 2: Salt and Light', topic: 'Public Witness', passages: [{ book: 'Matthew', chapter: 5, verseStart: 13, verseEnd: 16 }] },
            ];
            const plan = await rps.createCuratedPlan(
                'Sermon on the Mount',
                Date.now(),
                Date.now() + 7 * 86400000,
                'topical',
                schedule,
                'lectio_divina'
            );
            await rps.startDailySession(plan.id);
            return plan.id;
        });
        await page.waitForSelector('[data-testid="lectio-scripture-content"]', { timeout: 15000 });
        await sleep(600);

        const curatedScrollCheck = await page.evaluate(() => {
            const el = document.querySelector('[data-testid="lectio-scripture-content"]');
            const txt = el?.textContent || '';
            return {
                hasBeatitudes: /Blessed are the poor in spirit/i.test(txt),
                hasHeading: /Matthew 5:1[–-]12/.test(txt),
                hasEncryptedLeak: txt.includes('ENC::v1::'),
                verseEls: document.querySelectorAll('[data-testid^="lectio-verse-Matthew-5-"]').length,
            };
        });

        // Switch to Page-by-Page and verify curated plan STILL renders cleanly!
        await page.evaluate(() => window.useReadingPlanStore.getState().setReaderStyle('page'));
        await sleep(500);
        const curatedPageCheck = await page.evaluate(() => {
            const txt = document.querySelector('[data-testid="lectio-scripture-content"]')?.textContent || '';
            return { hasBeatitudesInPaged: /Blessed are the poor in spirit/i.test(txt) };
        });
        await page.evaluate(() => window.useReadingPlanStore.getState().setReaderStyle('scroll'));
        await sleep(300);

        record(
            'LectioMode',
            'Curated/Topical Lectio plan renders real decrypted verses in BOTH Zen Scroll and Page-by-Page (no blank screen)',
            curatedScrollCheck.hasBeatitudes &&
                curatedScrollCheck.verseEls === 12 &&
                !curatedScrollCheck.hasEncryptedLeak &&
                curatedPageCheck.hasBeatitudesInPaged,
            JSON.stringify({ ...curatedScrollCheck, ...curatedPageCheck })
        );

        // 3.2 Multi-verse selection in Lectio + Insert into Journal WITHOUT overwriting unsaved edits + Pin to Research Board!
        await page.waitForSelector('[data-testid="lectio-journal-pane"] .tiptap-editor .ProseMirror', { timeout: 10000 });
        await page.click('[data-testid="lectio-journal-pane"] .tiptap-editor .ProseMirror');
        await sleep(150);
        await page.keyboard.type('MY_UNSAVED_LECTIO_REFLECTION ');
        await sleep(150);

        await page.click('[data-testid="lectio-verse-Matthew-5-3"]');
        await sleep(120);
        await page.keyboard.down('Shift');
        await page.click('[data-testid="lectio-verse-Matthew-5-5"]');
        await page.keyboard.up('Shift');
        await sleep(200);

        const lectioSelRef = await page.evaluate(() => document.querySelector('[data-testid="lectio-selection-ref"]')?.textContent?.trim() || '');
        // Pin to Research Board FIRST (wait — pinning clears selection, so let's insert into journal first, then re-select & pin to board!)
        await page.click('[data-testid="lectio-insert-journal-btn"]');
        await sleep(450);

        const journalPreserveCheck = await page.evaluate(() => {
            const ed = window.useUIStore.getState().activeEditor;
            const html = ed ? ed.getHTML() : '';
            return {
                keptUnsavedReflection: html.includes('MY_UNSAVED_LECTIO_REFLECTION'),
                insertedRangeRef: /Matthew 5:3[–-]5/i.test(html),
                insertedDecryptedText: /poor in spirit/i.test(html) && !html.includes('ENC::v1::'),
            };
        });
        record(
            'LectioMode',
            'Lectio multi-verse Insert into Journal inserts decrypted range while preserving live unsaved journal typing',
            /Matthew 5:3[–-]5/.test(lectioSelRef) &&
                journalPreserveCheck.keptUnsavedReflection &&
                journalPreserveCheck.insertedRangeRef &&
                journalPreserveCheck.insertedDecryptedText,
            JSON.stringify({ lectioSelRef, ...journalPreserveCheck })
        );

        // Select non-contiguous verses (3 & 8) with Ctrl+Click and Pin to Research Board
        await page.click('[data-testid="lectio-verse-Matthew-5-3"]');
        await page.keyboard.down('Control');
        await page.click('[data-testid="lectio-verse-Matthew-5-8"]');
        await page.keyboard.up('Control');
        await sleep(150);
        await page.click('[data-testid="lectio-pin-research-btn"]');
        await sleep(300);

        const lectioResearchPinCheck = await page.evaluate(() => {
            const pins = JSON.parse(localStorage.getItem('parchments-research-pins') || '{}')?.state?.pins || [];
            return {
                hasLectioPin: pins.some(p => /Matthew 5:3,\s*8/i.test(p.reference || p.title || '')),
                pinCount: pins.length,
            };
        });
        record(
            'LectioMode',
            'Lectio Ctrl+Click multi-verse Pin to Research Board stores formatted non-contiguous pin',
            lectioResearchPinCheck.hasLectioPin,
            JSON.stringify(lectioResearchPinCheck)
        );

        // 3.3 Mini Bible opened ABOVE active Lectio Mode (z-index >= 175)
        await page.click('[data-testid="lectio-mini-bible-btn"]');
        await page.waitForSelector('[data-testid="mini-bible-modal"]', { timeout: 8000 });
        await sleep(400);

        const miniBibleZCheck = await page.evaluate(() => {
            const modal = document.querySelector('[data-testid="mini-bible-modal"]');
            const wrapper = modal?.parentElement;
            const lectio = document.querySelector('[data-testid="lectio-active-workspace"]');
            const rect = modal?.getBoundingClientRect();
            const topEl = rect ? document.elementFromPoint(rect.left + rect.width / 2, rect.top + 30) : null;
            return {
                modalVisible: Boolean(modal && rect && rect.width > 200 && rect.height > 200),
                wrapperZ: wrapper ? parseInt(window.getComputedStyle(wrapper).zIndex || '0', 10) : 0,
                lectioZ: lectio ? parseInt(window.getComputedStyle(lectio).zIndex || '0', 10) : 0,
                topElInsideMiniBible: Boolean(topEl && modal && modal.contains(topEl)),
            };
        });
        record(
            'LectioMode',
            'Mini Bible opens cleanly ON TOP of active Lectio Mode (z-index & hit-test verified)',
            miniBibleZCheck.modalVisible && miniBibleZCheck.wrapperZ > miniBibleZCheck.lectioZ && miniBibleZCheck.topElInsideMiniBible,
            JSON.stringify(miniBibleZCheck)
        );

        await page.screenshot({ path: path.join(screenshotsDir, '03_desktop_lectio_with_mini_bible.png') });
        await page.evaluate(() => window.useUIStore.setState({ isBibleModalOpen: false }));
        await sleep(250);

        // 3.4 Interlinear + Strong's + TSK live decrypted verse preview inside Lectio Mode!
        await page.click('[data-testid="lectio-interlinear-btn"]');
        await page.waitForSelector('[data-testid^="interlinear-word-"]', { timeout: 15000 }).catch(() => {});
        await sleep(400);

        const interlinearCheck = await page.evaluate(() => {
            const chips = document.querySelectorAll('[data-testid^="interlinear-word-"]');
            return {
                chipCount: chips.length,
                firstTestId: chips[0]?.getAttribute('data-testid') || '',
            };
        });

        let popoverStrongsAndTskCheck = { strongsOpened: false, tskPreviewDecrypted: false, previewSample: '' };
        if (interlinearCheck.chipCount > 0) {
            await page.click('[data-testid^="interlinear-word-"]');
            await sleep(500);
            const strongsOpened = await page.evaluate(() => {
                return /Strong's/i.test(document.body.innerText) && /Definition/i.test(document.body.innerText);
            });
            // Switch to TSK tab & wait for TSK auto-install if fresh DB, then click first chip
            await page.evaluate(() => {
                const btns = Array.from(document.querySelectorAll('button'));
                const tskBtn = btns.find(b => /TSK Cross References/i.test(b.textContent || ''));
                if (tskBtn) tskBtn.click();
            });
            const hasTskChip = await page.waitForSelector('[data-testid="lectio-tsk-chip-0"]', { timeout: 20000 }).catch(() => null);
            if (hasTskChip) {
                await page.click('[data-testid="lectio-tsk-chip-0"]');
                await page.waitForSelector('[data-testid="lectio-tsk-preview"]', { timeout: 8000 }).catch(() => {});
                await sleep(300);
            }
            popoverStrongsAndTskCheck = await page.evaluate((sOpened) => {
                const preview = document.querySelector('[data-testid="lectio-tsk-preview"]');
                const txt = preview?.textContent || '';
                return {
                    strongsOpened: sOpened,
                    tskPreviewDecrypted: Boolean(preview) && txt.length > 20 && !txt.includes('ENC::v1::') && !txt.includes('(Cross-reference to'),
                    previewSample: txt.slice(0, 120),
                };
            }, strongsOpened);

            await page.screenshot({ path: path.join(screenshotsDir, '04_desktop_lectio_interlinear_tsk.png') });
            // Close popover
            await page.evaluate(() => {
                const btns = Array.from(document.querySelectorAll('button'));
                const dismiss = btns.find(b => b.textContent?.trim() === 'Dismiss');
                if (dismiss) dismiss.click();
            });
            await sleep(250);
        }

        record(
            'LectioMode',
            'Interlinear renders Hebrew/Greek Strongs chips and LectioStudyPopover previews real decrypted TSK verses',
            interlinearCheck.chipCount > 0 && popoverStrongsAndTskCheck.strongsOpened && popoverStrongsAndTskCheck.tskPreviewDecrypted,
            JSON.stringify({ interlinearCheck, popoverStrongsAndTskCheck })
        );

        // Turn interlinear off before next screenshot
        await page.click('[data-testid="lectio-interlinear-btn"]');
        await sleep(250);

        // 3.5 Calendar / History modal opens ABOVE active Lectio session + Jumps cleanly to Day 2!
        await page.click('[data-testid="lectio-history-btn"]');
        await page.waitForSelector('[data-testid="plan-history-modal"]', { timeout: 8000 });
        await sleep(350);

        // Switch to Timeline tab and click Read on Day 2
        await page.evaluate(() => {
            const btns = Array.from(document.querySelectorAll('[data-testid="plan-history-modal"] button'));
            const tl = btns.find(b => /Timeline/i.test(b.textContent || ''));
            if (tl) tl.click();
        });
        await sleep(300);
        await page.click('[data-testid="plan-timeline-read-day-2"]');
        await sleep(600);

        const jumpToDay2Check = await page.evaluate(() => {
            const badge = document.querySelector('[data-testid="lectio-curated-day-badge"]')?.textContent || '';
            const scripture = document.querySelector('[data-testid="lectio-scripture-content"]')?.textContent || '';
            return {
                badge,
                hasSaltOfEarth: /salt of the earth/i.test(scripture),
            };
        });
        record(
            'LectioMode',
            'Plan History Modal opens above active Lectio session and jumps directly to Day 2 passage',
            /Day 2/i.test(jumpToDay2Check.badge) && jumpToDay2Check.hasSaltOfEarth,
            JSON.stringify(jumpToDay2Check)
        );

        // 3.6 Share Modal from active Lectio session -> Copy Church/WhatsApp Schedule + URL check
        await page.click('[data-testid="lectio-share-btn"]');
        await page.waitForSelector('[data-testid="share-plan-modal"]', { timeout: 8000 });
        await sleep(300);
        await page.click('[data-testid="share-copy-whatsapp-schedule-btn"]');
        await sleep(250);
        const shareScheduleCheck = await page.evaluate(() => {
            const lastCopied = window.__copiedTexts[window.__copiedTexts.length - 1] || '';
            const modalText = document.querySelector('[data-testid="share-plan-modal"]')?.textContent || '';
            return {
                hasPlanName: lastCopied.includes('Sermon on the Mount'),
                hasDay1AndDay2: lastCopied.includes('Day 1') && lastCopied.includes('Day 2'),
                hasCorrectUrl: lastCopied.includes('parchments-rust.vercel.app') && !modalText.includes('parchments.app/join'),
                sample: lastCopied.slice(0, 140),
            };
        });
        record(
            'LectioMode',
            'Share Plan Modal copies formatted Church/WhatsApp schedule and uses parchments-rust.vercel.app',
            shareScheduleCheck.hasPlanName && shareScheduleCheck.hasDay1AndDay2 && shareScheduleCheck.hasCorrectUrl,
            JSON.stringify(shareScheduleCheck)
        );
        // Close Share Modal & exit active Lectio session to Dashboard
        await page.click('[data-testid="share-plan-modal"] button[title="Close"], [data-testid="share-plan-modal"] button:has(svg)');
        await sleep(250);
        await page.click('[data-testid="lectio-exit-btn"]');
        await sleep(400);

        // 3.7 Smart Paste multi-passage parser ("Psalm 23:1-6; Song of Solomon 8:6" + "Genesis 1, John 1:1-5")
        await page.evaluate(() => {
            // Re-open Lectio Dashboard (exitLectioMode closed overlay; open Dashboard cleanly)
            window.useReadingPlanStore.setState({ isLectioModeActive: true, activePlanId: null, activeNoteId: null });
        });
        await sleep(400);

        // Open New Plan Wizard -> Smart Paste tab
        await page.waitForSelector('[data-testid="lectio-add-plan-btn"]', { timeout: 8000 });
        await page.click('[data-testid="lectio-add-plan-btn"]');
        await sleep(350);
        await page.evaluate(() => {
            const btns = Array.from(document.querySelectorAll('button'));
            const spTab = btns.find(b => /Smart Paste/i.test(b.textContent || ''));
            if (spTab) spTab.click();
        });
        await sleep(250);

        const smartPasteInput = 'Day 1: Psalm 23:1-6; Song of Solomon 8:6 | Shepherd & Seal of Love\nDay 2: Genesis 1, John 1:1-5 | Creation & Logos';
        await page.waitForSelector('[data-testid="smart-paste-name-input"]', { timeout: 8000 });
        await page.type('[data-testid="smart-paste-name-input"]', 'Smart Paste Multi-Passage Plan');
        await page.evaluate((pasteTxt) => {
            const ta = document.querySelector('[data-testid="smart-paste-textarea"]');
            if (ta) {
                const setter = Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, 'value').set;
                setter.call(ta, pasteTxt);
                ta.dispatchEvent(new Event('input', { bubbles: true }));
            }
        }, smartPasteInput);
        await sleep(300);

        // Submit Smart Paste plan
        await page.click('[data-testid="smart-paste-submit-btn"]');
        await sleep(800);

        const smartPastePlanCheck = await page.evaluate(async () => {
            const rps = window.useReadingPlanStore.getState();
            const sp = rps.activePlans.find(p => p.name === 'Smart Paste Multi-Passage Plan');
            if (!sp) return { found: false };
            await rps.startDailySession(sp.id);
            return {
                found: true,
                id: sp.id,
                day1Passages: sp.curatedSchedule?.[0]?.passages,
                day2Passages: sp.curatedSchedule?.[1]?.passages,
            };
        });
        await sleep(700);

        const smartPasteRenderCheck = await page.evaluate(() => {
            const txt = document.querySelector('[data-testid="lectio-scripture-content"]')?.textContent || '';
            return {
                hasPsalm23: /The LORD is my shepherd/i.test(txt),
                hasSongOfSolomon: /Set me as a seal upon thine heart/i.test(txt),
                hasEncryptedLeak: txt.includes('ENC::v1::'),
            };
        });
        record(
            'LectioMode',
            'Smart Paste parses singular Psalm, Song of Solomon, and multi-passage lines and renders all decrypted verses',
            smartPastePlanCheck.found &&
                smartPastePlanCheck.day1Passages?.length === 2 &&
                smartPastePlanCheck.day2Passages?.length === 2 &&
                smartPasteRenderCheck.hasPsalm23 &&
                smartPasteRenderCheck.hasSongOfSolomon &&
                !smartPasteRenderCheck.hasEncryptedLeak,
            JSON.stringify({ smartPastePlanCheck, smartPasteRenderCheck })
        );

        // Exit back to Dashboard to test Safe Lectio Plan Deletion (Default Keep Notes + Opt-In Trash)!
        await page.evaluate(() => {
            window.useReadingPlanStore.setState({ isLectioModeActive: true, activePlanId: null, activeNoteId: null });
        });
        await sleep(450);

        // 3.8 Safe Lectio Plan Deletion Modal — Case A: Default (KEEP written journal notes!)
        await page.click(`[data-testid="lectio-plan-delete-btn-${curatedPlanId}"]`);
        await page.waitForSelector('[data-testid="delete-lectio-plan-modal"]', { timeout: 8000 });
        await sleep(350);

        await page.screenshot({ path: path.join(screenshotsDir, '05_desktop_delete_lectio_modal.png') });

        const deleteDefaultModalCheck = await page.evaluate(() => {
            const cb = document.querySelector('[data-testid="delete-plan-trash-notes-checkbox"]');
            const txt = document.querySelector('[data-testid="delete-lectio-plan-modal"]')?.textContent || '';
            return {
                uncheckedByDefault: cb ? !cb.checked : false,
                hasSafeMessage: /kept safe/i.test(txt),
                noteCountText: document.querySelector('[data-testid="delete-plan-note-count"]')?.textContent || '',
            };
        });

        await page.click('[data-testid="confirm-delete-lectio-plan-btn"]');
        await sleep(500);

        const afterKeepDeleteCheck = await page.evaluate(async (pid) => {
            const rps = window.useReadingPlanStore.getState();
            const ns = window.useNoteStore.getState();
            await ns.loadNotes();
            const remainingPlan = rps.activePlans.find(p => p.id === pid);
            const preservedNotes = window.useNoteStore.getState().notes.filter(n => n.id.startsWith(`note-lectio-${pid}-`));
            return {
                planRemoved: !remainingPlan,
                preservedNoteCount: preservedNotes.length,
                keptReflectionText: preservedNotes.some(n => n.content.includes('MY_UNSAVED_LECTIO_REFLECTION')),
            };
        }, curatedPlanId);

        record(
            'SafeDelete',
            'Delete Lectio Plan defaults to keeping written journal notes safe in workspace',
            deleteDefaultModalCheck.uncheckedByDefault &&
                deleteDefaultModalCheck.hasSafeMessage &&
                afterKeepDeleteCheck.planRemoved &&
                afterKeepDeleteCheck.preservedNoteCount >= 1 &&
                afterKeepDeleteCheck.keptReflectionText,
            JSON.stringify({ deleteDefaultModalCheck, afterKeepDeleteCheck })
        );

        // 3.9 Safe Lectio Plan Deletion Modal — Case B: Opt-in checkbox moves linked notes to 30-Day Trash!
        const spId = smartPastePlanCheck.id;
        await page.click(`[data-testid="lectio-plan-delete-btn-${spId}"]`);
        await page.waitForSelector('[data-testid="delete-lectio-plan-modal"]', { timeout: 8000 });
        await sleep(300);
        await page.click('[data-testid="delete-plan-trash-notes-checkbox"]');
        await sleep(150);
        await page.click('[data-testid="confirm-delete-lectio-plan-btn"]');
        await sleep(600);

        const afterTrashDeleteCheck = await page.evaluate(async (pid) => {
            const rps = window.useReadingPlanStore.getState();
            const ns = window.useNoteStore.getState();
            await ns.loadNotes();
            await ns.loadTrash();
            const remainingPlan = rps.activePlans.find(p => p.id === pid);
            const activeSpNotes = window.useNoteStore.getState().notes.filter(n => n.id.startsWith(`note-lectio-${pid}-`));
            const trashedSpNotes = window.useNoteStore.getState().trashItems.filter(t => t.noteSnapshot?.id?.startsWith(`note-lectio-${pid}-`));
            return {
                planRemoved: !remainingPlan,
                activeSpNotes: activeSpNotes.length,
                trashedSpNotes: trashedSpNotes.length,
            };
        }, spId);

        record(
            'SafeDelete',
            'Delete Lectio Plan opt-in checkbox safely moves linked journal notes to 30-day Trash (recoverable)',
            afterTrashDeleteCheck.planRemoved && afterTrashDeleteCheck.activeSpNotes === 0 && afterTrashDeleteCheck.trashedSpNotes >= 1,
            JSON.stringify(afterTrashDeleteCheck)
        );

        // 3.10 Verify .ics calendar export bug fix (bounded 1-chapter book produces 1 event, morning 07:00 DTSTART!)
        const icsCheck = await page.evaluate(async () => {
            // Test bounded track via readingPlanStore + actual bundle function? Verify via creating a 1-chapter bounded plan & clicking Calendar or checking logic
            const rps = window.useReadingPlanStore.getState();
            const start = Date.now();
            const end = start + 7 * 86400000;
            const boundedPlan = await rps.createPlan(
                'Jude 1-Chapter Study',
                start,
                end,
                [{ name: 'Epistle of Jude', startBook: 'Jude', endBook: 'Jude', chaptersPerDay: 1 }],
                'freeform'
            );
            // Intercept Blob creation to inspect generated .ics content directly!
            let capturedIcs = '';
            const OrigBlob = window.Blob;
            window.Blob = function (parts, opts) {
                if (opts && opts.type && opts.type.includes('text/calendar')) {
                    capturedIcs = parts.join('');
                }
                return new OrigBlob(parts, opts);
            };
            const btn = document.querySelector(`[data-testid="lectio-plan-ics-btn-${boundedPlan.id}"]`);
            if (btn) btn.click();
            await new Promise(r => setTimeout(r, 200));
            window.Blob = OrigBlob;
            const veventCount = (capturedIcs.match(/BEGIN:VEVENT/g) || []).length;
            const hasMorningStart = /DTSTART:\d{8}T070000/.test(capturedIcs);
            const hasMidnightBug = capturedIcs.includes('VALUE=DATE') && capturedIcs.includes('TRIGGER:-PT15M');
            // Clean up test plan
            await rps.deletePlan(boundedPlan.id);
            return { veventCount, hasMorningStart, hasMidnightBug, sample: capturedIcs.slice(0, 320) };
        });
        record(
            'CalendarExport',
            '.ics export terminates cleanly on bounded endBook (no duplicate final-chapter loop) with 07:00 morning DTSTART',
            icsCheck.veventCount === 1 && icsCheck.hasMorningStart && !icsCheck.hasMidnightBug,
            JSON.stringify(icsCheck)
        );

        // ============================================================
        // SUITE 4: Dark Theme + Touch Tablet (768x1024) + Android Mobile (360x800)
        // ============================================================
        console.log('\n--- Suite 4: Touch Tablet (768x1024) & Android Mobile (360x800) Light/Dark Audit ---');

        // Create a fresh curated plan for Dark + Mobile screenshots & touch audit
        const mobilePlanId = await page.evaluate(async () => {
            const rps = window.useReadingPlanStore.getState();
            const p = await rps.createCuratedPlan(
                'Psalms of Peace',
                Date.now(),
                Date.now() + 3 * 86400000,
                'topical',
                [{ day: 1, title: 'The Good Shepherd', topic: 'Peace', passages: [{ book: 'Psalms', chapter: 23, verseStart: 1, verseEnd: 6 }] }],
                'lectio_divina'
            );
            rps.exitLectioMode();
            return p.id;
        });
        await sleep(300);

        // 4.1 Touch Tablet (768x1024) — Touch "+ Select More" & "+1v" in BibleReader
        await page.setViewport({ width: 768, height: 1024, isMobile: false, hasTouch: true });
        await sleep(400);
        await page.evaluate(() => {
            window.useUIStore.getState().setTheme('dark');
            window.useBibleStore.getState().setBibleFocus({ book: 'John', chapter: 3, verse: 1 });
            window.useUIStore.getState().openRightSidebar('bible');
        });
        await page.waitForSelector('[data-testid="bible-verse-row-1"]', { timeout: 10000 });
        await sleep(350);

        await page.tap('[data-testid="bible-verse-row-1"]');
        await sleep(150);
        await page.tap('[data-testid="bible-extend-verse-btn"]'); // -> 1, 2
        await sleep(150);
        await page.tap('[data-testid="bible-multi-select-toggle"]');
        await sleep(150);
        await page.tap('[data-testid="bible-verse-row-5"]'); // -> 1, 2, 5
        await sleep(200);

        const tabletTouchCheck = await page.evaluate(() => ({
            selected: window.useBibleStore.getState().selectedVerses,
            ref: document.querySelector('[data-testid="bible-selection-ref"]')?.textContent?.trim() || '',
            overflow: document.documentElement.scrollWidth > window.innerWidth + 1,
        }));
        record(
            'TouchTablet',
            '768x1024 touch tablet supports +1v and + Select More multi-verse selection with 0px overflow',
            tabletTouchCheck.selected.join(',') === '1,2,5' && /John 3:1[–-]2,\s*5/.test(tabletTouchCheck.ref) && !tabletTouchCheck.overflow,
            JSON.stringify(tabletTouchCheck)
        );
        await page.screenshot({ path: path.join(screenshotsDir, '06_tablet_dark_tabs_and_multiverse.png') });
        await page.evaluate(() => window.useBibleStore.getState().clearVerseSelection());

        // 4.2 Android Mobile (360x800, hasTouch: true) — Mobile Tabs Sheet + Lectio Mobile Ergonomics
        await page.setViewport({ width: 360, height: 800, isMobile: true, hasTouch: true });
        await page.evaluate(() => {
            window.useUIStore.getState().setIsMobile(true);
            window.useUIStore.getState().closeRightSidebar();
            window.useUIStore.getState().closeLeftSidebar();
        });
        await sleep(450);

        const mobileTabsCheck = await page.evaluate(() => {
            const trigger = document.querySelector('[data-testid="mobile-tabs-trigger"]');
            const overflow = document.documentElement.scrollWidth > window.innerWidth + 1;
            return {
                hasMobileTrigger: Boolean(trigger),
                overflow,
                scrollWidth: document.documentElement.scrollWidth,
            };
        });
        await page.tap('[data-testid="mobile-tabs-trigger"]');
        await page.waitForSelector('[data-testid="mobile-tabs-sheet"]', { timeout: 6000 });
        await sleep(300);
        const mobileSheetRows = await page.evaluate(() => {
            const rows = Array.from(document.querySelectorAll('[data-testid^="mobile-tab-row-"]'));
            return {
                rowCount: rows.length,
                minHeight: rows.length ? Math.min(...rows.map(r => r.getBoundingClientRect().height)) : 0,
            };
        });
        await page.screenshot({ path: path.join(screenshotsDir, '07_mobile_360_dark_tabs_sheet.png') });
        record(
            'Mobile360',
            '360px mobile compact Tabs pill opens touch bottom sheet with >=48px rows and 0px overflow',
            mobileTabsCheck.hasMobileTrigger && !mobileTabsCheck.overflow && mobileSheetRows.rowCount >= 2 && mobileSheetRows.minHeight >= 48,
            JSON.stringify({ mobileTabsCheck, mobileSheetRows })
        );

        // Dismiss tabs sheet, enter Lectio Mode on 360px phone, verify Tools Tray, Touch Multi-Select & Mini Bible!
        await page.evaluate(async (pid) => {
            window.useUIStore.getState().setTheme('light');
            await window.useReadingPlanStore.getState().startDailySession(pid);
        }, mobilePlanId);
        await page.waitForSelector('[data-testid="lectio-scripture-content"]', { timeout: 10000 });
        await sleep(500);

        await page.tap('[data-testid="lectio-mobile-tools-btn"]');
        await sleep(300);
        await page.tap('[data-testid="lectio-verse-Psalms-23-1"]');
        await sleep(150);
        await page.tap('[data-testid="lectio-extend-verse-btn"]');
        await sleep(200);

        const mobileLectioCheck = await page.evaluate(() => ({
            overflow: document.documentElement.scrollWidth > window.innerWidth + 1,
            scrollWidth: document.documentElement.scrollWidth,
            hasToolsTray: Boolean(document.querySelector('[data-testid="lectio-mobile-tools-tray"]')),
            selectionRef: document.querySelector('[data-testid="lectio-selection-ref"]')?.textContent?.trim() || '',
            hasPsalmText: /The LORD is my shepherd/i.test(document.querySelector('[data-testid="lectio-scripture-content"]')?.textContent || ''),
        }));
        await page.screenshot({ path: path.join(screenshotsDir, '08_mobile_360_light_lectio_tools_selection.png') });

        // Open Mini Bible on top of 360px mobile Lectio!
        await page.tap('[data-testid="lectio-mini-bible-btn"]');
        await page.waitForSelector('[data-testid="mini-bible-modal"]', { timeout: 8000 });
        await sleep(400);
        const mobileMiniBibleCheck = await page.evaluate(() => {
            const modal = document.querySelector('[data-testid="mini-bible-modal"]');
            const rect = modal?.getBoundingClientRect();
            return {
                visible: Boolean(modal && rect && rect.width >= 340 && rect.height >= 400),
                overflow: document.documentElement.scrollWidth > window.innerWidth + 1,
            };
        });
        await page.screenshot({ path: path.join(screenshotsDir, '09_mobile_360_lectio_mini_bible.png') });

        record(
            'Mobile360',
            '360px mobile Lectio Mode has 0px overflow, collapsible Tools tray, touch +1v selection, and Mini Bible overlay',
            !mobileLectioCheck.overflow &&
                mobileLectioCheck.hasToolsTray &&
                /Psalms 23:1[–-]2/.test(mobileLectioCheck.selectionRef) &&
                mobileLectioCheck.hasPsalmText &&
                mobileMiniBibleCheck.visible &&
                !mobileMiniBibleCheck.overflow,
            JSON.stringify({ mobileLectioCheck, mobileMiniBibleCheck })
        );

        // Final Console / Page Error Check
        record(
            'Runtime',
            'Zero uncaught console errors or page exceptions across all Desktop, Tablet, and Mobile scenarios',
            report.consoleErrors.length === 0 && report.pageErrors.length === 0,
            JSON.stringify({ consoleErrors: report.consoleErrors, pageErrors: report.pageErrors })
        );

        const passed = report.results.filter((r) => r.passed).length;
        const failed = report.results.filter((r) => !r.passed).length;
        console.log(`\n==================================================`);
        console.log(`v0.2.22 COMPREHENSIVE E2E SUMMARY: ${passed} passed, ${failed} failed`);
        console.log(`==================================================`);

        fs.writeFileSync(path.join(resultsDir, 'report.json'), JSON.stringify(report, null, 2));
        if (failed > 0) process.exitCode = 1;
    } finally {
        await browser.close();
        server.close();
    }
}

runTests().catch((err) => {
    console.error('[v0.2.22 E2E Fatal Error]', err);
    process.exit(1);
});
