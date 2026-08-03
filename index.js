// ╔══════════════════════════════════════════════════════════════════════════════╗
// ║          ULTIMATE DISCORD LOGGER BOT — src/index.js                        ║
// ║          discord.js v14 + MongoDB | Śledzi WSZYSTKO                        ║
// ╚══════════════════════════════════════════════════════════════════════════════╝

const {
  Client, GatewayIntentBits, Partials, EmbedBuilder, ChannelType,
} = require("discord.js");
const config  = require("./config");
const db      = require("./db/database");
const { handleInteraction } = require("./commands/index");

// ════════════════════════════════════════════════════════════════════════════════
//  KLIENT
// ════════════════════════════════════════════════════════════════════════════════
const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildModeration,
    GatewayIntentBits.GuildEmojisAndStickers,
    GatewayIntentBits.GuildIntegrations,
    GatewayIntentBits.GuildWebhooks,
    GatewayIntentBits.GuildInvites,
    GatewayIntentBits.GuildVoiceStates,
    GatewayIntentBits.GuildPresences,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.GuildMessageReactions,
    GatewayIntentBits.GuildMessageTyping,
    GatewayIntentBits.DirectMessages,
    GatewayIntentBits.DirectMessageReactions,
    GatewayIntentBits.DirectMessageTyping,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildScheduledEvents,
    GatewayIntentBits.AutoModerationConfiguration,
    GatewayIntentBits.AutoModerationExecution,
  ],
  partials: [
    Partials.Message, Partials.Channel, Partials.GuildMember,
    Partials.User, Partials.Reaction, Partials.GuildScheduledEvent,
    Partials.ThreadMember,
  ],
});

// ════════════════════════════════════════════════════════════════════════════════
//  HELPERY
// ════════════════════════════════════════════════════════════════════════════════

// Wysyła embed na kanał logów ORAZ zapisuje do bazy
async function log(guild, embed, dbPayload) {
  // 1. Discord embed
  try {
    const ch = await guild.channels.fetch(config.logChannelId).catch(() => null);
    if (ch) await ch.send({ embeds: [embed] });
  } catch (e) {
    console.error("[Logger] Błąd wysyłania:", e.message);
  }
  // 2. MongoDB
  if (dbPayload) {
    await db.saveLog({
      guildId:   guild.id,
      guildName: guild.name,
      ...dbPayload,
    });
  }
}

function buildEmbed({ color, title, description, fields = [], thumbnail, image } = {}) {
  const e = new EmbedBuilder()
    .setColor(color ?? config.colors.default)
    .setTitle(title ?? "")
    .setTimestamp();
  if (description) e.setDescription(description);
  if (fields.length)
    e.addFields(fields.map(f => ({ ...f, value: String(f.value ?? "").slice(0, 1024) || "—" })));
  if (thumbnail) e.setThumbnail(thumbnail);
  if (image)     e.setImage(image);
  if (config.footer.text) e.setFooter({ text: config.footer.text });
  return e;
}

const fUser  = (u)    => u ? `<@${u.id}> \`${u.tag ?? u.username}\` (ID: \`${u.id}\`)` : "_nieznany_";
const fDate  = (d)    => d ? `<t:${Math.floor((d instanceof Date ? d : new Date(d)).getTime() / 1000)}:F>` : "_brak_";
const trunc  = (t, n = 1024) => !t ? "_brak_" : (t.length > n ? t.slice(0, n - 3) + "..." : t);
const bool   = (v)    => v ? "TAK" : "NIE";
const dif    = (a, b) => `\`${a ?? "—"}\` → \`${b ?? "—"}\``;
const chName = (ch)   => ch ? `\`${ch.name}\`` : "_brak_";

function ignore({ userId, channelId, isBot } = {}) {
  if (config.filters.ignoreBots && isBot) return true;
  if (userId    && config.filters.ignoredUsers.includes(userId))    return true;
  if (channelId && config.filters.ignoredChannels.includes(channelId)) return true;
  return false;
}

const CHTYPES = {
  [ChannelType.GuildText]:          "💬 Tekstowy",
  [ChannelType.GuildVoice]:         "🔊 Głosowy",
  [ChannelType.GuildCategory]:      "📁 Kategoria",
  [ChannelType.GuildAnnouncement]:  "📢 Ogłoszenia",
  [ChannelType.GuildStageVoice]:    "🎙️ Stage",
  [ChannelType.GuildForum]:         "📋 Forum",
  [ChannelType.GuildMedia]:         "🖼️ Media",
  [ChannelType.PublicThread]:       "🧵 Wątek publiczny",
  [ChannelType.PrivateThread]:      "🔒 Wątek prywatny",
  [ChannelType.AnnouncementThread]: "📢 Wątek ogłoszeniowy",
};

// ════════════════════════════════════════════════════════════════════════════════
//  GOTOWOŚĆ
// ════════════════════════════════════════════════════════════════════════════════
client.once("ready", () => {
  console.log(`\n╔════════════════════════════════════════════════╗`);
  console.log(`║  ✅ Zalogowano jako: ${client.user.tag}`);
  console.log(`║  📋 Kanał logów:    ${config.logChannelId}`);
  console.log(`║  🗄️  MongoDB:        połączono`);
  console.log(`║  🔍 Tryb:           WSZYSTKIE EVENTY`);
  console.log(`╚════════════════════════════════════════════════╝\n`);
  client.user.setPresence({ activities: [{ name: "👁️ Obserwuję serwer" }], status: "online" });
});

// ════════════════════════════════════════════════════════════════════════════════
//  KOMENDY SLASH
// ════════════════════════════════════════════════════════════════════════════════
client.on("interactionCreate", handleInteraction);

// ════════════════════════════════════════════════════════════════════════════════
//  1. WIADOMOŚCI
// ════════════════════════════════════════════════════════════════════════════════

client.on("messageDelete", async (msg) => {
  if (!config.events.messageDelete || !msg.guild) return;
  if (ignore({ userId: msg.author?.id, channelId: msg.channel?.id, isBot: msg.author?.bot })) return;

  await db.updateStats(msg.guild.id, msg.guild.name, msg.author?.id, msg.author?.tag, { "messages.deleted": 1 });

  await log(
    msg.guild,
    buildEmbed({
      color: config.colors.messageDelete,
      title: "🗑️ Wiadomość usunięta",
      fields: [
        { name: "👤 Autor",    value: fUser(msg.author),                    inline: true },
        { name: "📌 Kanał",   value: `<#${msg.channel.id}>`,               inline: true },
        { name: "🕐 Wysłano", value: fDate(msg.createdAt),                  inline: true },
        { name: "📝 Treść",   value: trunc(msg.content) },
        ...(msg.attachments.size ? [{ name: "📎 Załączniki", value: msg.attachments.map(a => `[${a.name}](${a.proxyURL})`).join("\n").slice(0, 1024) }] : []),
        ...(msg.stickers.size    ? [{ name: "🎫 Stickery",  value: msg.stickers.map(s => s.name).join(", "), inline: true }] : []),
      ],
    }),
    {
      category: "message", action: "messageDelete",
      userId: msg.author?.id, userTag: msg.author?.tag,
      channelId: msg.channel?.id, channelName: msg.channel?.name,
      content: msg.content,
      extra: { attachments: msg.attachments.size, stickers: msg.stickers.size },
    }
  );
});

