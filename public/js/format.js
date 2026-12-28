// Times as text.
const two = (n) => String(n).padStart(2, '0');

// 25:00, counting the second that is running, so that 00:00 only shows at the very end
export function clockText(ms) {
  const s = Math.ceil(ms / 1000);
  return `${two(Math.floor(s / 60))}:${two(s % 60)}`;
}
export const hourText = (at) => new Date(at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
export function agoText(ms) {
  const m = Math.floor(ms / 60e3), h = Math.floor(m / 60);
  return m < 1 ? 'just now' : h < 1 ? `${m} min ago` : `${h} h ago`;
}
