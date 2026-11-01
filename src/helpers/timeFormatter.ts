export const formatDurationHHMM = (totalMinutes: number): string => {
  if (!totalMinutes || isNaN(totalMinutes)) return '00:00';

  const hours = Math.floor(totalMinutes / 60);
  const minutes = Math.floor(totalMinutes % 60);

  const hh = String(hours).padStart(2, '0');
  const mm = String(minutes).padStart(2, '0');

  return `${hh}:${mm}`;
};