client.on("messageDeleteBulk", async (messages, channel) => {
  if (!config.events.messageBulkDelete || !channel.guild) return;

  await log(
    channel.guild,
    buildEmbed({
      color: config.colors.messageBulkDelete,
      title: "🗑️🗑️ Masowe usunięcie wiadomości",
      fields: [
        { name: "📌 Kanał",   value: `<#${channel.id}>`,                         inline: true },
        { name: "🔢 Liczba", value: `\`${messages.size}\` wiadomości`,            inline: true },
        { name: "👥 Autorzy", value: trunc([...new Set(messages.map(m => m.author?.tag).filter(Boolean))].join(", ") || "_nieznani_") },
      ],
    }),
    { category: "message", action: "messageBulkDelete", channelId: channel.id, channelName: channel.name, extra: { count: messages.size } }
  );
});

client.on("messageUpdate", async (old, msg) => {
  if (!config.events.messageEdit || !msg.guild) return;
  if (ignore({ userId: msg.author?.id, channelId: msg.channel?.id, isBot: msg.author?.bot })) return;
  if (old.content === msg.content) return;

  await db.updateStats(msg.guild.id, msg.guild.name, msg.author?.id, msg.author?.tag, { "messages.edited": 1 });

  await log(
    msg.guild,
    buildEmbed({
      color: config.colors.messageEdit,
      title: "✏️ Wiadomość edytowana",
      fields: [
        { name: "👤 Autor",        value: fUser(msg.author),    inline: true },
        { name: "📌 Kanał",        value: `<#${msg.channel.id}>`, inline: true },
        { name: "🔗 Link",         value: `[Przejdź](${msg.url})`, inline: true },
        { name: "📝 Przed edycją", value: trunc(old.content) },
        { name: "✅ Po edycji",    value: trunc(msg.content) },
      ],
    }),
    {
      category: "message", action: "messageEdit",
      userId: msg.author?.id, userTag: msg.author?.tag,
      channelId: msg.channel?.id, channelName: msg.channel?.name,
      contentBefore: old.content, contentAfter: msg.content,
    }
  );
});

client.on("messageReactionAdd", async (reaction, user) => {
  if (!config.events.reactionAdd) return;
  if (reaction.partial) await reaction.fetch().catch(() => {});
  if (!reaction.message.guild || ignore({ userId: user.id, isBot: user.bot })) return;

  await db.updateStats(reaction.message.guild.id, reaction.message.guild.name, user.id, user.tag, { "reactions.added": 1 });

  await log(
    reaction.message.guild,
    buildEmbed({
      color: config.colors.reactionAdd,
      title: "😄 Reakcja dodana",
      fields: [
        { name: "👤 Użytkownik", value: fUser(user),                             inline: true },
        { name: "😀 Reakcja",    value: reaction.emoji.toString(),                inline: true },
        { name: "📌 Kanał",      value: `<#${reaction.message.channel.id}>`,     inline: true },
        { name: "🔗 Wiadomość",  value: `[Przejdź](${reaction.message.url})`,   inline: true },
      ],
    }),
    { category: "reaction", action: "reactionAdd", userId: user.id, userTag: user.tag, channelId: reaction.message.channel.id, extra: { emoji: reaction.emoji.toString() } }
  );
});

client.on("messageReactionRemove", async (reaction, user) => {
  if (!config.events.reactionRemove) return;
  if (reaction.partial) await reaction.fetch().catch(() => {});
  if (!reaction.message.guild || ignore({ userId: user.id, isBot: user.bot })) return;

  await db.updateStats(reaction.message.guild.id, reaction.message.guild.name, user.id, user.tag, { "reactions.removed": 1 });

  await log(
    reaction.message.guild,
    buildEmbed({
      color: config.colors.reactionRemove,
      title: "😶 Reakcja usunięta",
      fields: [
        { name: "👤 Użytkownik", value: fUser(user),                             inline: true },
        { name: "😀 Reakcja",    value: reaction.emoji.toString(),                inline: true },
        { name: "📌 Kanał",      value: `<#${reaction.message.channel.id}>`,     inline: true },
      ],
    }),
    { category: "reaction", action: "reactionRemove", userId: user.id, userTag: user.tag, channelId: reaction.message.channel.id, extra: { emoji: reaction.emoji.toString() } }
  );
});

client.on("messageReactionRemoveAll", async (message, reactions) => {
  if (!config.events.reactionRemoveAll || !message.guild) return;
  await log(
    message.guild,
    buildEmbed({ color: config.colors.reactionRemove, title: "🧹 Wszystkie reakcje usunięte", fields: [{ name: "📌 Kanał", value: `<#${message.channel.id}>`, inline: true }, { name: "🔢 Liczba", value: `\`${reactions.size}\` typów`, inline: true }] }),
    { category: "reaction", action: "reactionRemoveAll", channelId: message.channel.id, extra: { count: reactions.size } }
  );
});

client.on("typingStart", async (typing) => {
  if (!config.events.typingStart || !typing.guild) return;
  if (ignore({ userId: typing.user?.id, isBot: typing.user?.bot })) return;
  await log(
    typing.guild,
    buildEmbed({ color: config.colors.typing, title: "⌨️ Użytkownik pisze...", fields: [{ name: "👤 Użytkownik", value: fUser(typing.user), inline: true }, { name: "📌 Kanał", value: `<#${typing.channel.id}>`, inline: true }] }),
    { category: "message", action: "typingStart", userId: typing.user?.id, userTag: typing.user?.tag, channelId: typing.channel.id }
  );
});

// ════════════════════════════════════════════════════════════════════════════════
//  2. CZŁONKOWIE
// ════════════════════════════════════════════════════════════════════════════════

client.on("guildMemberAdd", async (member) => {
  if (!config.events.memberJoin) return;
  await log(
    member.guild,
    buildEmbed({
      color: config.colors.memberJoin, title: "📥 Nowy członek serwera",
      thumbnail: member.user.displayAvatarURL({ dynamic: true, size: 256 }),
      fields: [
        { name: "👤 Użytkownik",       value: fUser(member.user),              inline: true },
        { name: "📊 Liczba członków",  value: `\`${member.guild.memberCount}\``, inline: true },
        { name: "📅 Konto założono",   value: fDate(member.user.createdAt),      inline: true },
        { name: "🤖 Bot",              value: bool(member.user.bot),             inline: true },
      ],
    }),
    { category: "member", action: "memberJoin", userId: member.id, userTag: member.user.tag }
  );
});

client.on("guildMemberRemove", async (member) => {
  if (!config.events.memberLeave) return;
  const roles = member.roles.cache.filter(r => r.id !== member.guild.id).map(r => `<@&${r.id}>`).join(", ") || "_brak_";
  await log(
    member.guild,
    buildEmbed({
      color: config.colors.memberLeave, title: "📤 Członek opuścił serwer",
      thumbnail: member.user.displayAvatarURL({ dynamic: true, size: 256 }),
      fields: [
        { name: "👤 Użytkownik", value: fUser(member.user),  inline: true },
        { name: "📅 Dołączył",   value: fDate(member.joinedAt), inline: true },
        { name: "🎭 Role",       value: trunc(roles) },
      ],
    }),
    { category: "member", action: "memberLeave", userId: member.id, userTag: member.user.tag }
  );
});

