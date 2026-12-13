import { ChannelIcon, kindName } from "@/components/alerts/ChannelIcon";

const marks = {
  telegram: "/channels/telegram.svg",
  discord: "/channels/discord.svg",
} as const;
const channels = ["telegram", "slack", "discord", "email", "webhook"] as const;

export function AlertChannels({ label }: { label?: string }) {
  return (
    <div className="lp-channel-row">
      {label && <span className="t-meta">{label}</span>}
      <ul className="lp-channels" aria-label="Alert channels" role="list">
        {channels.map(kind => (
          <li key={kind}>
            {kind === "telegram" || kind === "discord"
              ? <img src={marks[kind]} alt="" />
              : (kind === "email" || kind === "webhook") && <ChannelIcon kind={kind} />}
            {kindName[kind]}
          </li>
        ))}
      </ul>
    </div>
  );
}
