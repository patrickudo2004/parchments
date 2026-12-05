/**
 * Parchments Sanctuary Theme System (6 Curated Light & Dark Themes).
 * Applies CSS custom property palettes cleanly via body[data-theme] + .dark class
 * so every screen, sidebar, modal, dialog, Lectio, Pulpit, and Scripture Atlas stays unified.
 */
export type SanctuaryThemeId = 'linen' | 'paper' | 'sepia' | 'cosmic' | 'midnight' | 'oled';

export interface SanctuaryThemeDef {
    id: SanctuaryThemeId;
    name: string;
    subtitle: string;
    mode: 'light' | 'dark';
    bgHex: string;
    surfaceHex: string;
    accentHex: string;
    borderHex: string;
}

export const SANCTUARY_THEMES: SanctuaryThemeDef[] = [
    {
        id: 'linen',
        name: 'Linen Parchment',
        subtitle: 'Warm signature ivory & antique gold',
        mode: 'light',
        bgHex: '#FBFBF4',
        surfaceHex: '#FFFFFF',
        accentHex: '#C5A059',
        borderHex: '#E8E8D9',
    },
    {
        id: 'paper',
        name: 'Crisp Paper',
        subtitle: 'Pure editorial white & cool slate',
        mode: 'light',
        bgHex: '#F8FAFC',
        surfaceHex: '#FFFFFF',
        accentHex: '#B68A3E',
        borderHex: '#E2E8F0',
    },
    {
        id: 'sepia',
        name: 'Warm Sepia',
        subtitle: 'Aged vellum for low-glare reading',
        mode: 'light',
        bgHex: '#F4ECDC',
        surfaceHex: '#FAF4E8',
        accentHex: '#A67226',
        borderHex: '#DFD2B8',
    },
    {
        id: 'cosmic',
        name: 'Cosmic Navy',
        subtitle: 'Deep obsidian blue & starlight gold',
        mode: 'dark',
        bgHex: '#090D18',
        surfaceHex: '#11182A',
        accentHex: '#E0B45A',
        borderHex: '#222F4C',
    },
    {
        id: 'midnight',
        name: 'Midnight Charcoal',
        subtitle: 'Classic warm charcoal studio',
        mode: 'dark',
        bgHex: '#121212',
        surfaceHex: '#1A1A1A',
        accentHex: '#C5A059',
        borderHex: '#2C2C2C',
    },
    {
        id: 'oled',
        name: 'True Black (OLED)',
        subtitle: 'Pure pitch black for dark rooms & OLED',
        mode: 'dark',
        bgHex: '#000000',
        surfaceHex: '#0B0B0D',
        accentHex: '#D8AE5E',
        borderHex: '#1F1F24',
    },
];

export function getSanctuaryTheme(id?: string | null): SanctuaryThemeDef {
    return SANCTUARY_THEMES.find((t) => t.id === id) || SANCTUARY_THEMES[0];
}

export function isDarkSanctuaryTheme(id?: string | null): boolean {
    return getSanctuaryTheme(id).mode === 'dark';
}

export function applySanctuaryTheme(id: SanctuaryThemeId): void {
    if (typeof document === 'undefined') return;
    const def = getSanctuaryTheme(id);
    document.body.dataset.theme = def.id;
    document.documentElement.dataset.theme = def.id;
    if (def.mode === 'dark') {
        document.body.classList.add('dark');
        document.documentElement.classList.add('dark');
    } else {
        document.body.classList.remove('dark');
        document.documentElement.classList.remove('dark');
    }
}
