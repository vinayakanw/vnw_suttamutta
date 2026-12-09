// The sign-in / sign-up screens sit inside the white window of the torn-newspaper artwork (assets/images/auth-frame.jpg).
// The window rectangle was measured from the image itself (largest fully clean white area), as fractions of the image size.
export const AUTH_FRAME = { imageW: 569, imageH: 1130, x: 0.095, y: 0.175, w: 0.805, h: 0.670 } as const;

export interface Rect { x: number; y: number; w: number; h: number }
export interface FrameSpec { imageW: number; imageH: number; x: number; y: number; w: number; h: number }

/**
 * Where the artwork's window lands when the complete frame is fitted to `screenW x screenH`.
 * Returns null if the screen aspect ratio is too extreme or the window too small; callers then use a plain white page.
 */
export function coverRect(frame: FrameSpec, screenW: number, screenH: number, inset = 0.015): Rect | null {
  if (screenW <= 0 || screenH <= 0) return null;
  const imgAspect = frame.imageW / frame.imageH;
  const screenAspect = screenW / screenH;
  if (Math.max(screenAspect / imgAspect, imgAspect / screenAspect) > 1.65) return null;
  const padX = frame.w * screenW * inset, padY = frame.h * screenH * inset;
  const r = { x: frame.x * screenW + padX, y: frame.y * screenH + padY, w: frame.w * screenW - 2 * padX, h: frame.h * screenH - 2 * padY };
  return r.w >= 210 && r.h >= 200 ? r : null;
}
