type DiscordEmbed = {
  title?: string;
  description?: string;
  color?: number;
  fields?: Array<{ name: string; value: string; inline?: boolean }>;
};

export async function postHouseMessage(options: {
  content?: string;
  embeds?: DiscordEmbed[];
  mentionEveryone?: boolean;
  mentionUserIds?: string[];
}) {
  const token = process.env.DISCORD_TOKEN?.trim();
  const channelId = process.env.DISCORD_REMINDER_CHANNEL_ID?.trim();
  if (!token || !channelId) return false;

  const mentionUserIds = (options.mentionUserIds ?? []).filter(Boolean);

  const response = await fetch(
    `https://discord.com/api/v10/channels/${channelId}/messages`,
    {
      method: "POST",
      headers: {
        Authorization: `Bot ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        content: options.content,
        embeds: options.embeds,
        allowed_mentions: {
          parse: options.mentionEveryone ? ["everyone"] : [],
          users: mentionUserIds,
        },
      }),
    },
  );

  if (!response.ok) {
    const body = await response.text();
    console.error(`Discord post failed (${response.status}): ${body}`);
    return false;
  }

  return true;
}
