const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');
const Game = require('./models/Game');
const LobbyManager = require('../backend/lobby/LobbyManager');
const LOBBY_EVENTS = require('../shared/constants/lobbyEvents');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

const PORT = process.env.PORT || 3000;

// Statische Dateien aus /public und /shared ausliefern
app.use(express.static(path.join(__dirname, '../public')));
app.use('/shared', express.static(path.join(__dirname, '../shared')));

// LobbyManager Instanz initialisieren für Mühle Pro (2 Spieler)
const lobbyManager = new LobbyManager(io, {
    gameId: 'muehle_pro',
    gameTitle: 'Mühle Pro',
    minPlayers: 2,
    maxPlayers: 2
});

// In-Memory Speicher für aktive Spiele (roomCode -> Game Instance)
const games = new Map();

// Callback, wenn in einem Lobby-Raum das Spiel gestartet wird
lobbyManager.onGameStart((room, hostSocketId) => {
    console.log(`[Server] Starte Mühle-Spiel für Raum ${room.code}`);
    
    if (room.players.length < 2) {
        console.error(`[Server] Fehler: Zu wenige Spieler im Raum ${room.code}`);
        return;
    }

    const player1Data = { id: room.players[0].id, name: room.players[0].name, color: 'white' };
    const player2Data = { id: room.players[1].id, name: room.players[1].name, color: 'black' };

    const game = new Game(room.code, player1Data, player2Data);
    games.set(room.code, game);

    // Initialen Spielzustand an alle Spieler im Raum senden
    io.to(room.code).emit('update-state', game.getState());
    console.log(`[Server] Mühle-Spiel ${room.code} erfolgreich initialisiert.`);
});

io.on('connection', (socket) => {
    console.log(`Neuer Client verbunden: ${socket.id}`);

    // Lobby-Socket Listener der zentralen Lobby-Basis verbinden
    lobbyManager.attachSocketListeners(socket);

    // In-Game Event: Zug / Aktion eines Spielers
    socket.on('player-action', (action) => {
        let currentGame = null;
        for (const game of games.values()) {
            if (game instanceof Game && game.players[socket.id]) {
                currentGame = game;
                break;
            }
        }

        if (!currentGame) return socket.emit('action-error', 'Kein aktives Spiel gefunden.');

        const result = currentGame.handleAction(socket.id, action);
        if (result.error) {
            socket.emit('action-error', result.error);
        } else {
            io.to(currentGame.id).emit('update-state', currentGame.getState());
        }
    });

    // In-Game Event: Neues Spiel im selben Raum starten
    socket.on('restart-game', () => {
        let currentGame = null;
        for (const game of games.values()) {
            if (game instanceof Game && game.players[socket.id]) {
                currentGame = game;
                break;
            }
        }

        if (!currentGame) return socket.emit('action-error', 'Kein aktives Spiel gefunden.');

        if (currentGame.status === 'GAME_OVER') {
            currentGame.restart();
            io.to(currentGame.id).emit('update-state', currentGame.getState());
            console.log(`[Server] Spiel ${currentGame.id} wurde neu gestartet.`);
        }
    });

    socket.on('disconnect', () => {
        console.log(`Client getrennt: ${socket.id}`);
        // Trennung wird von LobbyManager.handleDisconnect(socket.id) automatisch verarbeitet
    });
});

server.listen(PORT, () => {
    console.log(`Server läuft auf Port ${PORT}`);
});