client.on("guildBanAdd", async (ban) => {
  if (!config.events.memberBan) return;
  await ban.fetch().catch(() => {});
  await db.updateStats(ban.guild.id, ban.guild.name, ban.user.id, ban.user.tag, { "moderation.bansReceived": 1 });
  await log(
    ban.guild,
    buildEmbed({ color: config.colors.memberBan, title: "🔨 Użytkownik zbanowany", thumbnail: ban.user.displayAvatarURL({ dynamic: true, size: 256 }), fields: [{ name: "👤 Użytkownik", value: fUser(ban.user), inline: true }, { name: "📋 Powód", value: ban.reason ?? "_nie podano_", inline: true }] }),
    { category: "member", action: "memberBan", targetId: ban.user.id, targetTag: ban.user.tag, extra: { reason: ban.reason } }
  );
});

client.on("guildBanRemove", async (ban) => {
  if (!config.events.memberUnban) return;
  await db.updateStats(ban.guild.id, ban.guild.name, ban.user.id, ban.user.tag, { "moderation.unbansReceived": 1 });
  await log(
    ban.guild,
    buildEmbed({ color: config.colors.memberUnban, title: "✅ Użytkownik odbanowany", thumbnail: ban.user.displayAvatarURL({ dynamic: true, size: 256 }), fields: [{ name: "👤 Użytkownik", value: fUser(ban.user), inline: true }] }),
    { category: "member", action: "memberUnban", targetId: ban.user.id, targetTag: ban.user.tag }
  );
});

client.on("guildMemberUpdate", async (oldM, newM) => {
  const guild = newM.guild;

  if (config.events.nicknameChange && oldM.nickname !== newM.nickname) {
    await db.updateStats(guild.id, guild.name, newM.id, newM.user.tag, { "moderation.nicknameChanges": 1 });
    await log(guild, buildEmbed({ color: config.colors.nicknameChange, title: "📝 Zmiana nicku", thumbnail: newM.user.displayAvatarURL({ dynamic: true, size: 128 }), fields: [{ name: "👤 Użytkownik", value: fUser(newM.user) }, { name: "⬅️ Poprzedni", value: `\`${oldM.nickname ?? oldM.user.username}\``, inline: true }, { name: "➡️ Nowy", value: `\`${newM.nickname ?? newM.user.username}\``, inline: true }] }),
      { category: "member", action: "nicknameChange", userId: newM.id, userTag: newM.user.tag, extra: { before: oldM.nickname, after: newM.nickname } });
  }

  if (config.events.roleUpdate) {
    const added   = newM.roles.cache.filter(r => !oldM.roles.cache.has(r.id) && r.id !== guild.id);
    const removed = oldM.roles.cache.filter(r => !newM.roles.cache.has(r.id) && r.id !== guild.id);
    if (added.size) {
      await db.updateStats(guild.id, guild.name, newM.id, newM.user.tag, { "moderation.rolesAdded": added.size });
      await log(guild, buildEmbed({ color: config.colors.roleAdd, title: "➕ Dodano rolę", fields: [{ name: "👤 Użytkownik", value: fUser(newM.user), inline: true }, { name: "🎭 Role", value: added.map(r => `<@&${r.id}>`).join(", "), inline: true }] }),
        { category: "member", action: "roleAdded", userId: newM.id, userTag: newM.user.tag, extra: { roles: added.map(r => ({ id: r.id, name: r.name })) } });
    }
    if (removed.size) {
      await db.updateStats(guild.id, guild.name, newM.id, newM.user.tag, { "moderation.rolesRemoved": removed.size });
      await log(guild, buildEmbed({ color: config.colors.roleRemove, title: "➖ Usunięto rolę", fields: [{ name: "👤 Użytkownik", value: fUser(newM.user), inline: true }, { name: "🎭 Role", value: removed.map(r => `<@&${r.id}>`).join(", "), inline: true }] }),
        { category: "member", action: "roleRemoved", userId: newM.id, userTag: newM.user.tag, extra: { roles: removed.map(r => ({ id: r.id, name: r.name })) } });
    }
  }

  if (config.events.timeout) {
    const wasTO = oldM.communicationDisabledUntil && oldM.communicationDisabledUntil > new Date();
    const isTO  = newM.communicationDisabledUntil && newM.communicationDisabledUntil > new Date();
    if (!wasTO && isTO) {
      await db.updateStats(guild.id, guild.name, newM.id, newM.user.tag, { "moderation.timeoutsReceived": 1 });
      await log(guild, buildEmbed({ color: config.colors.timeout, title: "⏱️ Timeout nałożony", fields: [{ name: "👤 Użytkownik", value: fUser(newM.user), inline: true }, { name: "⏳ Wygasa", value: fDate(newM.communicationDisabledUntil), inline: true }] }),
        { category: "member", action: "timeoutAdd", userId: newM.id, userTag: newM.user.tag, extra: { until: newM.communicationDisabledUntil } });
    } else if (wasTO && !isTO) {
      await log(guild, buildEmbed({ color: config.colors.memberUnban, title: "✅ Timeout usunięty", fields: [{ name: "👤 Użytkownik", value: fUser(newM.user), inline: true }] }),
        { category: "member", action: "timeoutRemove", userId: newM.id, userTag: newM.user.tag });
    }
  }

  if (config.events.memberVerified && oldM.pending && !newM.pending) {
    await log(guild, buildEmbed({ color: config.colors.memberJoin, title: "✅ Użytkownik przeszedł weryfikację", fields: [{ name: "👤 Użytkownik", value: fUser(newM.user), inline: true }] }),
      { category: "member", action: "memberVerified", userId: newM.id, userTag: newM.user.tag });
  }

  if (config.events.avatarChange && oldM.avatar !== newM.avatar) {
    await log(guild, buildEmbed({ color: config.colors.avatarChange, title: "🖼️ Zmiana awatara serwera", thumbnail: newM.displayAvatarURL({ dynamic: true, size: 256 }), fields: [{ name: "👤 Użytkownik", value: fUser(newM.user), inline: true }] }),
      { category: "member", action: "avatarChange", userId: newM.id, userTag: newM.user.tag });
  }

  if (config.events.boostChange) {
    const wasB = !!oldM.premiumSince, isB = !!newM.premiumSince;
    if (!wasB && isB) {
      await db.updateStats(guild.id, guild.name, newM.id, newM.user.tag, { "boosts.total": 1, "boosts.current": 1 });
      await log(guild, buildEmbed({ color: 0xFF73FA, title: "💎 Użytkownik zaczął boostować!", thumbnail: newM.user.displayAvatarURL({ dynamic: true, size: 256 }), fields: [{ name: "👤 Użytkownik", value: fUser(newM.user), inline: true }, { name: "🔢 Łącznie boostów", value: `\`${newM.guild.premiumSubscriptionCount}\``, inline: true }] }),
        { category: "boost", action: "boostAdd", userId: newM.id, userTag: newM.user.tag });
    } else if (wasB && !isB) {
      await db.updateStats(guild.id, guild.name, newM.id, newM.user.tag, { "boosts.current": 0 });
      await log(guild, buildEmbed({ color: 0xB2BEC3, title: "💔 Użytkownik przestał boostować", fields: [{ name: "👤 Użytkownik", value: fUser(newM.user), inline: true }] }),
        { category: "boost", action: "boostRemove", userId: newM.id, userTag: newM.user.tag });
    }
  }
});

