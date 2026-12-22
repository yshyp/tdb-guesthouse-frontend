/**
 * Shared class names, so every input, button and panel looks and behaves the same.
 * Plain strings (not components) keep the markup readable and add no runtime cost.
 */
export const ui = {
  pageTitle: 'text-2xl font-semibold tracking-tight text-slate-900',
  sectionTitle: 'text-base font-semibold text-slate-900',
  panel: 'rounded-lg border border-slate-200 bg-white',
  label: 'mb-1.5 block text-sm font-medium text-slate-800',
  hint: 'mt-1.5 text-sm text-slate-600',
  error: 'mt-1.5 flex items-start gap-1.5 text-sm font-medium text-red-700',
  input:
    'block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-slate-900 shadow-xs ' +
    'hover:border-slate-400 focus-visible:border-brand-600 aria-invalid:border-red-600 aria-invalid:bg-red-50/40',
  buttonPrimary:
    'inline-flex items-center justify-center gap-2 rounded-md bg-brand-700 px-4 py-2.5 font-semibold text-white ' +
    'shadow-xs hover:bg-brand-800 disabled:cursor-not-allowed disabled:opacity-60',
  buttonSecondary:
    'inline-flex items-center justify-center gap-2 rounded-md border border-slate-300 bg-white px-3 py-2 ' +
    'text-sm font-medium text-slate-800 shadow-xs hover:bg-slate-50',
  buttonDanger:
    'inline-flex items-center justify-center gap-2 rounded-md border border-red-300 bg-white px-3 py-2 ' +
    'text-sm font-medium text-red-700 shadow-xs hover:bg-red-50',
  badge: 'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold',
} as const
