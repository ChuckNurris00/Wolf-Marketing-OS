/* eslint-disable @typescript-eslint/no-explicit-any */
/** Zeilen aus Supabase-Abfragen (Schema wird in der DB durchgesetzt). */
export type Row = Record<string, any>;
export type PageProps = { params: Promise<Record<string, string>>; searchParams: Promise<Record<string, string | undefined>> };
