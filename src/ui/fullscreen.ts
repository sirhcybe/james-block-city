/**
 * Phone landscape fullscreen helpers and icon-only toggle button (spec 014).
 * Pure helper functions accept minimal DOM/Window/Screen shapes so they can be unit-tested in Node.
 */

export interface FullscreenElementLike {
  requestFullscreen?: (opts?: { navigationUI?: 'hide' | 'show' | 'auto' }) => Promise<void>;
  webkitRequestFullscreen?: () => Promise<void> | void;
}

export interface FullscreenDocLike {
  fullscreenEnabled?: boolean;
  webkitFullscreenEnabled?: boolean;
  fullscreenElement?: Element | null;
  webkitFullscreenElement?: Element | null;
  documentElement?: FullscreenElementLike;
  exitFullscreen?: () => Promise<void>;
  webkitExitFullscreen?: () => Promise<void> | void;
}

export interface OrientationScreenLike {
  orientation?: {
    lock?: (orientation: 'landscape') => Promise<void>;
  };
}

export interface TouchWindowLike {
  matchMedia?: (query: string) => { matches: boolean };
  navigator?: { maxTouchPoints?: number };
}

export type FullscreenPlacement = 'top-left' | 'top-right' | 'hud-right' | 'hidden';

export function isFullscreenSupported(doc: FullscreenDocLike | null | undefined): boolean {
  if (!doc) return false;
  const el = doc.documentElement;
  if (!el) return false;
  const enabled = doc.fullscreenEnabled ?? doc.webkitFullscreenEnabled;
  if (enabled === false) return false;
  return (
    typeof el.requestFullscreen === 'function' || typeof el.webkitRequestFullscreen === 'function'
  );
}

export function isFullscreen(doc: FullscreenDocLike | null | undefined): boolean {
  if (!doc) return false;
  return Boolean(doc.fullscreenElement || doc.webkitFullscreenElement);
}

export function isTouchDevice(win: TouchWindowLike | null | undefined): boolean {
  if (!win) return false;
  if (win.matchMedia?.('(pointer: coarse)').matches) return true;
  return (win.navigator?.maxTouchPoints ?? 0) > 0;
}

export async function enterFullscreen(
  doc: FullscreenDocLike | null | undefined = typeof document !== 'undefined' ? document : null,
  scr: OrientationScreenLike | null | undefined = typeof screen !== 'undefined'
    ? (screen as OrientationScreenLike)
    : null,
): Promise<boolean> {
  if (!isFullscreenSupported(doc)) return false;
  const el = doc!.documentElement!;
  let ok = false;
  try {
    if (typeof el.requestFullscreen === 'function') {
      await el.requestFullscreen({ navigationUI: 'hide' });
      ok = true;
    } else if (typeof el.webkitRequestFullscreen === 'function') {
      await el.webkitRequestFullscreen();
      ok = true;
    }
  } catch {
    // Blocked by platform/browser (e.g., iOS Safari or non-gesture call); ignore silently.
  }
  try {
    await scr?.orientation?.lock?.('landscape');
  } catch {
    // Orientation lock is unsupported or disallowed outside fullscreen on some browsers.
  }
  return ok;
}

export async function exitFullscreen(
  doc: FullscreenDocLike | null | undefined = typeof document !== 'undefined' ? document : null,
): Promise<void> {
  if (!isFullscreen(doc)) return;
  try {
    if (typeof doc?.exitFullscreen === 'function') await doc.exitFullscreen();
    else if (typeof doc?.webkitExitFullscreen === 'function') await doc.webkitExitFullscreen();
  } catch {
    // Already exited or disallowed.
  }
}

export async function toggleFullscreen(
  doc: FullscreenDocLike | null | undefined = typeof document !== 'undefined' ? document : null,
  scr: OrientationScreenLike | null | undefined = typeof screen !== 'undefined'
    ? (screen as OrientationScreenLike)
    : null,
): Promise<void> {
  if (isFullscreen(doc)) await exitFullscreen(doc);
  else await enterFullscreen(doc, scr);
}

