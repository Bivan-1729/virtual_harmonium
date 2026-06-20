const notesMap = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
// Standard Swara symbols across 3 octaves
const swaraLabels = ["S", "r", "R", "g", "G", "M", "T", "P", "d", "D", "n", "N"];

const thaats = {
    none:    [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], // All notes unlocked chromatically
    bilaval: [0, 2, 4, 5, 7, 9, 11], 
    kalyan:  [0, 2, 4, 6, 7, 9, 11], 
    bhairav: [0, 1, 4, 5, 7, 8, 11], 
    ashavari:[0, 2, 3, 5, 7, 8, 10], 
    kafi:    [0, 2, 3, 5, 7, 9, 10]  
};

const keyboard = document.getElementById('keyboard');
const baseScaleSelect = document.getElementById('base-scale');
const thaatSelect = document.getElementById('thaat-select');

// Track active audio instances globally by note identifier (e.g., "C4")
let playingAudioNodes = {};

const sustainControl = document.getElementById('sustain-control');
const sustainVal = document.getElementById('sustain-val');

sustainControl.oninput = () => {
    sustainVal.innerText = `${sustainControl.value}s`;
};

// Helper check to verify if a note is permitted under the current scale and Thaat configuration
function isNoteAllowed(noteName, targetOctave) {
    const activeThaatKey = thaatSelect.value;
    
    // If Thaat is set to 'none', all chromatic notes are completely unlocked!
    if (activeThaatKey === 'none') return true;
    
    const activeThaat = thaats[activeThaatKey] || thaats.none;
    const chromIdx = notesMap.indexOf(noteName);
    const baseIdx = notesMap.indexOf(baseScaleSelect.value);
    
    // Calculate position relative to the root scale marker
    const relativeSwaraIdx = (chromIdx - baseIdx + 12) % 12;
    return activeThaat.includes(relativeSwaraIdx);
}

// --- CORE PLAY ENGINE ---
function playPitchShiftedNote(noteName, targetOctave, isAutomatedNotation = false) {
    // HARD LOCK: Instantly reject playback if the note is outside the Thaat structure
    if (!isNoteAllowed(noteName, targetOctave)) return;

    const noteId = `${noteName}${targetOctave}`;
    if (playingAudioNodes[noteId] && !isAutomatedNotation) return;

    let sourceOctave = 4;
    let speed = 1.0;

    if (noteName === "C" && targetOctave === 5) {
        sourceOctave = 5;
    } else if (targetOctave === 3) {
        sourceOctave = 4;
        speed = 0.5;
    } else if (targetOctave === 5) {
        sourceOctave = 4;
        speed = 2.0;
    }

    const safeNoteName = encodeURIComponent(noteName);
    const filePath = `sounds/${safeNoteName}${sourceOctave}.m4a.mp4`;

    const audio = new Audio();
    audio.src = filePath + "?v=" + Date.now();
    audio.playbackRate = speed;
    audio.preload = "auto"; 
    
    if (!isAutomatedNotation) {
        audio.loop = true;
    }

    audio.play().catch(err => {
        console.error(`❌ LOAD ERROR: Could not find ${filePath}.`);
    });

    if (isAutomatedNotation) {
        const sustainTimeMs = parseFloat(sustainControl.value) * 1000;
        setTimeout(() => {
            triggerNoteFadeOut(audio);
        }, sustainTimeMs);
    } else {
        if (playingAudioNodes[noteId]) {
            playingAudioNodes[noteId].pause();
        }
        playingAudioNodes[noteId] = audio;
    }

    const keyEl = document.querySelector(`[data-note="${noteName}"][data-octave="${targetOctave}"]`);
    if(keyEl) {
        keyEl.classList.add('playing');
        if (isAutomatedNotation) {
            setTimeout(() => keyEl.classList.remove('playing'), 250);
        }
    }
}

// --- STOP ENGINE WITH SMOOTH FADE ---
function stopNoteWithFade(noteName, targetOctave) {
    const noteId = `${noteName}${targetOctave}`;
    const audio = playingAudioNodes[noteId];

    if (!audio) return;

    delete playingAudioNodes[noteId];
    triggerNoteFadeOut(audio);

    const keyEl = document.querySelector(`[data-note="${noteName}"][data-octave="${targetOctave}"]`);
    if(keyEl) keyEl.classList.remove('playing');
}

function triggerNoteFadeOut(audioInstance) {
    let fadeInterval = setInterval(() => {
        if (audioInstance.volume > 0.05) {
            audioInstance.volume -= 0.05;
        } else {
            clearInterval(fadeInterval);
            audioInstance.pause();
            audioInstance.remove();
        }
    }, 15);
}

