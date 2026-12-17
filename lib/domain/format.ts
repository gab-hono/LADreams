// Les horaires sont en heure locale de l'aéroport (sans fuseau) : l'heure est lue directement dans la chaîne.
export function formatTime(localDateTime: string): string {
  return localDateTime.slice(11, 16);
}

export function formatDate(localDateTime: string): string {
  return new Intl.DateTimeFormat("fr-FR", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" })
    .format(new Date(`${localDateTime.slice(0, 19)}Z`));
}

export function formatDuration(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest === 0 ? `${hours} h` : `${hours} h ${String(rest).padStart(2, "0")}`;
}

// Horodatage d'une opération (stocké en UTC), affiché à l'heure de l'agence
export function formatDateTime(date: Date): string {
  return new Intl.DateTimeFormat("fr-FR", { dateStyle: "short", timeStyle: "medium", timeZone: "Europe/Paris" }).format(date);
}