/** Auto-enter fullscreen + landscape lock on touch devices from inside a user gesture (Play tap). */
export function enterFullscreenIfTouch(
  doc: FullscreenDocLike | null | undefined = typeof document !== 'undefined' ? document : null,
  win: TouchWindowLike | null | undefined = typeof window !== 'undefined' ? window : null,
  scr: OrientationScreenLike | null | undefined = typeof screen !== 'undefined'
    ? (screen as OrientationScreenLike)
    : null,
): Promise<boolean> {
  if (!isTouchDevice(win) || isFullscreen(doc)) return Promise.resolve(false);
  return enterFullscreen(doc, scr);
}

const EXPAND_SVG = `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="#2B2D42" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>
</svg>`;

const SHRINK_SVG = `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="#2B2D42" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/>
</svg>`;

class FullscreenButton {
  private el: HTMLButtonElement | null = null;
  private pill: HTMLSpanElement | null = null;
  private placement: FullscreenPlacement = 'top-left';

  mount(): void {
    if (this.el || typeof document === 'undefined') return;
    if (!isFullscreenSupported(document)) return;

    const btn = document.createElement('button');
    btn.id = 'jbc-fs-btn';
    btn.type = 'button';
    btn.setAttribute('aria-label', 'Full screen');
    Object.assign(btn.style, {
      position: 'fixed',
      zIndex: '30',
      width: '64px',
      height: '64px',
      padding: '0',
      border: 'none',
      background: 'transparent',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      cursor: 'pointer',
      touchAction: 'manipulation',
      WebkitTapHighlightColor: 'transparent',
      transition: 'opacity 160ms ease, transform 120ms ease',
    });

    const pill = document.createElement('span');
    Object.assign(pill.style, {
      width: '38px',
      height: '38px',
      borderRadius: '12px',
      background: 'rgba(255, 253, 245, 0.92)',
      border: '3px solid #2B2D42',
      boxShadow: '0 3px 0 rgba(43, 45, 66, 0.35)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      pointerEvents: 'none',
    });
    btn.appendChild(pill);

    btn.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      btn.style.transform = 'scale(0.92)';
    });
    const release = () => {
      btn.style.transform = 'scale(1)';
    };
    btn.addEventListener('pointerup', (e) => {
      e.stopPropagation();
      release();
    });
    btn.addEventListener('pointercancel', release);
    btn.addEventListener('pointerleave', release);
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      void toggleFullscreen();
    });

    document.body.appendChild(btn);
    this.el = btn;
    this.pill = pill;
    this.applyPlacement();
    this.sync();

    const onChange = () => this.sync();
    document.addEventListener('fullscreenchange', onChange);
    document.addEventListener('webkitfullscreenchange', onChange);
  }

  setPlacement(p: FullscreenPlacement): void {
    this.placement = p;
    this.applyPlacement();
  }

  private applyPlacement(): void {
    const el = this.el;
    if (!el) return;
    el.style.top = '';
    el.style.right = '';
    el.style.bottom = '';
    el.style.left = '';
    if (this.placement === 'hidden') {
      el.style.display = 'none';
      return;
    }
    el.style.display = 'flex';
    if (this.placement === 'top-left') {
      el.style.top = 'max(4px, env(safe-area-inset-top))';
      el.style.left = 'max(4px, env(safe-area-inset-left))';
    } else if (this.placement === 'top-right') {
      el.style.top = 'max(4px, env(safe-area-inset-top))';
      el.style.right = 'max(4px, env(safe-area-inset-right))';
    } else if (this.placement === 'hud-right') {
      el.style.top = 'calc(max(6px, env(safe-area-inset-top)) + 16.5dvh)';
      el.style.right = 'max(2px, env(safe-area-inset-right))';
    }
  }

  private sync(): void {
    if (!this.el || !this.pill) return;
    const active = isFullscreen(document);
    this.pill.innerHTML = active ? SHRINK_SVG : EXPAND_SVG;
    this.el.setAttribute('aria-label', active ? 'Exit full screen' : 'Full screen');
    this.el.style.opacity = active ? '0.52' : '0.88';
  }
}

export const fullscreenButton = new FullscreenButton();
