// Running speed constant: 4 m/s
export const RUNNING_SPEED = 4;

/**
 * Calculate running time from leg length (in milliseconds)
 * @param legLength - Length in meters
 * @returns Running time in milliseconds
 */
export function calculateRunningTime(legLength?: number): number {
  if (!legLength || legLength === 0) return 0;
  return (legLength / RUNNING_SPEED) * 1000; // Convert to milliseconds
}

/**
 * Format time in short format (MM:SS)
 * @param ms - Time in milliseconds
 * @returns Formatted time string
 */
export function formatTimeShort(ms: number): string {
  const totalSeconds = Math.floor(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${seconds.toString().padStart(2, "0")}`;
}

/**
 * Format time with centiseconds (MM:SS.CS)
 * @param ms - Time in milliseconds
 * @returns Formatted time string
 */
export function formatTime(ms: number): string {
  const totalSeconds = Math.floor(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  const centiseconds = Math.floor((ms % 1000) / 10);
  return `${minutes.toString().padStart(2, "0")}:${seconds.toString().padStart(2, "0")}.${centiseconds
    .toString()
    .padStart(2, "0")}`;
}