// Status + aktywności
client.on("presenceUpdate", async (oldP, newP) => {
  if (!newP?.guild || ignore({ isBot: newP.user?.bot })) return;
  const oldStatus = oldP?.status ?? "offline";
  const newStatus = newP?.status  ?? "offline";
  const icons = config.statusIcons;

  if (config.events.statusChange && oldStatus !== newStatus) {
    const sNames = { online: "Online", idle: "Nieaktywny", dnd: "Nie przeszkadzać", offline: "Offline", streaming: "Streaming" };
    const incMap = { online: "presence.onlineCount", idle: "presence.idleCount", dnd: "presence.dndCount", offline: "presence.offlineCount" };
    if (incMap[newStatus]) await db.updateStats(newP.guild.id, newP.guild.name, newP.user?.id, newP.user?.tag, { [incMap[newStatus]]: 1 });
    await log(newP.guild, buildEmbed({ color: config.colors.statusChange, title: `${icons[newStatus] ?? "?"} Zmiana statusu`, thumbnail: newP.user?.displayAvatarURL({ dynamic: true, size: 128 }), fields: [{ name: "👤 Użytkownik", value: fUser(newP.user) }, { name: "⬅️ Poprzedni", value: `${icons[oldStatus] ?? "?"} \`${sNames[oldStatus] ?? oldStatus}\``, inline: true }, { name: "➡️ Nowy", value: `${icons[newStatus] ?? "?"} \`${sNames[newStatus] ?? newStatus}\``, inline: true }] }),
      { category: "presence", action: "statusChange", userId: newP.user?.id, userTag: newP.user?.tag, extra: { from: oldStatus, to: newStatus } });
  }

  if (config.events.activityChange) {
    const oldActs = oldP?.activities ?? [], newActs = newP?.activities ?? [];
    const key = (a) => a.map(x => `${x.type}:${x.name}:${x.details ?? ""}:${x.state ?? ""}`).sort().join("|");
    if (key(oldActs) !== key(newActs)) {
      await db.updateStats(newP.guild.id, newP.guild.name, newP.user?.id, newP.user?.tag, { "presence.activityChanges": 1 });
      const tm = { 0: "🎮 Gra", 1: "📡 Streaming", 2: "🎵 Słucha", 3: "👀 Ogląda", 4: "💬 Custom", 5: "🏆 Rywalizuje" };
      const fmt = (acts) => acts.length ? acts.map(a => `${tm[a.type] ?? "?"} **${a.name}**${a.details ? "\n└ " + a.details : ""}${a.state ? "\n└ " + a.state : ""}`).join("\n") : "_brak_";
      await log(newP.guild, buildEmbed({ color: config.colors.activityChange, title: "🎮 Zmiana aktywności", thumbnail: newP.user?.displayAvatarURL({ dynamic: true, size: 128 }), fields: [{ name: "👤 Użytkownik", value: fUser(newP.user) }, { name: "⬅️ Poprzednia", value: trunc(fmt(oldActs)) }, { name: "➡️ Nowa", value: trunc(fmt(newActs)) }] }),
        { category: "presence", action: "activityChange", userId: newP.user?.id, userTag: newP.user?.tag, extra: { before: oldActs.map(a => a.name), after: newActs.map(a => a.name) } });
    }
  }
});

// ════════════════════════════════════════════════════════════════════════════════
//  3. KANAŁY GŁOSOWE — PEŁNE ŚLEDZENIE
// ════════════════════════════════════════════════════════════════════════════════
client.on("voiceStateUpdate", async (oldS, newS) => {
  if (ignore({ userId: newS.id, isBot: newS.member?.user?.bot })) return;
  const user = newS.member?.user ?? oldS.member?.user;
  if (!user) return;
  const guild = newS.guild ?? oldS.guild;
  const oldCh = oldS.channel, newCh = newS.channel;

  // Dołączenie
  if (!oldCh && newCh && config.events.voiceState) {
    await db.updateStats(guild.id, guild.name, user.id, user.tag, { "voice.joins": 1 });
    return log(guild, buildEmbed({ color: config.colors.voiceJoin, title: "🎙️ Dołączono do kanału głosowego", fields: [{ name: "👤 Użytkownik", value: fUser(user), inline: true }, { name: "🔊 Kanał", value: chName(newCh), inline: true }, { name: "👥 Członkowie", value: `\`${newCh.members.size}\``, inline: true }] }),
      { category: "voice", action: "voiceJoin", userId: user.id, userTag: user.tag, channelId: newCh.id, channelName: newCh.name });
  }
  // Opuszczenie
  if (oldCh && !newCh && config.events.voiceState) {
    await db.updateStats(guild.id, guild.name, user.id, user.tag, { "voice.leaves": 1 });
    return log(guild, buildEmbed({ color: config.colors.voiceLeave, title: "🔇 Opuszczono kanał głosowy", fields: [{ name: "👤 Użytkownik", value: fUser(user), inline: true }, { name: "🔊 Kanał", value: chName(oldCh), inline: true }] }),
      { category: "voice", action: "voiceLeave", userId: user.id, userTag: user.tag, channelId: oldCh.id, channelName: oldCh.name });
  }
  // Przeniesienie
  if (oldCh && newCh && oldCh.id !== newCh.id && config.events.voiceState) {
    return log(guild, buildEmbed({ color: config.colors.voiceMove, title: "🔀 Przeniesiono kanał głosowy", fields: [{ name: "👤 Użytkownik", value: fUser(user) }, { name: "⬅️ Z kanału", value: chName(oldCh), inline: true }, { name: "➡️ Do kanału", value: chName(newCh), inline: true }] }),
      { category: "voice", action: "voiceMove", userId: user.id, userTag: user.tag, extra: { from: oldCh.name, to: newCh.name } });
  }
  // Mikrofon (self-mute)
  if (config.events.voiceMute && oldS.selfMute !== newS.selfMute) {
    await db.updateStats(guild.id, guild.name, user.id, user.tag, { "voice.selfMutes": 1 });
    return log(guild, buildEmbed({ color: newS.selfMute ? config.colors.voiceMute : config.colors.voiceUnmute, title: newS.selfMute ? "🎤❌ Mikrofon wyciszony" : "🎤✅ Mikrofon odciszony", fields: [{ name: "👤 Użytkownik", value: fUser(user), inline: true }, { name: "🔊 Kanał", value: chName(newCh ?? oldCh), inline: true }] }),
      { category: "voice", action: newS.selfMute ? "selfMute" : "selfUnmute", userId: user.id, userTag: user.tag, channelId: (newCh ?? oldCh)?.id });
  }
  // Słuchawki (self-deaf)
  if (config.events.voiceDeaf && oldS.selfDeaf !== newS.selfDeaf) {
    await db.updateStats(guild.id, guild.name, user.id, user.tag, { "voice.selfDeafs": 1 });
    return log(guild, buildEmbed({ color: newS.selfDeaf ? config.colors.voiceMute : config.colors.voiceUnmute, title: newS.selfDeaf ? "🎧❌ Słuchawki wyciszone" : "🎧✅ Słuchawki odciszone", fields: [{ name: "👤 Użytkownik", value: fUser(user), inline: true }, { name: "🔊 Kanał", value: chName(newCh ?? oldCh), inline: true }] }),
      { category: "voice", action: newS.selfDeaf ? "selfDeaf" : "selfUndeaf", userId: user.id, userTag: user.tag, channelId: (newCh ?? oldCh)?.id });
  }
  // Server-mute
  if (config.events.voiceServerMute && oldS.serverMute !== newS.serverMute) {
    await db.updateStats(guild.id, guild.name, user.id, user.tag, { "voice.serverMutes": 1 });
    return log(guild, buildEmbed({ color: newS.serverMute ? config.colors.memberBan : config.colors.voiceUnmute, title: newS.serverMute ? "🔇 Wyciszony przez MODERATORA" : "🔊 Odciszony przez MODERATORA", fields: [{ name: "👤 Użytkownik", value: fUser(user), inline: true }, { name: "🔊 Kanał", value: chName(newCh ?? oldCh), inline: true }] }),
      { category: "voice", action: newS.serverMute ? "serverMute" : "serverUnmute", userId: user.id, userTag: user.tag });
  }
  // Server-deaf
  if (config.events.voiceServerDeaf && oldS.serverDeaf !== newS.serverDeaf) {
    await db.updateStats(guild.id, guild.name, user.id, user.tag, { "voice.serverDeafs": 1 });
    return log(guild, buildEmbed({ color: newS.serverDeaf ? config.colors.memberBan : config.colors.voiceUnmute, title: newS.serverDeaf ? "🔕 Ogłuszony przez MODERATORA" : "🔔 Odogłuszony przez MODERATORA", fields: [{ name: "👤 Użytkownik", value: fUser(user), inline: true }, { name: "🔊 Kanał", value: chName(newCh ?? oldCh), inline: true }] }),
      { category: "voice", action: newS.serverDeaf ? "serverDeaf" : "serverUndeaf", userId: user.id, userTag: user.tag });
  }
  // Screen share
  if (config.events.voiceStreaming && oldS.streaming !== newS.streaming) {
    await db.updateStats(guild.id, guild.name, user.id, user.tag, { "voice.streamings": 1 });
    return log(guild, buildEmbed({ color: newS.streaming ? config.colors.voiceJoin : config.colors.voiceLeave, title: newS.streaming ? "📡 Rozpoczął streaming/screen share" : "📡 Zakończył streaming/screen share", fields: [{ name: "👤 Użytkownik", value: fUser(user), inline: true }, { name: "🔊 Kanał", value: chName(newCh ?? oldCh), inline: true }] }),
      { category: "voice", action: newS.streaming ? "streamingStart" : "streamingStop", userId: user.id, userTag: user.tag });
  }
  // Kamera
  if (config.events.voiceVideo && oldS.selfVideo !== newS.selfVideo) {
    await db.updateStats(guild.id, guild.name, user.id, user.tag, { "voice.cameraToggles": 1 });
    return log(guild, buildEmbed({ color: newS.selfVideo ? config.colors.voiceJoin : config.colors.voiceLeave, title: newS.selfVideo ? "📷 Włączył kamerę" : "📷 Wyłączył kamerę", fields: [{ name: "👤 Użytkownik", value: fUser(user), inline: true }, { name: "🔊 Kanał", value: chName(newCh ?? oldCh), inline: true }] }),
      { category: "voice", action: newS.selfVideo ? "cameraOn" : "cameraOff", userId: user.id, userTag: user.tag });
  }
  // Stage suppress
  if (config.events.voiceSuppress && oldS.suppress !== newS.suppress) {
    return log(guild, buildEmbed({ color: config.colors.voiceMove, title: newS.suppress ? "🎙️ Wyciszony na Stage (słuchacz)" : "🎙️ Zaproszony do mówienia na Stage", fields: [{ name: "👤 Użytkownik", value: fUser(user), inline: true }, { name: "🔊 Kanał", value: chName(newCh ?? oldCh), inline: true }] }),
      { category: "voice", action: newS.suppress ? "stageSuppress" : "stageSpeak", userId: user.id, userTag: user.tag });
  }
});

