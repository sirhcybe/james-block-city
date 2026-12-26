/**
 * Compact DOM caption pill for spoken lines (spec 014).
 * Supplements icons, arrows, and voice so the game stays fully playable with sound off.
 * Pure `CaptionController` logic works in Node for unit testing; `captionBar` mounts in the browser.
 */

export type SpeakerRole =
  | 'narrator'
  | 'copChief'
  | 'fireChief'
  | 'foreman'
  | 'robber'
  | 'mayor'
  | 'shopkeeper'
  | 'townsperson'
  | 'pastor'
  | 'animal';

export interface CaptionPayload {
  id: string;
  text: string;
  role: SpeakerRole;
  /** Estimated display duration in ms when audio end events are unavailable (e.g. muted). */
  estMs?: number;
}

export interface CaptionState {
  visible: boolean;
  id: string;
  text: string;
  role: SpeakerRole;
}

/** Generous reading-time estimate so muted players can read each line comfortably. */
export function estimateCaptionMs(text: string): number {
  const words = text.trim() ? text.trim().split(/\s+/).length : 0;
  return Math.min(7500, Math.max(2000, words * 330 + 900));
}

export const RELEASE_GRACE_MS = 1000;

export class CaptionController {
  private enabled = true;
  private state: CaptionState = { visible: false, id: '', text: '', role: 'narrator' };
  private timer: ReturnType<typeof setTimeout> | null = null;
  private listeners = new Set<(s: CaptionState) => void>();

  get current(): CaptionState {
    return { ...this.state };
  }

  get isEnabled(): boolean {
    return this.enabled;
  }

  subscribe(fn: (s: CaptionState) => void): () => void {
    this.listeners.add(fn);
    fn(this.current);
    return () => this.listeners.delete(fn);
  }

  private emit(): void {
    const snap = this.current;
    for (const fn of this.listeners) fn(snap);
  }

  private clearTimer(): void {
    if (this.timer !== null) {
      clearTimeout(this.timer);
      this.timer = null;
    }
  }

  setEnabled(on: boolean): void {
    this.enabled = on;
    if (!on) this.hide();
  }

  show(payload: CaptionPayload): void {
    if (!this.enabled || !payload.text.trim()) return;
    this.clearTimer();
    this.state = { visible: true, id: payload.id, text: payload.text, role: payload.role };
    this.emit();
    const wait = payload.estMs ?? estimateCaptionMs(payload.text);
    this.timer = setTimeout(() => this.hide(), wait);
  }

  /** Keep caption up while real audio is actively playing (with a safety cap). */
  hold(id: string, maxMs = 15000): void {
    if (!this.state.visible || this.state.id !== id) return;
    this.clearTimer();
    this.timer = setTimeout(() => this.hide(), maxMs);
  }

  /** Hide shortly after the spoken audio ends. */
  release(id: string, graceMs = RELEASE_GRACE_MS): void {
    if (!this.state.visible || this.state.id !== id) return;
    this.clearTimer();
    this.timer = setTimeout(() => this.hide(), graceMs);
  }

  hide(): void {
    this.clearTimer();
    if (!this.state.visible) return;
    this.state = { ...this.state, visible: false };
    this.emit();
  }
}

