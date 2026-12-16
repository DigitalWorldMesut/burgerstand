// Screen edges on the iPhone home-screen app.
// Like the Festkasse, the page no longer asks for viewport-fit=cover: with it, iOS showed the app only down to
// the status bar height above the bottom edge (an empty strip below). Without it iOS may report no safe areas
// although the status bar and the home bar lie over the page; then their usual size is reserved instead.

function measure() {
  const probe = document.createElement('div');
  probe.style.cssText =
    'position:fixed;visibility:hidden;pointer-events:none;padding-top:env(safe-area-inset-top);padding-bottom:env(safe-area-inset-bottom)';
  document.body.appendChild(probe);
  const cs = getComputedStyle(probe);
  const top = parseFloat(cs.paddingTop) || 0;
  const bottom = parseFloat(cs.paddingBottom) || 0;
  probe.remove();
  const standalone = (navigator as Navigator & { standalone?: boolean }).standalone === true;
  return { top, bottom, standalone };
}

export function fitScreenEdges() {
  const { top, bottom, standalone } = measure();
  const root = document.documentElement;
  const h = Math.max(screen.width, screen.height);
  const portrait = window.matchMedia('(orientation: portrait)').matches;
  const fullScreen = standalone && portrait && window.innerHeight >= h - 1;
  if (fullScreen && top === 0) root.style.setProperty('--safe-top', `${h >= 926 ? 59 : h >= 852 ? 54 : h >= 812 ? 47 : 20}px`);
  else root.style.removeProperty('--safe-top');
  if (fullScreen && bottom === 0 && h >= 812) root.style.setProperty('--safe-bottom', '34px');
  else root.style.removeProperty('--safe-bottom');
}

/** One line for checking the iPhone screen from a screenshot (shown small at the end of the list). */
export function screenInfo(): string {
  const { top, bottom, standalone } = measure();
  const st = getComputedStyle(document.documentElement);
  const extra = [st.getPropertyValue('--safe-top'), st.getPropertyValue('--safe-bottom')].filter(Boolean).join('/');
  return `Bildschirm ${screen.width}×${screen.height} · Seite ${window.innerWidth}×${window.innerHeight} · Rand ${top}/${bottom}${extra ? ` (+${extra})` : ''} · App ${standalone ? 'ja' : 'nein'}`;
}