// ════════════════════════════════════════════════════════════════════════════════
//  4. KANAŁY
// ════════════════════════════════════════════════════════════════════════════════

client.on("channelCreate", async (ch) => {
  if (!config.events.channelCreate || !ch.guild) return;
  await log(ch.guild, buildEmbed({ color: config.colors.channelCreate, title: "➕ Nowy kanał", fields: [{ name: "📌 Nazwa", value: `\`${ch.name}\``, inline: true }, { name: "🏷️ Typ", value: CHTYPES[ch.type] ?? `\`${ch.type}\``, inline: true }, { name: "🆔 ID", value: `\`${ch.id}\``, inline: true }, { name: "📁 Kategoria", value: ch.parent?.name ?? "_brak_", inline: true }] }),
    { category: "channel", action: "channelCreate", channelId: ch.id, channelName: ch.name, extra: { type: ch.type, parent: ch.parent?.name } });
});

client.on("channelDelete", async (ch) => {
  if (!config.events.channelDelete || !ch.guild) return;
  await log(ch.guild, buildEmbed({ color: config.colors.channelDelete, title: "🗑️ Kanał usunięty", fields: [{ name: "📌 Nazwa", value: `\`${ch.name}\``, inline: true }, { name: "🏷️ Typ", value: CHTYPES[ch.type] ?? `\`${ch.type}\``, inline: true }, { name: "🆔 ID", value: `\`${ch.id}\``, inline: true }] }),
    { category: "channel", action: "channelDelete", channelId: ch.id, channelName: ch.name });
});

client.on("channelUpdate", async (o, n) => {
  if (!config.events.channelEdit || !n.guild) return;
  const c = [];
  if (o.name             !== n.name)             c.push({ name: "📌 Nazwa",              value: dif(o.name, n.name) });
  if (o.topic            !== n.topic)            c.push({ name: "📋 Temat",              value: dif(o.topic, n.topic) });
  if (o.nsfw             !== n.nsfw)             c.push({ name: "🔞 NSFW",               value: dif(bool(o.nsfw), bool(n.nsfw)), inline: true });
  if (o.rateLimitPerUser !== n.rateLimitPerUser) c.push({ name: "⏱️ Slowmode",           value: dif(`${o.rateLimitPerUser}s`, `${n.rateLimitPerUser}s`), inline: true });
  if (o.bitrate          !== n.bitrate)          c.push({ name: "🎵 Bitrate",            value: dif(`${(o.bitrate||0)/1000}kbps`, `${(n.bitrate||0)/1000}kbps`), inline: true });
  if (o.userLimit        !== n.userLimit)        c.push({ name: "👥 Limit użytkowników", value: dif(o.userLimit || "∞", n.userLimit || "∞"), inline: true });
  if (o.parentId         !== n.parentId)         c.push({ name: "📁 Kategoria",          value: dif(o.parent?.name, n.parent?.name) });
  if (o.position         !== n.position)         c.push({ name: "🔢 Pozycja",            value: dif(o.position, n.position), inline: true });
  if (!c.length) return;
  await log(n.guild, buildEmbed({ color: config.colors.channelEdit, title: "✏️ Kanał edytowany", fields: [{ name: "📌 Kanał", value: `<#${n.id}> (\`${n.name}\`)` }, ...c] }),
    { category: "channel", action: "channelUpdate", channelId: n.id, channelName: n.name });
});

