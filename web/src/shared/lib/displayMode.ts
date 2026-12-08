/** iPhone/iPod, or an iPad that reports itself as a Mac. */
export function isIOSDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  if (/iPad|iPhone|iPod/.test(navigator.userAgent)) return true;
  // iPadOS asks for the desktop site by default and reports itself as a Mac
  return navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
}
