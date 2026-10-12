// Short share links: nycfreeguide.com/go/<key>.
// Vercel's free (Hobby) analytics doesn't show UTM data, but it does list every page path,
// so each /go/<key> row in the Pages panel = visits from that channel.
// Each link then forwards to the home page with full UTM tags, for paid analytics or other tools later.
export const SHARE_LINKS: Record<string, { source: string; medium: string; label: string }> = {
  tiktok: { source: "tiktok", medium: "bio", label: "TikTok bio" },
  instagram: { source: "instagram", medium: "bio", label: "Instagram bio" },
  "ig-story": { source: "instagram", medium: "story", label: "Instagram story link sticker" },
  facebook: { source: "facebook", medium: "social", label: "Facebook posts" },
  reddit: { source: "reddit", medium: "social", label: "Reddit posts" },
  newsletter: { source: "newsletter", medium: "email", label: "Weekly newsletter" },
  qr: { source: "qr", medium: "print", label: "QR codes on flyers / stickers" },
};

export const utmUrl = (key: string, campaign = "launch") => {
  const l = SHARE_LINKS[key];
  return `/?utm_source=${l.source}&utm_medium=${l.medium}&utm_campaign=${campaign}`;
};