client.on("channelPinsUpdate", async (ch, time) => {
  if (!config.events.channelPins || !ch.guild) return;
  await log(ch.guild, buildEmbed({ color: config.colors.channelEdit, title: "📌 Zmiana pinów kanału", fields: [{ name: "📌 Kanał", value: `<#${ch.id}>`, inline: true }, { name: "🕐 Czas", value: fDate(time), inline: true }] }),
    { category: "channel", action: "channelPinsUpdate", channelId: ch.id, channelName: ch.name });
});

// ════════════════════════════════════════════════════════════════════════════════
//  5. WĄTKI
// ════════════════════════════════════════════════════════════════════════════════

client.on("threadCreate",       async (t, n) => { if (!config.events.threadCreate   || !t.guild) return; await log(t.guild, buildEmbed({ color: config.colors.channelCreate, title: "🧵 Nowy wątek", fields: [{ name: "📌 Nazwa", value: `\`${t.name}\``, inline: true }, { name: "📁 Kanał źródłowy", value: t.parent ? `<#${t.parentId}>` : "_brak_", inline: true }, { name: "👤 Właściciel", value: t.ownerId ? `<@${t.ownerId}>` : "_nieznany_", inline: true }, { name: "🆕 Nowo stworzony", value: bool(n), inline: true }] }), { category: "thread", action: "threadCreate", channelId: t.id, channelName: t.name }); });
client.on("threadDelete",       async (t)    => { if (!config.events.threadDelete   || !t.guild) return; await log(t.guild, buildEmbed({ color: config.colors.channelDelete, title: "🧵🗑️ Wątek usunięty",         fields: [{ name: "📌 Nazwa", value: `\`${t.name}\``, inline: true }, { name: "🆔 ID", value: `\`${t.id}\``, inline: true }] }), { category: "thread", action: "threadDelete", channelId: t.id, channelName: t.name }); });
client.on("threadMembersUpdate", async (a, r, t) => { if (!config.events.threadMembersUpdate || !t.guild) return; await log(t.guild, buildEmbed({ color: config.colors.roleAdd, title: "🧵👥 Zmiana członków wątku", fields: [{ name: "🧵 Wątek", value: `<#${t.id}>` }, { name: "➕ Dodano", value: a.size ? a.map(m => `<@${m.id}>`).join(", ").slice(0,1024) : "_brak_", inline: true }, { name: "➖ Usunięto", value: r.size ? r.map(m => `<@${m.id}>`).join(", ").slice(0,1024) : "_brak_", inline: true }] }), { category: "thread", action: "threadMembersUpdate", channelId: t.id }); });
client.on("threadUpdate", async (o, n) => {
  if (!config.events.threadUpdate || !n.guild) return;
  const c = [];
  if (o.name     !== n.name)     c.push({ name: "📌 Nazwa",       value: dif(o.name, n.name) });
  if (o.archived !== n.archived) c.push({ name: "📦 Archiwum",    value: dif(bool(o.archived), bool(n.archived)), inline: true });
  if (o.locked   !== n.locked)   c.push({ name: "🔒 Zablokowany", value: dif(bool(o.locked), bool(n.locked)), inline: true });
  if (!c.length) return;
  await log(n.guild, buildEmbed({ color: config.colors.channelEdit, title: "🧵✏️ Wątek zaktualizowany", fields: [{ name: "🧵 Wątek", value: `<#${n.id}>` }, ...c] }), { category: "thread", action: "threadUpdate", channelId: n.id, channelName: n.name });
});

// ════════════════════════════════════════════════════════════════════════════════
//  6. ROLE
// ════════════════════════════════════════════════════════════════════════════════

client.on("roleCreate", async (r) => { if (!config.events.roleCreate) return; await log(r.guild, buildEmbed({ color: config.colors.roleCreate, title: "🎭 Nowa rola", fields: [{ name: "🏷️ Nazwa", value: `<@&${r.id}> \`${r.name}\``, inline: true }, { name: "🎨 Kolor", value: `\`${r.hexColor}\``, inline: true }, { name: "🆔 ID", value: `\`${r.id}\``, inline: true }, { name: "📋 Hoist", value: bool(r.hoist), inline: true }, { name: "🔔 Wzmiankowalny", value: bool(r.mentionable), inline: true }] }), { category: "role", action: "roleCreate", extra: { roleId: r.id, name: r.name, color: r.hexColor } }); });
client.on("roleDelete", async (r) => { if (!config.events.roleDelete) return; await log(r.guild, buildEmbed({ color: config.colors.roleDelete, title: "🗑️ Rola usunięta", fields: [{ name: "🏷️ Nazwa", value: `\`${r.name}\``, inline: true }, { name: "🎨 Kolor", value: `\`${r.hexColor}\``, inline: true }, { name: "🆔 ID", value: `\`${r.id}\``, inline: true }] }), { category: "role", action: "roleDelete", extra: { roleId: r.id, name: r.name } }); });
client.on("roleUpdate", async (o, n) => {
  if (!config.events.roleEdit) return;
  const c = [];
  if (o.name        !== n.name)        c.push({ name: "🏷️ Nazwa",   value: dif(o.name, n.name) });
  if (o.hexColor    !== n.hexColor)    c.push({ name: "🎨 Kolor",   value: dif(o.hexColor, n.hexColor), inline: true });
  if (o.hoist       !== n.hoist)       c.push({ name: "📋 Hoist",   value: dif(bool(o.hoist), bool(n.hoist)), inline: true });
  if (o.mentionable !== n.mentionable) c.push({ name: "🔔 Wzmianka", value: dif(bool(o.mentionable), bool(n.mentionable)), inline: true });
  if (o.position    !== n.position)    c.push({ name: "🔢 Pozycja", value: dif(o.position, n.position), inline: true });
  if (!c.length) return;
  await log(n.guild, buildEmbed({ color: config.colors.channelEdit, title: "✏️ Rola edytowana", fields: [{ name: "🎭 Rola", value: `<@&${n.id}>` }, ...c] }), { category: "role", action: "roleUpdate", extra: { roleId: n.id } });
});

// ════════════════════════════════════════════════════════════════════════════════
//  7. EMOJI & NAKLEJKI
// ════════════════════════════════════════════════════════════════════════════════

