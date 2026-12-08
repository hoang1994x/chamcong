const SOUND_STORAGE_KEY = 'dk_notification_sound_enabled';

let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!sharedAudioCtx) {
        sharedAudioCtx = new AudioCtx();
    }
    if (sharedAudioCtx.state === 'suspended') {
        sharedAudioCtx.resume().catch(() => {});
    }
    return sharedAudioCtx;
}

export function isNotificationSoundEnabled(): boolean {
    try {
        const raw = localStorage.getItem(SOUND_STORAGE_KEY);
        if (raw === null) return true;
        return raw === 'true';
    } catch {
        return true;
    }
}

export function setNotificationSoundEnabled(enabled: boolean): void {
    try {
        localStorage.setItem(SOUND_STORAGE_KEY, String(enabled));
    } catch {}
}

/**
 * Phát âm báo thông báo thanh thoát bằng Web Audio API (không phụ thuộc file âm thanh rời)
 * Giai điệu: Hai nốt chuông trong trẻo (E5 -> B5)
 */
export function playNotificationSound(force = false): void {
    if (!force && !isNotificationSoundEnabled()) return;

    try {
        const ctx = getAudioContext();
        if (!ctx) return;

        const now = ctx.currentTime;

        // Nốt 1: E5 (659.25 Hz)
        const osc1 = ctx.createOscillator();
        const gain1 = ctx.createGain();
        osc1.type = 'sine';
        osc1.frequency.setValueAtTime(659.25, now);
        gain1.gain.setValueAtTime(0.001, now);
        gain1.gain.exponentialRampToValueAtTime(0.18, now + 0.02);
        gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
        osc1.connect(gain1);
        gain1.connect(ctx.destination);
        osc1.start(now);
        osc1.stop(now + 0.23);

        // Nốt 2: B5 (987.77 Hz)
        const osc2 = ctx.createOscillator();
        const gain2 = ctx.createGain();
        osc2.type = 'sine';
        osc2.frequency.setValueAtTime(987.77, now + 0.11);
        gain2.gain.setValueAtTime(0.001, now + 0.11);
        gain2.gain.exponentialRampToValueAtTime(0.22, now + 0.13);
        gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
        osc2.connect(gain2);
        gain2.connect(ctx.destination);
        osc2.start(now + 0.11);
        osc2.stop(now + 0.5);
    } catch (err) {
        // Trình duyệt có thể chặn autoplay nếu người dùng chưa tương tác trang
        console.debug('[NotificationSound] Web Audio skipped:', err);
    }
}

/**
 * Hiển thị thông báo Desktop (Browser Notification API) khi tab đang ẩn
 */
export function showDesktopNotification(
    title: string,
    body: string,
    endpoint?: string,
): void {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    if (window.Notification.permission !== 'granted') return;

    try {
        const notif = new window.Notification(title, {
            body,
            icon: '/favicon.ico',
            silent: true, // Âm thanh đã do Web Audio API đảm nhiệm
        });
        notif.onclick = () => {
            window.focus();
            if (endpoint) {
                window.location.href = endpoint;
            }
            notif.close();
        };
    } catch {}
}

export async function requestDesktopNotificationPermission(): Promise<NotificationPermission | 'unsupported'> {
    if (typeof window === 'undefined' || !('Notification' in window)) {
        return 'unsupported';
    }
    if (window.Notification.permission === 'default') {
        try {
            return await window.Notification.requestPermission();
        } catch {
            return 'denied';
        }
    }
    return window.Notification.permission;
}
