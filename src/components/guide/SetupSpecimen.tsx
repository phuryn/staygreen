import { AddAppFields } from "@/components/AddAppFields";
import { SuggestedChecksView } from "@/components/SuggestedChecksView";

export const SAMPLE_APP_NAME = "Larkspur";
export const SAMPLE_APP_HOST = "larkspur.example";
export const SAMPLE_HEALTH_ADDRESS = `${SAMPLE_APP_HOST}/health`;

export function SetupSpecimen({ id }: { id: "add-app" | "suggestions" }) {
  const origin = `https://${SAMPLE_APP_HOST}`;
  return (
    <div className="panel">
      {id === "add-app"
        ? <AddAppFields name={SAMPLE_APP_NAME} url={origin} />
        : <SuggestedChecksView s={{
          address: origin, reached: true, accent: null, icon: null, supabase: null,
          ssl: { kind: "ssl", host: SAMPLE_APP_HOST, ok: true, expiresAt: "2027-02-13T12:00:00Z", daysLeft: 62 },
          http: [
            { kind: "http", url: origin, name: "Website", root: true, ok: true, status: 200, ms: 96, ticked: true },
            { kind: "http", url: `https://${SAMPLE_HEALTH_ADDRESS}`, name: "Health route", root: false, ok: true, status: 200, ms: 114, ticked: true },
          ],
        }} />}
    </div>
  );
}
