import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

/** An http(s) URL for payment info like "venmo.com/u/nik", or null for handles like "@nik". */
function paymentUrl(info: string): string | null {
  if (/\s/.test(info)) return null;
  try {
    const url = new URL(/^https?:\/\//i.test(info) ? info : `https://${info}`);
    return (url.protocol === "https:" || url.protocol === "http:") && url.hostname.includes(".")
      ? url.href
      : null;
  } catch {
    return null;
  }
}

export function BuyInCard({
  buyIn,
  leagueSize,
  paymentInfo,
  commissionerName,
}: {
  buyIn: number;
  leagueSize: number;
  paymentInfo: string | null;
  commissionerName: string;
}) {
  const url = paymentInfo ? paymentUrl(paymentInfo) : null;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Monthly buy-in</CardTitle>
        <CardDescription>
          Pay {commissionerName} directly each month. Dimes only tracks who has paid.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <dl className="grid grid-cols-3 gap-4">
          {[
            { label: "BUY-IN", value: `$${buyIn}` },
            { label: "POT", value: `$${buyIn * leagueSize}` },
            { label: "BUDGET", value: `$${buyIn}` },
          ].map((item) => (
            <div key={item.label}>
              <dt className="font-pixel text-[0.5625rem] text-muted-foreground">{item.label}</dt>
              <dd className="mt-2 text-led text-lg tabular-nums">{item.value}</dd>
            </div>
          ))}
        </dl>
        <p className="text-sm">
          <span className="text-muted-foreground">How to pay: </span>
          {!paymentInfo ? (
            <span className="text-muted-foreground">Ask {commissionerName}.</span>
          ) : url ? (
            <a href={url} target="_blank" rel="noopener noreferrer" className="text-neon-cyan underline underline-offset-4 hover:text-white">
              {paymentInfo}
            </a>
          ) : (
            <span className="font-medium">{paymentInfo}</span>
          )}
        </p>
      </CardContent>
    </Card>
  );
}
