export interface ThemePreset {
  id: string;
  name: string;
  description: string;
  bgPage: string;
  bgCard: string;
  bgSurface: string;
  textPrimary: string;
  textSecondary: string;
  accentGradient: string;
  accentSolid: string;
  accentSoft: string;
  glowShadow: string;
  fontStyle: string;
  hex: string;
  isLight?: boolean;
}

export const THEME_PRESETS: Record<string, ThemePreset> = {
  ember: {
    id: 'ember',
    name: 'Saffron Ember',
    description: 'Warm Desi BBQ, Karahi & Biryani palette with glowing saffron',
    bgPage: 'bg-[#120d0a]',
    bgCard: 'bg-[#1d1510]/95 border-amber-500/20',
    bgSurface: 'bg-[#281d16]',
    textPrimary: 'text-amber-50',
    textSecondary: 'text-amber-200/70',
    accentGradient: 'from-amber-500 via-orange-500 to-rose-500',
    accentSolid: 'bg-amber-500 hover:bg-amber-400 text-stone-950',
    accentSoft: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
    glowShadow: 'shadow-[0_0_30px_rgba(245,158,11,0.2)]',
    fontStyle: 'font-display',
    hex: '#f59e0b',
  },
  espresso: {
    id: 'espresso',
    name: 'Velvet Cream',
    description: 'Artisan Café & Bakery with warm cream & espresso copper',
    bgPage: 'bg-[#faf6f0]',
    bgCard: 'bg-white border-stone-200/90 shadow-sm',
    bgSurface: 'bg-[#f3ece2]',
    textPrimary: 'text-stone-900',
    textSecondary: 'text-stone-600',
    accentGradient: 'from-stone-800 via-amber-800 to-amber-700',
    accentSolid: 'bg-stone-900 hover:bg-stone-800 text-amber-50',
    accentSoft: 'bg-amber-900/10 text-amber-900 border-amber-900/20',
    glowShadow: 'shadow-[0_10px_30px_rgba(120,53,15,0.12)]',
    fontStyle: 'font-display',
    hex: '#78350f',
    isLight: true,
  },
  neonwok: {
    id: 'neonwok',
    name: 'Cyber Jade',
    description: 'Modern Burger & Pan-Asian kitchen with electric jade glow',
    bgPage: 'bg-[#070b12]',
    bgCard: 'bg-[#0f1724]/95 border-emerald-400/20',
    bgSurface: 'bg-[#162133]',
    textPrimary: 'text-slate-50',
    textSecondary: 'text-slate-400',
    accentGradient: 'from-emerald-400 via-teal-400 to-cyan-400',
    accentSolid: 'bg-emerald-400 hover:bg-emerald-300 text-slate-950',
    accentSoft: 'bg-emerald-400/15 text-emerald-300 border-emerald-400/30',
    glowShadow: 'shadow-[0_0_30px_rgba(52,211,153,0.18)]',
    fontStyle: 'font-tech',
    hex: '#34d399',
  },
  royal: {
    id: 'royal',
    name: 'Royal Sapphire',
    description: 'Crisp modern bistro & fine dining aesthetic',
    bgPage: 'bg-[#090d16]',
    bgCard: 'bg-[#111827]/95 border-indigo-400/20',
    bgSurface: 'bg-[#1e293b]',
    textPrimary: 'text-white',
    textSecondary: 'text-slate-300',
    accentGradient: 'from-indigo-500 via-violet-500 to-fuchsia-500',
    accentSolid: 'bg-indigo-500 hover:bg-indigo-400 text-white',
    accentSoft: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30',
    glowShadow: 'shadow-[0_0_30px_rgba(99,102,241,0.22)]',
    fontStyle: 'font-tech',
    hex: '#6366f1',
  },
};
