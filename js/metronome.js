let audioContext = null;
let isPlaying = false;
let nextNoteTime = 0.0;
let currentBeat = 0;
let timerID = null;

const slider = document.getElementById('bpm-slider');
const bpmValue = document.getElementById('bpm-value');
const numeradorInput = document.getElementById('numerador');
const subdivisionInput = document.getElementById('subdivision');
const dotsContainer = document.getElementById('visual-dots');
const startStopBtn = document.getElementById('start-stop');

// Valida o numerador entre 1 e 32
function getValidNumerador() {
    let val = parseInt(numeradorInput.value);
    if (isNaN(val) || val < 1) return 1;
    if (val > 32) {
        numeradorInput.value = 32;
        return 32;
    }
    return val;
}

// Sanitização de input e suporte a ponto (Android)
function handleSubdivisionInput(e) {
    // 1. Converte pontos em vírgulas
    let value = e.target.value.replace(/\./g, ',');
    
    // 2. Remove caracteres proibidos
    let sanitized = value.replace(/[^0-9,]/g, '');
    
    // 3. Limpa vírgulas duplicadas
    sanitized = sanitized.replace(/,+/g, ',');
    
    e.target.value = sanitized;

    // 4. Validação de soma
    const numerador = getValidNumerador();
    const groups = sanitized.split(',').filter(x => x !== '').map(Number);
    const sum = groups.reduce((a, b) => a + b, 0);

    if (sum > numerador) {
        subdivisionInput.classList.add('invalid-input');
    } else {
        subdivisionInput.classList.remove('invalid-input');
    }
}

function updateDots() {
    dotsContainer.innerHTML = '';
    const total = getValidNumerador();
    for (let i = 0; i < total; i++) {
        const dot = document.createElement('div');
        dot.classList.add('dot');
        dotsContainer.appendChild(dot);
    }
}

// Event Listeners
updateDots();
numeradorInput.addEventListener('input', updateDots);
subdivisionInput.addEventListener('input', handleSubdivisionInput);

slider.oninput = function() {
    bpmValue.innerHTML = this.value;
};

// Gerenciador de Áudio
function scheduleNote(beatNumber, time) {
    const osc = audioContext.createOscillator();
    const envelope = audioContext.createGain();
    const subValue = subdivisionInput.value;
    const numerador = getValidNumerador();
    
    let frequency = 600; 

    // Acento no primeiro tempo
    if (beatNumber === 0) {
        frequency = 1200; 
    } 
    // Acentos de subdivisão
    else if (subValue) {
        const groups = subValue.split(',').filter(x => x !== '').map(Number);
        let sum = 0;
        for (let g of groups) {
            if (beatNumber === sum && sum !== 0 && sum < numerador) {
                frequency = 900;
                break;
            }
            sum += g;
        }
    }

    osc.frequency.value = frequency;
    envelope.gain.setValueAtTime(1, time);
    envelope.gain.exponentialRampToValueAtTime(0.001, time + 0.05);
    osc.connect(envelope);
    envelope.connect(audioContext.destination);
    osc.start(time);
    osc.stop(time + 0.05);

    // Sincronia visual
    const dots = document.querySelectorAll('.dot');
    const delay = (time - audioContext.currentTime) * 1000;
    setTimeout(() => {
        dots.forEach(d => d.classList.remove('active'));
        if (dots[beatNumber]) dots[beatNumber].classList.add('active');
    }, delay);
}

function scheduler() {
    while (nextNoteTime < audioContext.currentTime + 0.1) {
        scheduleNote(currentBeat, nextNoteTime);
        nextInQueue();
    }
    timerID = setTimeout(scheduler, 25.0);
}

function nextInQueue() {
    const bpm = parseFloat(slider.value);
    const numerador = getValidNumerador();
    const secondsPerBeat = 60.0 / bpm;
    nextNoteTime += secondsPerBeat;
    currentBeat = (currentBeat + 1) % numerador;
}

startStopBtn.onclick = function() {
    if (!audioContext) audioContext = new (window.AudioContext || window.webkitAudioContext)();

    isPlaying = !isPlaying;

    if (isPlaying) {
        currentBeat = 0;
        nextNoteTime = audioContext.currentTime + 0.05;
        startStopBtn.textContent = "STOP";
        startStopBtn.classList.add('playing');
        scheduler();
    } else {
        clearTimeout(timerID);
        startStopBtn.textContent = "START";
        startStopBtn.classList.remove('playing');
        document.querySelectorAll('.dot').forEach(d => d.classList.remove('active'));
    }
};