import React, { useEffect } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { MainLayout } from '@/components/layout/MainLayout';
import { EditorContainer } from '@/components/editor/EditorContainer';
import { seedBibleData } from '@/lib/db/bibleSeed';
import { popoutService } from '@/lib/utils/popoutService';
import { BibleReader } from '@/components/bible/BibleReader';
import { LexiconSidebar } from '@/components/bible/LexiconSidebar';
import { ResearchSidebar } from '@/components/bible/ResearchSidebar';
import { MiniCompanionLayout } from '@/components/mini/MiniCompanionLayout';
import { SettingsModal } from '@/components/layout/SettingsModal';
import { applySanctuaryTheme } from '@/lib/theme/sanctuaryThemes';
import { useUIStore } from '@/stores/uiStore';

import { JoinHandler } from '@/components/sync/JoinHandler';
import { useSpaceSync } from '@/hooks/useSpaceSync';
import { useVersionCheck } from '@/hooks/useVersionCheck';
import { LandingPage } from '@/components/marketing/LandingPage';
import { FeaturesPage } from '@/components/marketing/FeaturesPage';
import { UserGuide } from '@/components/marketing/UserGuide';
import { PrivacyPolicy } from '@/components/marketing/PrivacyPolicy';
import { TermsOfService } from '@/components/marketing/TermsOfService';
import { AccessibilityStatement } from '@/components/marketing/AccessibilityStatement';
import { ReleasesPage } from '@/components/marketing/ReleasesPage';
import { useNoteStore } from '@/stores/noteStore';
import { useSyncStore } from '@/stores/syncStore';
import { Capacitor } from '@capacitor/core';
import { storagePersistence } from '@/lib/utils/storagePersistence';
import { Analytics } from '@vercel/analytics/react';

const App: React.FC = () => {
    useSpaceSync();
    useVersionCheck();

    useEffect(() => {
        storagePersistence.requestPersistence().catch(err => console.error('Failed to request storage persistence:', err));
        seedBibleData().catch(err => console.error('Failed to seed Bible data:', err));
        
        // Initialize local folder reconnection, E2EE sync identity, and initial DB notes/folders
        useSyncStore.getState().initializeIdentity().catch(err => console.error('Failed to init sync identity:', err));
        const { loadNotes, loadFolders, loadTrash, initStorageFoundation } = useNoteStore.getState();
        initStorageFoundation().catch(err => console.error('Failed to init local folder:', err));
        loadNotes().catch(err => console.error('Failed to load notes:', err));
        loadFolders().catch(err => console.error('Failed to load folders:', err));
        loadTrash().catch(err => console.error('Failed to load trash:', err));
    }, []);

    const isNativeApp = !!(window as any).__TAURI_INTERNALS__ || !!(window as any).__TAURI__ || Capacitor.isNativePlatform();
    const isPopout = popoutService.isPopout();
    const popoutType = popoutService.getPopoutType();
    const isSettingsModalOpen = useUIStore((s) => s.isSettingsModalOpen);
    const toggleSettingsModal = useUIStore((s) => s.toggleSettingsModal);

    // Initialize theme & Mini Mode state cleanly inside an effect (never mutating store during render)
    useEffect(() => {
        if (isPopout && popoutType === 'mini') {
            const uiState = useUIStore.getState();
            applySanctuaryTheme(uiState.themeVariant || (uiState.theme === 'dark' ? 'midnight' : 'linen'));
            if (!uiState.isMiniMode || uiState.isMobile) {
                useUIStore.setState({ isMiniMode: true, isMobile: false });
            }
        }
    }, [isPopout, popoutType]);

    if (isPopout) {
        if (popoutType === 'mini') {
            return (
                <>
                    <MiniCompanionLayout isPopoutWindow={true} />
                    <SettingsModal isOpen={isSettingsModalOpen} onClose={() => toggleSettingsModal()} />
                </>
            );
        }
        return (
            <div className="h-screen bg-light-background dark:bg-dark-background text-light-text-primary dark:text-dark-text-primary">
                {popoutType === 'bible' && <BibleReader isIndependent={true} />}
                {popoutType === 'lexicon' && <LexiconSidebar isIndependent={true} />}
                {popoutType === 'pins' && <ResearchSidebar isIndependent={true} />}
            </div>
        );
    }

    return (
        <>
            {!isNativeApp && typeof window !== 'undefined' && window.location.hostname.includes('vercel.app') && <Analytics />}
            <Routes>
            <Route path="/" element={
                isNativeApp ? <Navigate to="/app" replace /> : <LandingPage />
            } />
            <Route path="/app/*" element={
                <MainLayout>
                    <EditorContainer />
                </MainLayout>
            } />
            <Route path="/features" element={<FeaturesPage />} />
            <Route path="/guide" element={<UserGuide />} />
            <Route path="/privacy" element={<PrivacyPolicy />} />
            <Route path="/terms" element={<TermsOfService />} />
            <Route path="/accessibility" element={<AccessibilityStatement />} />
            <Route path="/releases" element={<ReleasesPage />} />
            <Route path="/join/*" element={<JoinHandler />} />
            <Route path="*" element={
                <div className="p-8 font-mono text-xs">
                    <h1 className="text-red-500 font-bold mb-4">No Route Matched</h1>
                    <p>Pathname: {window.location.pathname}</p>
                    <p>Search: {window.location.search}</p>
                    <p>Hash: {window.location.hash}</p>
                    <button
                        onClick={() => window.location.href = '/'}
                        className="mt-4 px-4 py-2 bg-primary text-white rounded"
                    >
                        Go Home
                    </button>
                </div>
            } />
        </Routes>
        </>
    );
};

export default App;
