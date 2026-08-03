// ╔══════════════════════════════════════════════════════════════╗
// ║  Uruchom: node src/deploy-commands.js                       ║
// ║  Rejestruje komendy slash na serwerze (GUILD_ID)            ║
// ╚══════════════════════════════════════════════════════════════╝
const { REST, Routes, SlashCommandBuilder } = require("discord.js");
const config = require("./config");

const commands = [
  new SlashCommandBuilder()
    .setName("db-reset")
    .setDescription("🗑️ Resetuje bazę danych (usuwa WSZYSTKIE logi i statystyki serwera)")
    .addBooleanOption(opt =>
      opt.setName("potwierdzenie")
         .setDescription("Musisz wpisać TRUE aby potwierdzić reset — operacja jest nieodwracalna!")
         .setRequired(true)
    ),

  new SlashCommandBuilder()
    .setName("db-test")
    .setDescription("🔍 Testuje zgodność i stan bazy danych MongoDB"),

  new SlashCommandBuilder()
    .setName("db-stats")
    .setDescription("📊 Wyświetla statystyki bazy danych serwera"),

  new SlashCommandBuilder()
    .setName("stats")
    .setDescription("📈 Wyświetla statystyki aktywności użytkownika")
    .addUserOption(opt =>
      opt.setName("uzytkownik")
         .setDescription("Użytkownik do sprawdzenia (domyślnie: Ty)")
         .setRequired(false)
    ),
].map(cmd => cmd.toJSON());

const rest = new REST({ version: "10" }).setToken(config.token);

(async () => {
  try {
    console.log(`\n📡 Rejestruję ${commands.length} komend slash na serwerze ${config.guildId}...`);
    await rest.put(
      Routes.applicationGuildCommands(config.clientId, config.guildId),
      { body: commands }
    );
    console.log("✅ Komendy slash zarejestrowane pomyślnie!\n");
    console.log("Dostępne komendy:");
    commands.forEach(c => console.log(`  /${c.name} — ${c.description}`));
  } catch (err) {
    console.error("❌ Błąd rejestracji:", err);
  }
})();