// Render 36 Keys Spanning Octaves 3, 4, and 5
function renderKeyboard() {
    keyboard.innerHTML = '';
    const baseIdx = notesMap.indexOf(baseScaleSelect.value);
    const activeThaat = thaats[thaatSelect.value] || thaats.none;
    
    for (let i = 0; i < 36; i++) {
        const chromIdx = i % 12;
        const octaveOffset = Math.floor(i / 12); 
        const currentOctave = 3 + octaveOffset;
        const noteName = notesMap[chromIdx];
        
        const isBlack = noteName.includes('#');
        const key = document.createElement('div');
        key.className = `key ${isBlack ? 'black-key' : 'white-key'}`;
        key.dataset.note = noteName;
        key.dataset.octave = currentOctave;
        
        const relativeSwaraIdx = (chromIdx - baseIdx + 12) % 12;
        
        if (thaatSelect.value === 'none' || activeThaat.includes(relativeSwaraIdx)) {
            if (currentOctave === 3) {
                key.innerText = swaraLabels[relativeSwaraIdx] + "_";
            } else if (currentOctave === 5) {
                key.innerText = swaraLabels[relativeSwaraIdx] + "'";
            } else {
                key.innerText = swaraLabels[relativeSwaraIdx];
            }
            key.classList.remove('dimmed');
            key.classList.add('active-key'); // Applies dynamic highlighting styles
            
            // Map event bindings exclusively for valid notes
            key.onmousedown = (e) => {
                e.preventDefault();
                playPitchShiftedNote(noteName, currentOctave, false);
            };
            key.onmouseup = () => {
                stopNoteWithFade(noteName, currentOctave);
            };
            key.onmouseleave = () => {
                stopNoteWithFade(noteName, currentOctave);
            };
        } else {
            // HARD LOCK: Locked keys display no swara label, look dimmed, and accept no operations
            key.innerText = "";
            key.classList.add('dimmed');
            key.classList.remove('active-key');
            key.onmousedown = null;
            key.onmouseup = null;
            key.onmouseleave = null;
        }
        
        keyboard.appendChild(key);
    }
}

// Notation Playback Engine
document.getElementById('play-notation').onclick = async () => {
    const notation = document.getElementById('notation-input').value.trim().split(/\s+/);
    const bpm = document.getElementById('bpm').value;
    const interval = (60 / bpm) * 1000;
    
    const baseIdx = notesMap.indexOf(baseScaleSelect.value);

    for (const char of notation) {
        if (char === '|' || char === '') continue; 
        
        let octaveMod = 4;
        let cleanChar = char;
        
        if (char.includes("'")) {
            octaveMod = 5;
            cleanChar = char.replace("'", "");
        } else if (char.includes("_")) {
            octaveMod = 3;
            cleanChar = char.replace("_", "");
        }
        
        const swaraIdx = swaraLabels.indexOf(cleanChar);
        if (swaraIdx !== -1) {
            let targetChromIdx = baseIdx + swaraIdx;
            
            if (octaveMod === 5) targetChromIdx += 12;
            if (octaveMod === 3) targetChromIdx -= 12;
            
            const targetNote = notesMap[(targetChromIdx + 36) % 12];
            const targetOctave = 3 + Math.floor((targetChromIdx + 12) / 12);
            
            if (targetOctave >= 3 && targetOctave <= 5) {
                playPitchShiftedNote(targetNote, targetOctave, true);
            }
        }
        await new Promise(r => setTimeout(r, interval));
    }
};

baseScaleSelect.onchange = renderKeyboard;
thaatSelect.onchange = renderKeyboard;

renderKeyboard();

// Keyboard Mapping Configuration
const keyMap = {
    'z': { note: 'C',  octave: 3 }, 's': { note: 'C#', octave: 3 }, 'x': { note: 'D',  octave: 3 },
    'd': { note: 'D#', octave: 3 }, 'c': { note: 'E',  octave: 3 }, 'v': { note: 'F',  octave: 3 },
    'g': { note: 'F#', octave: 3 }, 'b': { note: 'G',  octave: 3 }, 'h': { note: 'G#', octave: 3 },
    'n': { note: 'A',  octave: 3 }, 'j': { note: 'A#', octave: 3 }, 'm': { note: 'B',  octave: 3 },

    'a': { note: 'C',  octave: 4 }, 'q': { note: 'C#', octave: 4 }, 'f': { note: 'D',  octave: 4 },
    'w': { note: 'D#', octave: 4 }, 'k': { note: 'E',  octave: 4 }, 'l': { note: 'F',  octave: 4 },
    'e': { note: 'F#', octave: 4 }, ';': { note: 'G',  octave: 4 }, 'r': { note: 'G#', octave: 4 },
    't': { note: 'A#', octave: 4 }, "'": { note: 'A',  octave: 4 }, '\\':{ note: 'B',  octave: 4 },

    '1': { note: 'C',  octave: 5 }, '2': { note: 'D',  octave: 5 }, '3': { note: 'E',  octave: 5 },
    '4': { note: 'F',  octave: 5 }, '5': { note: 'G',  octave: 5 }, '6': { note: 'A',  octave: 5 },
    '7': { note: 'B',  octave: 5 }, '8': { note: 'C',  octave: 5 }
};

const pressedKeys = new Set();

window.addEventListener('keydown', (event) => {
    if (document.activeElement.tagName === 'TEXTAREA' || document.activeElement.tagName === 'INPUT') {
        return;
    }

    const key = event.key.toLowerCase();

    if (keyMap[key] && !pressedKeys.has(key)) {
        const targetTarget = keyMap[key];
        
        // HARD LOCK Check: Exit immediately if the note isn't structurally playable
        if (!isNoteAllowed(targetTarget.note, targetTarget.octave)) return;

        pressedKeys.add(key);
        playPitchShiftedNote(targetTarget.note, targetTarget.octave, false);
    }
});

window.addEventListener('keyup', (event) => {
    if (document.activeElement.tagName === 'TEXTAREA' || document.activeElement.tagName === 'INPUT') {
        return;
    }

    const key = event.key.toLowerCase();

    if (keyMap[key]) {
        pressedKeys.delete(key);
        const targetTarget = keyMap[key];
        stopNoteWithFade(targetTarget.note, targetTarget.octave);
    }
});