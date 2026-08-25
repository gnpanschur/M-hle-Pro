// Client-side game logic for Mühle Pro integrated with Central Lobby Base

document.addEventListener('DOMContentLoaded', () => {
    const socket = window.socketClient.socket;

    // DOM Elements
    const gameContainer = document.getElementById('game-container');
    const toastElem = document.getElementById('toast');

    // Fullscreen Button
    const btnFullscreen = document.getElementById('btn-fullscreen');
    if (btnFullscreen) {
        btnFullscreen.addEventListener('click', () => {
            if (!document.fullscreenElement) {
                document.documentElement.requestFullscreen().catch(err => {
                    console.log(`Error attempting to enable fullscreen: ${err.message}`);
                });
            } else {
                document.exitFullscreen();
            }
        });
    }

    // Exit Button
    const btnExit = document.getElementById('btn-exit');
    if (btnExit) {
        btnExit.addEventListener('click', () => {
            if (confirm('Willst du das Spiel wirklich verlassen und zur Lobby zurückkehren?')) {
                window.socketClient.leaveRoom();
                location.reload();
            }
        });
    }

    // Info Modal
    const btnInfo = document.getElementById('btn-info');
    const infoModal = document.getElementById('info-modal');
    const closeInfo = document.getElementById('close-info');

    if (btnInfo && infoModal && closeInfo) {
        btnInfo.addEventListener('click', () => {
            infoModal.style.display = 'flex';
        });

        closeInfo.addEventListener('click', () => {
            infoModal.style.display = 'none';
        });

        window.addEventListener('click', (event) => {
            if (event.target === infoModal) {
                infoModal.style.display = 'none';
            }
        });
    }

    // Toast helper
    function showToast(msg) {
        if (!toastElem) return;
        toastElem.innerText = msg;
        toastElem.classList.add('show');
        setTimeout(() => {
            toastElem.classList.remove('show');
        }, 3000);
    }

    socket.on('action-error', (msg) => {
        showToast(msg);
    });

    socket.on('error', (msg) => {
        showToast(msg);
    });

    // Game State Variables
    let myPlayerId = null;
    let myColor = null;
    let gameState = null;
    let selectedNode = null;

    // Triggered on game start
    window.startMuehleGame = function(roomState) {
        document.body.classList.add('in-game');
        myPlayerId = window.socketClient.socketId;
        initBoard();
    };

    socket.on('game-started', () => {
        document.body.classList.add('in-game');
        myPlayerId = window.socketClient.socketId;
        initBoard();
    });

    // ====== GAME BOARD LOGIC ====== //
    const nodesContainer = document.getElementById('nodes');
    const p1NameElem = document.getElementById('p1-name');
    const p1PiecesElem = document.getElementById('p1-pieces');
    const p1ScoreElem = document.getElementById('p1-score');
    const p2NameElem = document.getElementById('p2-name');
    const p2PiecesElem = document.getElementById('p2-pieces');
    const p2ScoreElem = document.getElementById('p2-score');
    const statusElem = document.getElementById('game-status');
    const instructionsElem = document.getElementById('game-instructions');
    const btnRestart = document.getElementById('btn-restart-game');

    if (btnRestart) {
        btnRestart.addEventListener('click', () => {
            socket.emit('restart-game');
        });
    }

    const nodePositions = [
        { x: 5, y: 5 }, { x: 50, y: 5 }, { x: 95, y: 5 },
        { x: 95, y: 50 }, { x: 95, y: 95 }, { x: 50, y: 95 },
        { x: 5, y: 95 }, { x: 5, y: 50 },
        { x: 18, y: 18 }, { x: 50, y: 18 }, { x: 82, y: 18 },
        { x: 82, y: 50 }, { x: 82, y: 82 }, { x: 50, y: 82 },
        { x: 18, y: 82 }, { x: 18, y: 50 },
        { x: 31, y: 31 }, { x: 50, y: 31 }, { x: 69, y: 31 },
        { x: 69, y: 50 }, { x: 69, y: 69 }, { x: 50, y: 69 },
        { x: 31, y: 69 }, { x: 31, y: 50 }
    ];

    let nodeElements = [];

    function initBoard() {
        if (!nodesContainer) return;
        nodesContainer.innerHTML = '';
        nodeElements = [];
        nodePositions.forEach((pos, i) => {
            const el = document.createElement('div');
            el.className = 'node';
            el.style.left = `${pos.x}%`;
            el.style.top = `${pos.y}%`;
            el.dataset.index = i;
            el.addEventListener('click', () => handleNodeClick(i));
            nodesContainer.appendChild(el);
            nodeElements.push(el);
        });
    }

    socket.on('update-state', (state) => {
        gameState = state;
        myPlayerId = window.socketClient.socketId;

        // Determine colors
        const players = Object.values(state.players);
        const me = players.find(p => p.id === myPlayerId);
        myColor = me ? me.color : null;

        const p1 = players.find(p => p.color === 'white') || players[0];
        const p2 = players.find(p => p.color === 'black') || players[1];

        if (p1 && p1NameElem) p1NameElem.innerText = p1.name;
        if (p2 && p2NameElem) p2NameElem.innerText = p2.name;

        // Display match scores
        const p1Score = state.matchScore && p1 && state.matchScore[p1.id] !== undefined ? state.matchScore[p1.id] : 0;
        const p2Score = state.matchScore && p2 && state.matchScore[p2.id] !== undefined ? state.matchScore[p2.id] : 0;
        if (p1ScoreElem) p1ScoreElem.innerText = `Punkte: ${p1Score}`;
        if (p2ScoreElem) p2ScoreElem.innerText = `Punkte: ${p2Score}`;

        // Display piece counts
        if (state.phase === 'SETTING') {
            if (p1PiecesElem && p1) p1PiecesElem.innerText = p1.unplacedPieces;
            if (p2PiecesElem && p2) p2PiecesElem.innerText = p2.unplacedPieces;
        } else {
            if (p1PiecesElem && p1) p1PiecesElem.innerText = p1.piecesOnBoard;
            if (p2PiecesElem && p2) p2PiecesElem.innerText = p2.piecesOnBoard;
        }

        // Status Message (Eigenes Schriftfeld unter dem Header)
        if (statusElem) {
            statusElem.className = 'turn-banner';
            if (state.status === 'GAME_OVER') {
                const winnerName = state.players[state.winner] ? state.players[state.winner].name : 'Niemand';
                statusElem.innerText = `🏆 Spiel beendet! Sieger: ${winnerName} (${state.endReason})`;
                statusElem.classList.add('turn-banner-over');
            } else if (state.turn === myPlayerId) {
                if (state.waitingForCapture) {
                    statusElem.innerText = "⚡ MÜHLE! Gegn. Stein wählen";
                    statusElem.classList.add('turn-banner-capture');
                } else {
                    statusElem.innerText = "🎯 DU BIST AM ZUG!";
                    statusElem.classList.add('turn-banner-my-turn');
                }
            } else {
                statusElem.innerText = "⏳ GEGNER AM ZUG...";
                statusElem.classList.add('turn-banner-opp-turn');
            }
        }

        // Setup dynamic instructions
        let instructionText = "";
        if (state.status === 'GAME_OVER') {
            instructionText = "🏆 Das Spiel ist vorbei! Klicke auf 'Neues Spiel starten', um direkt die nächste Runde im selben Raum zu spielen.";
            if (btnRestart) btnRestart.style.display = 'block';
        } else {
            if (btnRestart) btnRestart.style.display = 'none';
            if (state.turn === myPlayerId) {
                if (state.waitingForCapture) {
                    instructionText = "💡 **Tipp:** Du hast eine Mühle geschlossen! Klicke auf einen gegnerischen Stein, um ihn vom Feld zu nehmen. Steine aus einer geschlossenen Mühle darfst du nur entfernen, wenn keine anderen mehr übrig sind.";
                } else if (state.phase === 'SETTING') {
                    instructionText = "💡 **Tipp:** Deine Setz-Phase. Klicke auf einen leeren (schwarzen) Punkt, um dort einen deiner Spielsteine zu platzieren. Versuche, drei in eine Reihe (Mühle) zu bekommen!";
                } else {
                    const myPieces = me ? me.piecesOnBoard : 0;
                    if (myPieces <= 3) {
                        instructionText = "💡 **Tipp:** Du hast nur noch 3 Steine! Du bist nun in der Sprung-Phase. Wähle erst einen eigenen Stein an und klicke dann auf einen *beliebigen* freien Platz auf dem Spielfeld.";
                    } else {
                        instructionText = "💡 **Tipp:** Zieh-Phase. Klicke zuerst auf einen deiner Steine, den du bewegen willst, und danach auf einen leeren benachbarten schwarzen Punkt, um dorthin zu ziehen.";
                    }
                }
            } else {
                instructionText = "⏳ Dein Gegner ist am Zug. Überlege dir schon mal deinen nächsten Schritt!";
            }
        }

        if (instructionsElem) {
            instructionsElem.innerHTML = instructionText.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>').replace(/\*(.*?)\*/g, '<em>$1</em>');
        }

        // Reset selection if not my turn
        if (state.turn !== myPlayerId) {
            selectedNode = null;
        }

        renderBoard();
    });

    function renderBoard() {
        if (!gameState) return;

        nodeElements.forEach((el, i) => {
            const color = gameState.board[i];
            el.className = 'node'; // reset

            if (color === 'white') el.classList.add('piece-white');
            else if (color === 'black') el.classList.add('piece-black');

            if (i === selectedNode) el.classList.add('selected');

            if (gameState.turn === myPlayerId && gameState.waitingForCapture) {
                const oppColor = myColor === 'white' ? 'black' : 'white';
                if (color === oppColor) {
                    el.classList.add('highlight-capture');
                }
            }
        });
    }

    function handleNodeClick(index) {
        if (!gameState || gameState.status !== 'ACTIVE' || gameState.turn !== myPlayerId) return;

        if (gameState.waitingForCapture) {
            const oppColor = myColor === 'white' ? 'black' : 'white';
            if (gameState.board[index] === oppColor) {
                socket.emit('player-action', { type: 'CAPTURE', index });
            }
            return;
        }

        if (gameState.phase === 'SETTING') {
            if (gameState.board[index] === null) {
                socket.emit('player-action', { type: 'PLACE', index });
            }
        } else if (gameState.phase === 'MOVING' || gameState.phase === 'FLYING') {
            if (gameState.board[index] === myColor) {
                selectedNode = index;
                renderBoard();
            } else if (gameState.board[index] === null && selectedNode !== null) {
                socket.emit('player-action', { type: 'MOVE', from: selectedNode, to: index });
                selectedNode = null;
            }
        }
    }
});
