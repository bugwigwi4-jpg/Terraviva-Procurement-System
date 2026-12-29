export type Maintenance = { enabled: boolean; message?: string | null; until?: string | null };

export const formatUntil = (iso: string) =>
  new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Africa/Dar_es_Salaam' }).format(new Date(iso));
