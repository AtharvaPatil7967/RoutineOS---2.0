// Synthetic civil clock values only. No Date conversion or host timezone.
export function demoSleep(index: number) {
  const nightMinutes = 420 + (index % 4) * 18;
  const napMinutes = index % 4 === 1 ? 48 : 0;
  const bed = 1380 + (index % 2) * 30;
  const time = (total: number) =>
    [Math.floor(total / 60) % 24, total % 60]
      .map((n) => String(n).padStart(2, "0"))
      .join(":");
  return {
    bedtime: time(bed),
    wakeTime: time(bed + nightMinutes),
    sleepNight: nightMinutes / 60,
    sleepAfternoon: napMinutes / 60,
    totalSleep: (nightMinutes + napMinutes) / 60,
  };
}
