// ╔══════════════════════════════════════════════════════════════╗
// ║         DISCORD LOGGER BOT — config.js                     ║
// ╚══════════════════════════════════════════════════════════════╝
require("dotenv").config({ path: require("path").join(__dirname, "../.env") });

module.exports = {
  // ─── TOKENY / ID (z .env) ────────────────────────────────────
  token:        process.env.DISCORD_TOKEN,
  clientId:     process.env.CLIENT_ID,
  guildId:      process.env.GUILD_ID,
  mongoUri:     process.env.MONGODB_URI,
  logChannelId: process.env.LOG_CHANNEL_ID,
  prefix:       process.env.PREFIX || "!",

  // ─── KOMENDY SLASH — DOZWOLONE ROLE ─────────────────────────
  // ID rol, które mogą używać komend /db-reset i /db-test
  // Zostaw puste [] aby wszyscy mogli (niezalecane!)
  adminRoleIds: [],

  // ─── KOLORY EMBEDOW ──────────────────────────────────────────
  colors: {
    messageDelete:     0xFF4757,
    messageBulkDelete: 0xC0392B,
    messageEdit:       0xFFA502,
    reactionAdd:       0x2ED573,
    reactionRemove:    0xFF6B81,
    typing:            0xDFE6E9,
    memberJoin:        0x2ED573,
    memberLeave:       0xFF6B81,
    memberBan:         0xFF0000,
    memberUnban:       0x7BED9F,
    nicknameChange:    0xA29BFE,
    statusChange:      0x74B9FF,
    activityChange:    0x6C5CE7,
    avatarChange:      0xA29BFE,
    roleAdd:           0x70A1FF,
    roleRemove:        0xECCC68,
    roleCreate:        0x6C5CE7,
    roleDelete:        0xE17055,
    voiceJoin:         0x55EFC4,
    voiceLeave:        0xFD79A8,
    voiceMove:         0xFDCB6E,
    voiceMute:         0xFF4757,
    voiceUnmute:       0x2ED573,
    channelCreate:     0x00B894,
    channelDelete:     0xD63031,
    channelEdit:       0x0984E3,
    emojiCreate:       0xFDCB6E,
    emojiDelete:       0xB2BEC3,
    inviteCreate:      0x00CEC9,
    inviteDelete:      0x636E72,
    guildUpdate:       0x6C5CE7,
    timeout:           0xFF7675,
    success:           0x00B894,
    error:             0xFF4757,
    warning:           0xFFA502,
    info:              0x5865F2,
    default:           0x5865F2,
  },

  // ─── WLACZANIE / WYLACZANIE ZDARZEN ─────────────────────────
  events: {
    messageDelete:       true,
    messageBulkDelete:   true,
    messageEdit:         true,
    reactionAdd:         true,
    reactionRemove:      true,
    reactionRemoveAll:   true,
    typingStart:         false,  // bardzo duzo eventow
    memberJoin:          true,
    memberLeave:         true,
    memberBan:           true,
    memberUnban:         true,
    nicknameChange:      true,
    roleUpdate:          true,
    timeout:             true,
    memberVerified:      true,
    avatarChange:        true,
    boostChange:         true,
    statusChange:        true,
    activityChange:      true,
    voiceState:          true,
    voiceMute:           true,
    voiceDeaf:           true,
    voiceServerMute:     true,
    voiceServerDeaf:     true,
    voiceStreaming:      true,
    voiceVideo:          true,
    voiceSuppress:       true,
    channelCreate:       true,
    channelDelete:       true,
    channelEdit:         true,
    channelPins:         true,
    threadCreate:        true,
    threadDelete:        true,
    threadUpdate:        true,
    threadMembersUpdate: true,
    roleCreate:          true,
    roleDelete:          true,
    roleEdit:            true,
    emojiUpdate:         true,
    stickerUpdate:       true,
    inviteCreate:        true,
    inviteDelete:        true,
    guildUpdate:         true,
    webhooksUpdate:      true,
    integrationsUpdate:  true,
    stageInstance:       true,
    scheduledEvent:      true,
    autoMod:             true,
    autoModAction:       true,
  },

  // ─── FILTROWANIE ─────────────────────────────────────────────
  filters: {
    ignoreBots:              true,
    ignoredChannels:         [],
    ignoredUsers:            [],
    minDeletedMessageLength: 0,
  },

  // ─── IKONY STATUSOW ──────────────────────────────────────────
  statusIcons: {
    online:    "🟢",
    idle:      "🌙",
    dnd:       "🔴",
    offline:   "⚫",
    streaming: "🟣",
  },

  footer: {
    text: "Logger Bota | Ultimate Edition",
  },
};
