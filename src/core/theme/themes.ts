export interface ThemeColors {
  canvas: string;
  surface: string;
  surfaceHover: string;
  surfaceActive: string;
  input: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  borderSubtle: string;
  borderProminent: string;
  accent: string;
  accentContrast: string;
  accentHighlight: string;
  badgeBg: string;
  badgeText: string;
  methodGet: string;
  methodPost: string;
  methodPut: string;
  methodDelete: string;
  methodPatch: string;
}

export interface ThemeDefinition {
  id: string;
  name: string;
  label: string;
  type: 'dark' | 'light';
  previewColor: string;
  accentColor: string;
  colors: ThemeColors;
}

export const THEME_CATALOG: Record<string, ThemeDefinition> = {
  'putman-dark': {
    id: 'putman-dark',
    name: 'Putman Dark',
    label: 'Putman Dark (Default)',
    type: 'dark',
    previewColor: '#121214',
    accentColor: '#FF6C37',
    colors: {
      canvas: '#0b0b0d',
      surface: '#131316',
      surfaceHover: '#1a1a1e',
      surfaceActive: '#232328',
      input: '#18181c',
      textPrimary: '#ececef',
      textSecondary: '#a1a1aa',
      textMuted: '#63636e',
      borderSubtle: 'transparent',
      borderProminent: 'transparent',
      accent: '#FF6C37',
      accentContrast: '#ffffff',
      accentHighlight: '#FF6C37',
      badgeBg: '#232328',
      badgeText: '#ececef',
      methodGet: '#10b981',
      methodPost: '#f59e0b',
      methodPut: '#0ea5e9',
      methodDelete: '#ef4444',
      methodPatch: '#a855f7',
    },
  },

  dracula: {
    id: 'dracula',
    name: 'Dracula',
    label: 'Dracula Official',
    type: 'dark',
    previewColor: '#282a36',
    accentColor: '#FF6C37',
    colors: {
      canvas: '#1e1f29',
      surface: '#282a36',
      surfaceHover: '#343746',
      surfaceActive: '#44475a',
      input: '#23242f',
      textPrimary: '#f8f8f2',
      textSecondary: '#c3c6dc',
      textMuted: '#6272a4',
      borderSubtle: 'transparent',
      borderProminent: 'transparent',
      accent: '#FF6C37',
      accentContrast: '#ffffff',
      accentHighlight: '#FF6C37',
      badgeBg: '#44475a',
      badgeText: '#f8f8f2',
      methodGet: '#50fa7b',
      methodPost: '#ffb86c',
      methodPut: '#8be9fd',
      methodDelete: '#ff5555',
      methodPatch: '#bd93f9',
    },
  },

  panda: {
    id: 'panda',
    name: 'Panda Syntax',
    label: 'Panda Syntax',
    type: 'dark',
    previewColor: '#292a2b',
    accentColor: '#FF6C37',
    colors: {
      canvas: '#1f2021',
      surface: '#292a2b',
      surfaceHover: '#303133',
      surfaceActive: '#3b3d40',
      input: '#242526',
      textPrimary: '#e6e6e6',
      textSecondary: '#b4b7bf',
      textMuted: '#676b79',
      borderSubtle: 'transparent',
      borderProminent: 'transparent',
      accent: '#FF6C37',
      accentContrast: '#ffffff',
      accentHighlight: '#FF6C37',
      badgeBg: '#3b3d40',
      badgeText: '#e6e6e6',
      methodGet: '#19f9d8',
      methodPost: '#ffb86c',
      methodPut: '#6fc1ff',
      methodDelete: '#ff2c6d',
      methodPatch: '#b084eb',
    },
  },

  'tokyo-night': {
    id: 'tokyo-night',
    name: 'Tokyo Night',
    label: 'Tokyo Night Storm',
    type: 'dark',
    previewColor: '#24283b',
    accentColor: '#FF6C37',
    colors: {
      canvas: '#16161e',
      surface: '#1f2335',
      surfaceHover: '#292e42',
      surfaceActive: '#3b4261',
      input: '#1a1b26',
      textPrimary: '#c0caf5',
      textSecondary: '#a9b1d6',
      textMuted: '#565f89',
      borderSubtle: 'transparent',
      borderProminent: 'transparent',
      accent: '#FF6C37',
      accentContrast: '#ffffff',
      accentHighlight: '#FF6C37',
      badgeBg: '#292e42',
      badgeText: '#c0caf5',
      methodGet: '#9ece6a',
      methodPost: '#e0af68',
      methodPut: '#7dcfff',
      methodDelete: '#f7768e',
      methodPatch: '#bb9af7',
    },
  },

  'monokai-pro': {
    id: 'monokai-pro',
    name: 'Monokai Pro',
    label: 'Monokai Pro Filter',
    type: 'dark',
    previewColor: '#2d2a2e',
    accentColor: '#FF6C37',
    colors: {
      canvas: '#19181a',
      surface: '#221f22',
      surfaceHover: '#2d2a2e',
      surfaceActive: '#403e41',
      input: '#1d1b1e',
      textPrimary: '#fcfcfa',
      textSecondary: '#c1c0c0',
      textMuted: '#727072',
      borderSubtle: 'transparent',
      borderProminent: 'transparent',
      accent: '#FF6C37',
      accentContrast: '#ffffff',
      accentHighlight: '#FF6C37',
      badgeBg: '#3a373a',
      badgeText: '#fcfcfa',
      methodGet: '#a9dc76',
      methodPost: '#fc9867',
      methodPut: '#78dce8',
      methodDelete: '#ff6188',
      methodPatch: '#ab9df2',
    },
  },

  'orion-n5': {
    id: 'orion-n5',
    name: 'Orion N5',
    label: 'Orion N5 (Aerospace Telemetry)',
    type: 'dark',
    previewColor: '#1B1D1B',
    accentColor: '#FF6432',
    colors: {
      canvas: '#141514',
      surface: '#1B1D1B',
      surfaceHover: '#232623',
      surfaceActive: '#2B302B',
      input: '#111211',
      textPrimary: '#E9EFEA',
      textSecondary: '#8EA193',
      textMuted: '#5A655D',
      borderSubtle: 'transparent',
      borderProminent: 'transparent',
      accent: '#FF6432',
      accentContrast: '#131413',
      accentHighlight: '#FF6432',
      badgeBg: 'rgba(203, 226, 209, 0.14)',
      badgeText: '#CBE2D1',
      methodGet: '#CBE2D1',
      methodPost: '#FF6432',
      methodPut: '#84D2C5',
      methodDelete: '#FF4733',
      methodPatch: '#E2C290',
    },
  },

  'clean-light': {
    id: 'clean-light',
    name: 'Clean Light',
    label: 'Modern Clean Light',
    type: 'light',
    previewColor: '#ffffff',
    accentColor: '#FF6C37',
    colors: {
      canvas: '#f5f6f8',
      surface: '#ffffff',
      surfaceHover: '#f2f3f6',
      surfaceActive: '#e8eaef',
      input: '#f2f3f6',
      textPrimary: '#111827',
      textSecondary: '#4b5563',
      textMuted: '#8b93a1',
      borderSubtle: 'transparent',
      borderProminent: 'transparent',
      accent: '#FF6C37',
      accentContrast: '#ffffff',
      accentHighlight: '#FF6C37',
      badgeBg: '#eceef2',
      badgeText: '#111827',
      methodGet: '#059669',
      methodPost: '#d97706',
      methodPut: '#0284c7',
      methodDelete: '#dc2626',
      methodPatch: '#7c3aed',
    },
  },
};

export const DEFAULT_THEME_ID = 'putman-dark';