client.on("emojiCreate", async (e) => { if (!config.events.emojiUpdate) return; await log(e.guild, buildEmbed({ color: config.colors.emojiCreate, title: "😄 Nowy emoji",      thumbnail: e.url, fields: [{ name: "🏷️ Nazwa", value: `\`:${e.name}:\``, inline: true }, { name: "🎞️ Animowany", value: bool(e.animated), inline: true }, { name: "🆔 ID", value: `\`${e.id}\``, inline: true }] }), { category: "emoji", action: "emojiCreate", extra: { name: e.name, animated: e.animated } }); });
client.on("emojiDelete", async (e) => { if (!config.events.emojiUpdate) return; await log(e.guild, buildEmbed({ color: config.colors.emojiDelete, title: "😢 Emoji usunięty",                   fields: [{ name: "🏷️ Nazwa", value: `\`:${e.name}:\``, inline: true }, { name: "🆔 ID", value: `\`${e.id}\``, inline: true }] }), { category: "emoji", action: "emojiDelete", extra: { name: e.name } }); });
client.on("emojiUpdate", async (o, n) => { if (!config.events.emojiUpdate || o.name === n.name) return; await log(n.guild, buildEmbed({ color: config.colors.channelEdit, title: "✏️ Emoji zmieniony", thumbnail: n.url, fields: [{ name: "⬅️ Poprzednia nazwa", value: `\`:${o.name}:\``, inline: true }, { name: "➡️ Nowa nazwa", value: `\`:${n.name}:\``, inline: true }] }), { category: "emoji", action: "emojiUpdate", extra: { before: o.name, after: n.name } }); });
client.on("stickerCreate", async (s) => { if (!config.events.stickerUpdate) return; await log(s.guild, buildEmbed({ color: config.colors.emojiCreate, title: "🎫 Nowa naklejka", fields: [{ name: "🏷️ Nazwa", value: `\`${s.name}\``, inline: true }, { name: "📝 Opis", value: s.description ?? "_brak_", inline: true }, { name: "🆔 ID", value: `\`${s.id}\``, inline: true }] }), { category: "emoji", action: "stickerCreate", extra: { name: s.name } }); });
client.on("stickerDelete", async (s) => { if (!config.events.stickerUpdate) return; await log(s.guild, buildEmbed({ color: config.colors.emojiDelete, title: "🎫🗑️ Naklejka usunięta", fields: [{ name: "🏷️ Nazwa", value: `\`${s.name}\``, inline: true }, { name: "🆔 ID", value: `\`${s.id}\``, inline: true }] }), { category: "emoji", action: "stickerDelete", extra: { name: s.name } }); });
client.on("stickerUpdate", async (o, n) => { if (!config.events.stickerUpdate) return; const c = []; if (o.name !== n.name) c.push({ name: "🏷️ Nazwa", value: dif(o.name, n.name) }); if (o.description !== n.description) c.push({ name: "📝 Opis", value: dif(o.description, n.description) }); if (!c.length) return; await log(n.guild, buildEmbed({ color: config.colors.channelEdit, title: "🎫✏️ Naklejka edytowana", fields: c }), { category: "emoji", action: "stickerUpdate" }); });

// ════════════════════════════════════════════════════════════════════════════════
//  8. ZAPROSZENIA
// ════════════════════════════════════════════════════════════════════════════════

client.on("inviteCreate", async (inv) => { if (!config.events.inviteCreate) return; await log(inv.guild, buildEmbed({ color: config.colors.inviteCreate, title: "🔗 Nowe zaproszenie", fields: [{ name: "🔑 Kod", value: `\`${inv.code}\``, inline: true }, { name: "👤 Stworzył", value: inv.inviter ? fUser(inv.inviter) : "_nieznany_", inline: true }, { name: "📌 Kanał", value: `<#${inv.channel?.id}>`, inline: true }, { name: "♾️ Max użyć", value: `\`${inv.maxUses || "∞"}\``, inline: true }, { name: "⏰ Wygasa", value: inv.maxAge ? `za \`${inv.maxAge / 3600}h\`` : "`nigdy`", inline: true }, { name: "🎯 Tymczasowy", value: bool(inv.temporary), inline: true }] }), { category: "invite", action: "inviteCreate", userId: inv.inviter?.id, userTag: inv.inviter?.tag, channelId: inv.channel?.id, extra: { code: inv.code, maxUses: inv.maxUses, maxAge: inv.maxAge } }); });
client.on("inviteDelete", async (inv) => { if (!config.events.inviteDelete) return; await log(inv.guild, buildEmbed({ color: config.colors.inviteDelete, title: "❌ Zaproszenie usunięte", fields: [{ name: "🔑 Kod", value: `\`${inv.code}\``, inline: true }, { name: "📌 Kanał", value: `<#${inv.channel?.id}>`, inline: true }] }), { category: "invite", action: "inviteDelete", channelId: inv.channel?.id, extra: { code: inv.code } }); });

// ════════════════════════════════════════════════════════════════════════════════
//  9. SERWER
// ════════════════════════════════════════════════════════════════════════════════

client.on("guildUpdate", async (o, n) => {
  if (!config.events.guildUpdate) return;
  const c = [];
  if (o.name                    !== n.name)                    c.push({ name: "🏷️ Nazwa",              value: dif(o.name, n.name) });
  if (o.description             !== n.description)             c.push({ name: "📋 Opis",              value: dif(o.description, n.description) });
  if (o.icon                    !== n.icon)                    c.push({ name: "🖼️ Ikona",             value: "Zmieniona" });
  if (o.banner                  !== n.banner)                  c.push({ name: "🎨 Banner",            value: "Zmieniony" });
  if (o.verificationLevel       !== n.verificationLevel)       c.push({ name: "🔒 Weryfikacja",        value: dif(o.verificationLevel, n.verificationLevel), inline: true });
  if (o.explicitContentFilter   !== n.explicitContentFilter)   c.push({ name: "🔞 Filtr treści",      value: dif(o.explicitContentFilter, n.explicitContentFilter), inline: true });
  if (o.vanityURLCode           !== n.vanityURLCode)           c.push({ name: "🔗 Vanity URL",        value: dif(o.vanityURLCode, n.vanityURLCode), inline: true });
  if (o.premiumTier             !== n.premiumTier)             c.push({ name: "💎 Tier boostu",       value: dif(`Tier ${o.premiumTier}`, `Tier ${n.premiumTier}`), inline: true });
  if (o.mfaLevel                !== n.mfaLevel)                c.push({ name: "🔐 Poziom MFA",        value: dif(o.mfaLevel, n.mfaLevel), inline: true });
  if (o.defaultMessageNotifications !== n.defaultMessageNotifications) c.push({ name: "🔔 Powiadomienia", value: dif(o.defaultMessageNotifications, n.defaultMessageNotifications), inline: true });
  if (!c.length) return;
  await log(n, buildEmbed({ color: config.colors.guildUpdate, title: "🏰 Serwer zaktualizowany", thumbnail: n.iconURL({ dynamic: true }), fields: c }),
    { category: "server", action: "guildUpdate", extra: { changes: c.map(x => x.name) } });
});

client.on("webhooksUpdate",        async (ch)   => { if (!config.events.webhooksUpdate    || !ch.guild)   return; await log(ch.guild,   buildEmbed({ color: config.colors.channelEdit, title: "🔗 Webhook zaktualizowany",      fields: [{ name: "📌 Kanał", value: `<#${ch.id}>`, inline: true }] }), { category: "webhook", action: "webhooksUpdate", channelId: ch.id }); });
client.on("guildIntegrationsUpdate", async (g)  => { if (!config.events.integrationsUpdate) return;        await log(g,              buildEmbed({ color: config.colors.channelEdit, title: "🔌 Integracje zaktualizowane",      fields: [{ name: "🏰 Serwer", value: `\`${g.name}\``,  inline: true }] }), { category: "server",  action: "integrationsUpdate" }); });

// ════════════════════════════════════════════════════════════════════════════════
//  10. STAGE
// ════════════════════════════════════════════════════════════════════════════════

