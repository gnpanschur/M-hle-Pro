/**
 * Clientseitige Konfiguration für Mühle Pro
 */
const GAME_LOBBY_CONFIG = {
  // Name & Branding des Spiels
  gameTitle: 'MÜHLE PRO',
  logoLetters: [
    { text: 'M', color: 'blue' },
    { text: 'Ü', color: 'yellow' },
    { text: 'H', color: 'green' },
    { text: 'L', color: 'red' },
    { text: 'E', color: 'blue' }
  ],
  subtitle: 'Klassisches Real-Time Multiplayer Mühlespiel',

  // Lobby-Parameter
  minPlayers: 2,
  maxPlayers: 2,
  
  // Storage Key für den Spielernamen
  storageKeyName: 'muehle_player_name',

  // Feature Flags
  enableWhatsAppShare: true,
  enableCopyCode: true,
  enableReadySystem: true,

  // Ziel-URL oder Screen nach Spielstart
  onGameStart: function(roomState) {
    console.log('[Lobby] Game started event received for Mühle Pro! Room:', roomState);
    if (typeof window.startMuehleGame === 'function') {
      window.startMuehleGame(roomState);
    }
  }
};

if (typeof window !== 'undefined') {
  window.GAME_LOBBY_CONFIG = GAME_LOBBY_CONFIG;
}
