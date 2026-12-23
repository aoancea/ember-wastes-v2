// Full screen, in the browser and in the Windows app (where desktop/preload.cjs provides window.desktop).
interface Desktop { full(): Promise<boolean>; setFull(on: boolean): void; onFull(f: (on: boolean) => void): void; quit(): void }
export const desktop: Desktop | undefined = (window as any).desktop; let on = false; const subs = new Set<(on: boolean) => void>();
const set = (v: boolean) => { on = v; subs.forEach(f => f(v)); };
export const isFull = () => on;
/** calls f on every change until the returned function is called */ export const onFull = (f: (on: boolean) => void) => { subs.add(f); return () => { subs.delete(f); }; };
export function setFull(v: boolean) {
  if (desktop) desktop.setFull(v);
  else if (v) document.documentElement.requestFullscreen({ navigationUI: 'hide' }).then(() => (navigator as any).keyboard?.lock?.(['Escape'])).catch(() => set(!!document.fullscreenElement)); // the lock lets Esc open the game's menu
  else if (document.fullscreenElement) document.exitFullscreen();
}
if (desktop) { desktop.onFull(set); desktop.full().then(set); } else document.addEventListener('fullscreenchange', () => set(!!document.fullscreenElement));
// Alt+Enter everywhere. F11 only in the app, because browsers have their own.
addEventListener('keydown', e => { if ((e.altKey && e.code === 'Enter') || (desktop && e.code === 'F11')) { e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) setFull(!on); } }, true);