client.on("stageInstanceCreate", async (s) => { if (!config.events.stageInstance) return; await log(s.guild, buildEmbed({ color: config.colors.voiceJoin,  title: "🎙️ Stage Instance rozpoczęta",    fields: [{ name: "📌 Temat", value: s.topic, inline: true }, { name: "🔊 Kanał", value: `<#${s.channelId}>`, inline: true }] }), { category: "stage", action: "stageCreate", extra: { topic: s.topic } }); });
client.on("stageInstanceDelete", async (s) => { if (!config.events.stageInstance) return; await log(s.guild, buildEmbed({ color: config.colors.voiceLeave, title: "🎙️ Stage Instance zakończona",     fields: [{ name: "📌 Temat", value: s.topic, inline: true }, { name: "🔊 Kanał", value: `<#${s.channelId}>`, inline: true }] }), { category: "stage", action: "stageDelete", extra: { topic: s.topic } }); });
client.on("stageInstanceUpdate", async (o, n) => { if (!config.events.stageInstance || o.topic === n.topic) return; await log(n.guild, buildEmbed({ color: config.colors.channelEdit, title: "🎙️ Stage Instance zaktualizowana", fields: [{ name: "⬅️ Poprzedni temat", value: o.topic, inline: true }, { name: "➡️ Nowy temat", value: n.topic, inline: true }] }), { category: "stage", action: "stageUpdate", extra: { before: o.topic, after: n.topic } }); });

// ════════════════════════════════════════════════════════════════════════════════
//  11. SCHEDULED EVENTS
// ════════════════════════════════════════════════════════════════════════════════

client.on("guildScheduledEventCreate",     async (ev)     => { if (!config.events.scheduledEvent) return; await log(ev.guild, buildEmbed({ color: config.colors.memberJoin,  title: "📅 Nowe zaplanowane wydarzenie",        fields: [{ name: "🏷️ Nazwa", value: ev.name, inline: true }, { name: "📅 Rozpoczęcie", value: fDate(ev.scheduledStartAt), inline: true }, { name: "📝 Opis", value: trunc(ev.description ?? "_brak_") }] }), { category: "scheduled_event", action: "scheduledEventCreate", extra: { name: ev.name } }); });
client.on("guildScheduledEventDelete",     async (ev)     => { if (!config.events.scheduledEvent) return; await log(ev.guild, buildEmbed({ color: config.colors.memberLeave, title: "📅🗑️ Wydarzenie usunięte",              fields: [{ name: "🏷️ Nazwa", value: ev.name, inline: true }] }),                                                                                                                              { category: "scheduled_event", action: "scheduledEventDelete", extra: { name: ev.name } }); });
client.on("guildScheduledEventUserAdd",    async (ev, u)  => { if (!config.events.scheduledEvent) return; await log(ev.guild, buildEmbed({ color: config.colors.memberJoin,  title: "📅➕ Użytkownik zainteresowany",       fields: [{ name: "👤 Użytkownik", value: fUser(u), inline: true }, { name: "📅 Wydarzenie", value: ev.name, inline: true }] }),                                                           { category: "scheduled_event", action: "scheduledEventUserAdd",    userId: u.id, userTag: u.tag, extra: { name: ev.name } }); });
client.on("guildScheduledEventUserRemove", async (ev, u)  => { if (!config.events.scheduledEvent) return; await log(ev.guild, buildEmbed({ color: config.colors.memberLeave, title: "📅➖ Użytkownik wycofał zainteresowanie", fields: [{ name: "👤 Użytkownik", value: fUser(u), inline: true }, { name: "📅 Wydarzenie", value: ev.name, inline: true }] }),                                                         { category: "scheduled_event", action: "scheduledEventUserRemove", userId: u.id, userTag: u.tag, extra: { name: ev.name } }); });
client.on("guildScheduledEventUpdate", async (o, n) => {
  if (!config.events.scheduledEvent || !n) return;
  const c = [];
  if (o.name        !== n.name)        c.push({ name: "🏷️ Nazwa",  value: dif(o.name, n.name) });
  if (o.description !== n.description) c.push({ name: "📝 Opis",   value: dif(o.description, n.description) });
  if (o.status      !== n.status)      c.push({ name: "📊 Status", value: dif(o.status, n.status), inline: true });
  if (!c.length) return;
  await log(n.guild, buildEmbed({ color: config.colors.channelEdit, title: "📅✏️ Wydarzenie zaktualizowane", fields: [{ name: "📅 Wydarzenie", value: n.name }, ...c] }), { category: "scheduled_event", action: "scheduledEventUpdate", extra: { name: n.name } });
});

// ════════════════════════════════════════════════════════════════════════════════
//  12. AUTO MODERATION
// ════════════════════════════════════════════════════════════════════════════════

client.on("autoModerationRuleCreate", async (r) => { if (!config.events.autoMod) return; await log(r.guild, buildEmbed({ color: config.colors.memberBan, title: "🤖 Nowa reguła Auto Moderation", fields: [{ name: "🏷️ Nazwa", value: r.name, inline: true }, { name: "✅ Aktywna", value: bool(r.enabled), inline: true }, { name: "🆔 ID", value: `\`${r.id}\``, inline: true }] }), { category: "automod", action: "autoModRuleCreate", extra: { name: r.name, enabled: r.enabled } }); });
client.on("autoModerationRuleDelete", async (r) => { if (!config.events.autoMod) return; await log(r.guild, buildEmbed({ color: config.colors.channelDelete, title: "🤖🗑️ Reguła Auto Moderation usunięta", fields: [{ name: "🏷️ Nazwa", value: r.name, inline: true }] }), { category: "automod", action: "autoModRuleDelete", extra: { name: r.name } }); });
client.on("autoModerationRuleUpdate", async (o, n) => { if (!config.events.autoMod || !n) return; const c = []; if (o.name !== n.name) c.push({ name: "🏷️ Nazwa", value: dif(o.name, n.name) }); if (o.enabled !== n.enabled) c.push({ name: "✅ Aktywna", value: dif(bool(o.enabled), bool(n.enabled)), inline: true }); if (!c.length) return; await log(n.guild, buildEmbed({ color: config.colors.channelEdit, title: "🤖✏️ Reguła Auto Moderation zaktualizowana", fields: c }), { category: "automod", action: "autoModRuleUpdate" }); });
client.on("autoModerationActionExecution", async (ex) => {
  if (!config.events.autoModAction) return;
  const at = { 1: "🚫 Zablokowanie wiadomości", 2: "⏱️ Timeout", 3: "⚠️ Alert moderatora" };
  await log(ex.guild, buildEmbed({ color: config.colors.memberBan, title: "🤖⚡ Auto Moderation akcja", fields: [{ name: "👤 Użytkownik", value: `<@${ex.userId}>`, inline: true }, { name: "📋 Akcja", value: at[ex.action.type] ?? `\`${ex.action.type}\``, inline: true }, { name: "📌 Kanał", value: ex.channelId ? `<#${ex.channelId}>` : "_brak_", inline: true }, { name: "📝 Treść", value: trunc(ex.content) }, { name: "🔍 Dopasowanie", value: `\`${ex.matchedContent ?? "—"}\``, inline: true }] }),
    { category: "automod", action: "autoModActionExecution", userId: ex.userId, channelId: ex.channelId, content: ex.content, extra: { actionType: ex.action.type, matched: ex.matchedContent } });
});

// ════════════════════════════════════════════════════════════════════════════════
//  START
// ════════════════════════════════════════════════════════════════════════════════
(async () => {
  await db.connect(config.mongoUri);
  await client.login(config.token).catch(err => {
    console.error("❌ Błąd logowania Discord:", err.message);
    process.exit(1);
  });
})();
