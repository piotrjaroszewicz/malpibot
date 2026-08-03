// ╔══════════════════════════════════════════════════════════════╗
// ║         DISCORD LOGGER BOT — commands/index.js             ║
// ║         Obsługa wszystkich komend slash                     ║
// ╚══════════════════════════════════════════════════════════════╝
const { EmbedBuilder } = require("discord.js");
const { resetDatabase, testDatabase, getGuildStats } = require("../db/database");
const { Stats } = require("../db/models");
const config = require("../config");

// ─── HELPER: SPRAWDŹ UPRAWNIENIA ────────────────────────────────────────────
function hasPermission(member) {
  if (!member) return false;
  if (config.adminRoleIds.length === 0) return true; // brak ograniczeń
  return (
    member.permissions.has("Administrator") ||
    config.adminRoleIds.some(id => member.roles.cache.has(id))
  );
}

// ─── HELPER: EMBED ──────────────────────────────────────────────────────────
function embed(color, title, desc) {
  return new EmbedBuilder()
    .setColor(color)
    .setTitle(title)
    .setDescription(desc)
    .setTimestamp()
    .setFooter({ text: config.footer.text });
}

// ════════════════════════════════════════════════════════════════════════════
//  /db-reset
// ════════════════════════════════════════════════════════════════════════════
async function handleDbReset(interaction) {
  if (!hasPermission(interaction.member)) {
    return interaction.reply({
      embeds: [embed(config.colors.error, "❌ Brak uprawnień", "Nie masz uprawnień do wykonania tej komendy.")],
      ephemeral: true,
    });
  }

  const confirmed = interaction.options.getBoolean("potwierdzenie");
  if (!confirmed) {
    return interaction.reply({
      embeds: [
        embed(
          config.colors.warning,
          "⚠️ Reset anulowany",
          "Aby potwierdzić reset, ustaw opcję `potwierdzenie` na **True**.\n\n> ⚠️ Operacja jest **nieodwracalna** — wszystkie logi i statystyki zostaną usunięte!"
        ),
      ],
      ephemeral: true,
    });
  }

  await interaction.deferReply({ ephemeral: false });

  // Embed "w trakcie"
  const processingEmbed = new EmbedBuilder()
    .setColor(config.colors.warning)
    .setTitle("⏳ Reset bazy danych w toku...")
    .setDescription("Usuwam wszystkie logi i statystyki. Proszę czekać...")
    .setTimestamp();

  await interaction.editReply({ embeds: [processingEmbed] });

  try {
    const guildId   = interaction.guildId;
    const guildName = interaction.guild.name;
    const resetBy   = `${interaction.user.tag} (${interaction.user.id})`;

    const { logsDeleted, statsDeleted, meta } = await resetDatabase(guildId, guildName, resetBy);

    const successEmbed = new EmbedBuilder()
      .setColor(config.colors.success)
      .setTitle("✅ Baza danych zresetowana")
      .setDescription("Baza danych została pomyślnie wyczyszczona i jest gotowa do zbierania nowych danych.")
      .addFields(
        { name: "🗑️ Usunięte logi",        value: `\`${logsDeleted}\``,                        inline: true },
        { name: "📊 Usunięte statystyki",   value: `\`${statsDeleted}\` użytkowników`,           inline: true },
        { name: "🔢 Liczba resetów",        value: `\`${meta.resetCount}\` (łącznie)`,           inline: true },
        { name: "👤 Zresetował",            value: `<@${interaction.user.id}>`,                  inline: true },
        { name: "📅 Data resetu",           value: `<t:${Math.floor(Date.now() / 1000)}:F>`,    inline: true },
        { name: "📡 Status",                value: "🟢 Bot zbiera logi od nowa",                 inline: true },
      )
      .setFooter({ text: config.footer.text })
      .setTimestamp();

    await interaction.editReply({ embeds: [successEmbed] });
  } catch (err) {
    console.error("[CMD] db-reset error:", err);
    await interaction.editReply({
      embeds: [embed(config.colors.error, "❌ Błąd resetu", `Wystąpił błąd: \`${err.message}\``)],
    });
  }
}