const ROLE_META: Record<SpeakerRole, { bg: string; glyph: string }> = {
  narrator: {
    bg: '#3FB8E0',
    glyph: `<path d="M5 10v4h3l4 3V7L8 10H5z" fill="#fff"/><path d="M15 9.2a3.8 3.8 0 010 5.6M17.3 6.9a7 7 0 010 10.2" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round"/>`,
  },
  copChief: {
    bg: '#2F6FDE',
    glyph: `<path d="M12 3l2.6 5.3 5.9.8-4.3 4.1 1 5.8L12 16.3 6.8 19l1-5.8L3.5 9.1l5.9-.8z" fill="#FFD23F" stroke="#2B2D42" stroke-width="1.3" stroke-linejoin="round"/>`,
  },
  fireChief: {
    bg: '#E63946',
    glyph: `<path d="M12 3.5c2.2 2.8 5 5.4 5 9a5 5 0 11-10 0c0-2 1-3.8 2.4-5.2.1 1.4.8 2.3 1.7 2.6-.3-2.3.1-4.5.9-6.4z" fill="#FFD23F" stroke="#2B2D42" stroke-width="1.2" stroke-linejoin="round"/>`,
  },
  foreman: {
    bg: '#F4A261',
    glyph: `<path d="M5 14a7 7 0 0114 0v1H5v-1z" fill="#FFD23F" stroke="#2B2D42" stroke-width="1.4" stroke-linejoin="round"/><rect x="3.5" y="14.5" width="17" height="3" rx="1.5" fill="#2B2D42"/>`,
  },
  robber: {
    bg: '#5B4B8A',
    glyph: `<rect x="4" y="9" width="16" height="6" rx="3" fill="#2B2D42"/><circle cx="9" cy="12" r="1.6" fill="#fff"/><circle cx="15" cy="12" r="1.6" fill="#fff"/>`,
  },
  mayor: {
    bg: '#7A59D1',
    glyph: `<path d="M5 17h14v2H5zM6 17l1-9h10l1 9z" fill="#FFD23F" stroke="#2B2D42" stroke-width="1.3" stroke-linejoin="round"/><rect x="4" y="14" width="16" height="2" rx="1" fill="#E63946"/>`,
  },
  shopkeeper: {
    bg: '#2A9D8F',
    glyph: `<rect x="5" y="9" width="14" height="10" rx="2" fill="#FFFDF5" stroke="#2B2D42" stroke-width="1.4"/><path d="M8.5 9V7.5a3.5 3.5 0 017 0V9" fill="none" stroke="#2B2D42" stroke-width="1.6" stroke-linecap="round"/>`,
  },
  townsperson: {
    bg: '#52B788',
    glyph: `<circle cx="12" cy="9" r="3.4" fill="#FFFDF5" stroke="#2B2D42" stroke-width="1.3"/><path d="M6 18.5a6 6 0 0112 0" fill="#FFFDF5" stroke="#2B2D42" stroke-width="1.3" stroke-linecap="round"/>`,
  },
  pastor: {
    bg: '#6C757D',
    glyph: `<path d="M12 4v15M7.5 9h9" stroke="#FFD23F" stroke-width="3" stroke-linecap="round"/>`,
  },
  animal: {
    bg: '#FF8FAB',
    glyph: `<circle cx="8" cy="8.5" r="2" fill="#2B2D42"/><circle cx="16" cy="8.5" r="2" fill="#2B2D42"/><circle cx="6.2" cy="12" r="1.7" fill="#2B2D42"/><circle cx="17.8" cy="12" r="1.7" fill="#2B2D42"/><ellipse cx="12" cy="15" rx="4.2" ry="3.4" fill="#2B2D42"/>`,
  },
};

export class CaptionBar {
  readonly controller = new CaptionController();
  private root: HTMLDivElement | null = null;
  private badge: HTMLSpanElement | null = null;
  private label: HTMLSpanElement | null = null;

  mount(): void {
    if (this.root || typeof document === 'undefined') return;
    const root = document.createElement('div');
    root.id = 'jbc-caption';
    root.setAttribute('role', 'status');
    root.setAttribute('aria-live', 'polite');
    Object.assign(root.style, {
      position: 'fixed',
      left: '50%',
      bottom: 'max(10px, env(safe-area-inset-bottom))',
      transform: 'translate(-50%, 8px)',
      maxWidth: 'min(64vw, 700px)',
      display: 'flex',
      alignItems: 'center',
      gap: '9px',
      padding: '6px 14px 6px 8px',
      borderRadius: '18px',
      background: 'rgba(255, 253, 245, 0.94)',
      border: '3px solid #2B2D42',
      boxShadow: '0 4px 0 rgba(43, 45, 66, 0.28)',
      color: '#2B2D42',
      fontFamily: 'system-ui, -apple-system, sans-serif',
      fontWeight: '700',
      fontSize: 'clamp(12px, 1.65vw, 18px)',
      lineHeight: '1.2',
      textAlign: 'left',
      pointerEvents: 'none',
      zIndex: '25',
      opacity: '0',
      transition: 'opacity 160ms ease, transform 160ms ease',
      boxSizing: 'border-box',
    });

    const badge = document.createElement('span');
    Object.assign(badge.style, {
      flex: '0 0 auto',
      width: '28px',
      height: '28px',
      borderRadius: '50%',
      border: '2.5px solid #2B2D42',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      boxSizing: 'border-box',
    });

    const label = document.createElement('span');
    Object.assign(label.style, {
      display: '-webkit-box',
      WebkitLineClamp: '3',
      WebkitBoxOrient: 'vertical',
      overflow: 'hidden',
    });

    root.appendChild(badge);
    root.appendChild(label);
    document.body.appendChild(root);

    this.root = root;
    this.badge = badge;
    this.label = label;

    this.controller.subscribe((s) => this.render(s));
  }

  private render(s: CaptionState): void {
    if (!this.root || !this.badge || !this.label) return;
    if (!s.visible) {
      this.root.style.opacity = '0';
      this.root.style.transform = 'translate(-50%, 8px)';
      return;
    }
    const meta = ROLE_META[s.role] ?? ROLE_META.narrator;
    this.badge.style.background = meta.bg;
    this.badge.innerHTML = `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">${meta.glyph}</svg>`;
    this.label.textContent = s.text;
    this.root.style.opacity = '1';
    this.root.style.transform = 'translate(-50%, 0)';
  }
}

export const captionBar = new CaptionBar();
