"use client";

/**
 * A time in the viewer's own time zone and locale. The server renders it in its
 * zone first, so the text can differ on hydration; that's expected.
 */
export function LocalTime({ iso }: { iso: string }) {
  return (
    <time dateTime={iso} suppressHydrationWarning>
      {new Date(iso).toLocaleString(undefined, { weekday: "long", hour: "numeric", minute: "2-digit" })}
    </time>
  );
}