// ════════════════════════════════════════════════════════════════════════════
//  /db-test
// ════════════════════════════════════════════════════════════════════════════
async function handleDbTest(interaction) {
  if (!hasPermission(interaction.member)) {
    return interaction.reply({
      embeds: [embed(config.colors.error, "❌ Brak uprawnień", "Nie masz uprawnień do wykonania tej komendy.")],
      ephemeral: true,
    });
  }

  await interaction.deferReply({ ephemeral: false });

  const loadingEmbed = new EmbedBuilder()
    .setColor(config.colors.info)
    .setTitle("🔍 Testowanie bazy danych...")
    .setDescription("Uruchamiam diagnostykę — sprawdzam połączenie, kolekcje, indeksy i prędkość...\nMoże to potrwać chwilę.")
    .setTimestamp();

  await interaction.editReply({ embeds: [loadingEmbed] });

  try {
    const results  = await testDatabase(interaction.guildId);
    const allPass  = results.every(r => r.status === "✅");
    const hasWarn  = results.some(r => r.status === "⚠️");
    const hasFail  = results.some(r => r.status === "❌");

    const overallColor = hasFail ? config.colors.error : hasWarn ? config.colors.warning : config.colors.success;
    const overallTitle = hasFail ? "❌ Wykryto błędy bazy danych" : hasWarn ? "⚠️ Baza działa z ostrzeżeniami" : "✅ Baza danych w pełni sprawna";
    const overallDesc  = `Wykonano **${results.length}** testów diagnostycznych.`;

    const resultEmbed = new EmbedBuilder()
      .setColor(overallColor)
      .setTitle(overallTitle)
      .setDescription(overallDesc)
      .addFields(
        results.map(r => ({
          name:   `${r.status} ${r.name}`,
          value:  r.detail ? `\`${r.detail}\`` : "\u200b",
          inline: false,
        }))
      )
      .addFields({
        name:  "📋 Podsumowanie",
        value: [
          `✅ Przeszło: \`${results.filter(r => r.status === "✅").length}\``,
          `⚠️ Ostrzeżenia: \`${results.filter(r => r.status === "⚠️").length}\``,
          `❌ Błędy: \`${results.filter(r => r.status === "❌").length}\``,
        ].join("   "),
        inline: false,
      })
      .setFooter({ text: `${config.footer.text} | Test wykonany przez ${interaction.user.tag}` })
      .setTimestamp();

    await interaction.editReply({ embeds: [resultEmbed] });
  } catch (err) {
    console.error("[CMD] db-test error:", err);
    await interaction.editReply({
      embeds: [embed(config.colors.error, "❌ Błąd testu", `Wystąpił błąd podczas diagnostyki: \`${err.message}\``)],
    });
  }
}

// ════════════════════════════════════════════════════════════════════════════
//  /db-stats
// ════════════════════════════════════════════════════════════════════════════
async function handleDbStats(interaction) {
  await interaction.deferReply({ ephemeral: false });

  try {
    const { logsByCategory, totalLogs, totalUsers, meta } = await getGuildStats(interaction.guildId);

    const categoryEmojis = {
      message:         "💬",
      reaction:        "😄",
      member:          "👤",
      voice:           "🔊",
      channel:         "📌",
      thread:          "🧵",
      role:            "🎭",
      emoji:           "😀",
      invite:          "🔗",
      server:          "🏰",
      automod:         "🤖",
      scheduled_event: "📅",
      stage:           "🎙️",
      webhook:         "🔌",
      boost:           "💎",
      presence:        "🟢",
    };

    const catLines = logsByCategory.length
      ? logsByCategory.map(c => `${categoryEmojis[c._id] ?? "❓"} **${c._id}**: \`${c.count}\``).join("\n")
      : "_brak logów_";

    const statsEmbed = new EmbedBuilder()
      .setColor(config.colors.info)
      .setTitle("📊 Statystyki bazy danych")
      .setDescription(`Dane dla serwera **${interaction.guild.name}**`)
      .addFields(
        { name: "📋 Łączna liczba logów",    value: `\`${totalLogs}\``,    inline: true },
        { name: "👥 Śledzonych użytkowników", value: `\`${totalUsers}\``,   inline: true },
        { name: "🔄 Liczba resetów",         value: `\`${meta?.resetCount ?? 0}\``, inline: true },
        { name: "📅 Ostatni reset",          value: meta?.lastReset ? `<t:${Math.floor(new Date(meta.lastReset).getTime() / 1000)}:R>` : "_nigdy_", inline: true },
        { name: "👤 Zresetował",             value: meta?.resetBy ?? "_brak_", inline: true },
        { name: "🗃️ Wersja schematu",        value: `\`v${meta?.version ?? 1}\``, inline: true },
        { name: "📂 Logi według kategorii",  value: catLines, inline: false },
      )
      .setFooter({ text: config.footer.text })
      .setTimestamp();

    await interaction.editReply({ embeds: [statsEmbed] });
  } catch (err) {
    console.error("[CMD] db-stats error:", err);
    await interaction.editReply({
      embeds: [embed(config.colors.error, "❌ Błąd", `Nie udało się pobrać statystyk: \`${err.message}\``)],
    });
  }
}

// ════════════════════════════════════════════════════════════════════════════
//  /stats [uzytkownik]
// ════════════════════════════════════════════════════════════════════════════
async function handleStats(interaction) {
  await interaction.deferReply({ ephemeral: false });

  const target = interaction.options.getUser("uzytkownik") ?? interaction.user;

  try {
    const s = await Stats.findOne({ guildId: interaction.guildId, userId: target.id }).lean();

    if (!s) {
      return interaction.editReply({
        embeds: [
          embed(
            config.colors.warning,
            "⚠️ Brak danych",
            `Nie znaleziono statystyk dla <@${target.id}>.\nUżytkownik mógł jeszcze nie wykonać żadnych akcji od ostatniego resetu.`
          ),
        ],
      });
    }

    const statsEmbed = new EmbedBuilder()
      .setColor(config.colors.info)
      .setTitle(`📈 Statystyki użytkownika`)
      .setThumbnail(target.displayAvatarURL({ dynamic: true, size: 256 }))
      .setDescription(`<@${target.id}> \`${target.tag}\``)
      .addFields(
        // Wiadomości
        { name: "💬 Wiadomości ogółem",    value: `\`${s.messages.total}\``,   inline: true },
        { name: "🗑️ Usunięte wiadomości",  value: `\`${s.messages.deleted}\``, inline: true },
        { name: "✏️ Edytowane wiadomości", value: `\`${s.messages.edited}\``,  inline: true },

        // Reakcje
        { name: "😄 Reakcje dodane",   value: `\`${s.reactions.added}\``,   inline: true },
        { name: "😶 Reakcje usunięte", value: `\`${s.reactions.removed}\``, inline: true },
        { name: "\u200b",              value: "\u200b",                      inline: true },

        // Voice
        { name: "🎙️ Wejścia na voice",         value: `\`${s.voice.joins}\``,         inline: true },
        { name: "🔇 Opuszczenia voice",         value: `\`${s.voice.leaves}\``,        inline: true },
        { name: "🎤 Mute mikrofonu (własne)",   value: `\`${s.voice.selfMutes}\``,     inline: true },
        { name: "🎧 Deaf słuchawek (własne)",   value: `\`${s.voice.selfDeafs}\``,     inline: true },
        { name: "🔕 Mute przez moda",           value: `\`${s.voice.serverMutes}\``,   inline: true },
        { name: "🔇 Deaf przez moda",           value: `\`${s.voice.serverDeafs}\``,   inline: true },
        { name: "📡 Streamingów",               value: `\`${s.voice.streamings}\``,    inline: true },
        { name: "📷 Włączeń kamery",            value: `\`${s.voice.cameraToggles}\``, inline: true },
        { name: "\u200b",                       value: "\u200b",                        inline: true },

        // Moderacja
        { name: "🔨 Bany otrzymane",    value: `\`${s.moderation.bansReceived}\``,     inline: true },
        { name: "✅ Unbany",            value: `\`${s.moderation.unbansReceived}\``,   inline: true },
        { name: "⏱️ Timeouty",         value: `\`${s.moderation.timeoutsReceived}\``, inline: true },
        { name: "➕ Role dodane",       value: `\`${s.moderation.rolesAdded}\``,       inline: true },
        { name: "➖ Role usunięte",     value: `\`${s.moderation.rolesRemoved}\``,     inline: true },
        { name: "📝 Zmiany nicku",      value: `\`${s.moderation.nicknameChanges}\``,  inline: true },

        // Statusy
        { name: "🟢 Zmiany na Online",  value: `\`${s.presence.onlineCount}\``,     inline: true },
        { name: "⚫ Zmiany na Offline", value: `\`${s.presence.offlineCount}\``,    inline: true },
        { name: "🌙 Zmiany na Idle",    value: `\`${s.presence.idleCount}\``,       inline: true },
        { name: "🔴 Zmiany na DND",     value: `\`${s.presence.dndCount}\``,        inline: true },
        { name: "🎮 Zmiany aktywności", value: `\`${s.presence.activityChanges}\``, inline: true },
        { name: "\u200b",               value: "\u200b",                             inline: true },

        // Boost i daty
        { name: "💎 Boostów łącznie",     value: `\`${s.boosts.total}\``,                                                          inline: true },
        { name: "💎 Aktualnie boostuje",  value: s.boosts.current ? "✅ Tak" : "❌ Nie",                                            inline: true },
        { name: "\u200b",                 value: "\u200b",                                                                           inline: true },
        { name: "📅 Pierwszy log",        value: `<t:${Math.floor(new Date(s.firstSeen).getTime() / 1000)}:R>`,                    inline: true },
        { name: "📅 Ostatni log",         value: `<t:${Math.floor(new Date(s.lastSeen).getTime() / 1000)}:R>`,                     inline: true },
        { name: "\u200b",                 value: "\u200b",                                                                           inline: true },
      )
      .setFooter({ text: `${config.footer.text} | ID: ${target.id}` })
      .setTimestamp();

    await interaction.editReply({ embeds: [statsEmbed] });
  } catch (err) {
    console.error("[CMD] stats error:", err);
    await interaction.editReply({
      embeds: [embed(config.colors.error, "❌ Błąd", `Nie udało się pobrać statystyk: \`${err.message}\``)],
    });
  }
}

// ─── DISPATCHER ──────────────────────────────────────────────────────────────
async function handleInteraction(interaction) {
  if (!interaction.isChatInputCommand()) return;

  switch (interaction.commandName) {
    case "db-reset": return handleDbReset(interaction);
    case "db-test":  return handleDbTest(interaction);
    case "db-stats": return handleDbStats(interaction);
    case "stats":    return handleStats(interaction);
  }
}

module.exports = { handleInteraction };
