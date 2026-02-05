document.addEventListener('DOMContentLoaded', () => {
    // Elements
    const wheel = document.getElementById('wheel');
    const spinBtn = document.getElementById('spinBtn');
    const resultDisplay = document.getElementById('result');
    const resultValue = document.getElementById('resultValue');
    const rim = document.getElementById('rim');
    const markerContainer = document.getElementById('markerContainer');
    const powerMeter = document.getElementById('powerMeter');
    const historyList = document.getElementById('historyList');
    const centerKnob = document.querySelector('.center-knob');
    const adminModal = document.getElementById('adminModal');
    const adminOptions = document.getElementById('adminOptions');

    // Setup Elements
    const setupScreen = document.getElementById('setupScreen');
    const slotQtyInput = document.getElementById('slotQty');
    const slotsEditor = document.getElementById('slotsEditor');
    const btnGenerate = document.getElementById('btnGenerate');
    const btnRandom = document.getElementById('btnRandom');
    const btnConfirm = document.getElementById('btnConfirm');
    const btnAdminCancel = document.getElementById('btnAdminCancel');

    let segments = [];
    let segmentAngle = 0;
    let currentRotation = 0;
    let audioCtx = null;
    let isSpinning = false;
    let history = [];
    let nextWinner = null;
    let chargePower = 0;
    let chargeInterval = null;

    // --- SISTEMA DE SETUP ---

    function generateSlots() {
        const qty = parseInt(slotQtyInput.value);
        if (isNaN(qty) || qty < 2 || qty > 100) return alert("Por favor, escolha entre 2 e 100 números.");

        slotsEditor.innerHTML = '';
        for (let i = 0; i < qty; i++) {
            const field = document.createElement('div');
            field.className = 'slot-field';

            const label = document.createElement('span');
            label.style.fontSize = '0.6rem';
            label.style.color = '#555';
            label.innerText = `POS ${i + 1}`;

            const input = document.createElement('input');
            input.type = 'text';
            input.value = (i + 1).toString().padStart(2, '0');
            input.dataset.index = i;

            field.appendChild(label);
            field.appendChild(input);
            slotsEditor.appendChild(field);
        }
    }

    function fillRandom() {
        const inputs = slotsEditor.querySelectorAll('input');
        inputs.forEach(input => {
            input.value = Math.floor(Math.random() * 99 + 1).toString().padStart(2, '0');
        });
    }

    function confirmSetup() {
        const inputs = slotsEditor.querySelectorAll('input');
        if (inputs.length === 0) return alert("Gere os campos primeiro!");

        segments = Array.from(inputs).map((input, i) => ({
            number: input.value || '00',
            color: i % 2 === 0 ? 'red' : 'black'
        }));

        segmentAngle = 360 / segments.length;
        initWheel();

        setupScreen.classList.add('exit-portal');
        setTimeout(() => {
            setupScreen.style.display = 'none';
        }, 800);
    }

    // Event Listeners for Setup
    if (btnGenerate) btnGenerate.addEventListener('click', generateSlots);
    if (btnRandom) btnRandom.addEventListener('click', fillRandom);
    if (btnConfirm) btnConfirm.addEventListener('click', confirmSetup);

    // Initial Trigger
    if (slotQtyInput) generateSlots();

    // --- VICIADO / ADMIN ---
    let secretClicks = 0;
    let lastClickTime = 0;

    if (centerKnob) {
        centerKnob.addEventListener('click', () => {
            const now = Date.now();
            if (now - lastClickTime > 500) secretClicks = 0;
            secretClicks++;
            lastClickTime = now;

            if (secretClicks === 2) {
                openAdmin();
                secretClicks = 0;
                centerKnob.style.boxShadow = "0 0 30px var(--gold)";
                setTimeout(() => centerKnob.style.boxShadow = "0 5px 20px rgba(0,0,0,0.8)", 300);
            }
        });
    }

    function openAdmin() {
        adminOptions.innerHTML = '';
        segments.forEach(seg => {
            const btn = document.createElement('div');
            btn.className = 'admin-opt';
            if (seg.number === nextWinner) btn.classList.add('selected');
            btn.innerText = seg.number;
            btn.onclick = () => {
                nextWinner = seg.number;
                closeAdmin();
            };
            adminOptions.appendChild(btn);
        });
        adminModal.style.display = 'flex';
    }

    function closeAdmin() {
        adminModal.style.display = 'none';
    }

    if (btnAdminCancel) btnAdminCancel.addEventListener('click', closeAdmin);

    // --- POWER SYSTEM ---
    function startCharge() {
        if (isSpinning) return;
        chargePower = 0;
        powerMeter.style.width = '0%';
        rim.classList.add('charging');
        chargeInterval = setInterval(() => {
            if (chargePower < 100) {
                chargePower += 2;
                powerMeter.style.width = chargePower + '%';
                rim.style.filter = `brightness(${1 + chargePower / 100})`;
            }
        }, 20);
    }

    function endCharge() {
        if (isSpinning || !chargeInterval) return;
        clearInterval(chargeInterval);
        chargeInterval = null;
        rim.classList.remove('charging');
        rim.style.filter = '';
        spin(chargePower);
    }

    if (spinBtn) {
        spinBtn.addEventListener('mousedown', startCharge);
        spinBtn.addEventListener('mouseup', endCharge);
        spinBtn.addEventListener('mouseleave', endCharge);
        spinBtn.addEventListener('touchstart', (e) => { e.preventDefault(); startCharge(); });
        spinBtn.addEventListener('touchend', (e) => { e.preventDefault(); endCharge(); });
    }

    // --- AUDIO & CORE ---
    function initAudio() {
        if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }

    function playClickSound(velocity = 1) {
        if (!audioCtx) return;
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(600 + (Math.random() * 100), audioCtx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(100, audioCtx.currentTime + 0.04);
        const vol = Math.min(0.05, 0.01 + (velocity * 0.01));
        gain.gain.setValueAtTime(vol, audioCtx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.04);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start();
        osc.stop(audioCtx.currentTime + 0.05);
    }

    function playWinSound() {
        if (!audioCtx) return;
        const now = audioCtx.currentTime;
        const notes = [523.25, 659.25, 783.99, 1046.50];
        notes.forEach((freq, i) => {
            const osc = audioCtx.createOscillator();
            const gain = audioCtx.createGain();
            osc.type = 'square';
            osc.frequency.value = freq;
            gain.gain.setValueAtTime(0, now + i * 0.1);
            gain.gain.linearRampToValueAtTime(0.05, now + i * 0.1 + 0.05);
            gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.1 + 0.3);
            osc.connect(gain);
            gain.connect(audioCtx.destination);
            osc.start(now + i * 0.1);
            osc.stop(now + i * 0.1 + 0.4);
        });
    }

    function initWheel() {
        wheel.innerHTML = '';
        let gradient = "conic-gradient(";
        segments.forEach((seg, i) => {
            const startAngle = i * segmentAngle;
            const endAngle = (i + 1) * segmentAngle;
            const color = seg.color === 'red' ? 'var(--red)' : 'var(--dark-panel)';
            gradient += `${color} ${startAngle}deg ${endAngle}deg${i === segments.length - 1 ? "" : ", "}`;
        });
        gradient += ")";
        wheel.style.background = gradient;

        segments.forEach((segment, index) => {
            const angle = (index * segmentAngle);
            const divider = document.createElement('div');
            divider.className = 'divider';
            divider.style.transform = `rotate(${angle}deg)`;
            wheel.appendChild(divider);

            const el = document.createElement('div');
            el.className = 'number';
            el.innerHTML = `<span>${segment.number}</span>`;
            el.setAttribute('data-val', segment.number);
            const centerAngle = angle + (segmentAngle / 2);
            const radius = segments.length > 20 ? -145 : -125;
            el.style.transform = `rotate(${centerAngle}deg) translateY(${radius}px) rotate(-${centerAngle}deg)`;
            if (segments.length > 20) el.style.fontSize = '12px';
            if (segments.length > 40) el.style.fontSize = '10px';
            wheel.appendChild(el);
        });

        if (!nextWinner || !segments.find(s => s.number === nextWinner)) {
            nextWinner = segments[0].number;
        }
    }

    function initLights() {
        const totalBulbs = 24;
        const angleStep = 360 / totalBulbs;
        for (let i = 0; i < totalBulbs; i++) {
            const bulb = document.createElement('div');
            bulb.className = 'bulb';
            bulb.style.transform = `rotate(${i * angleStep}deg) translateY(-205px)`;
            rim.appendChild(bulb);
        }
        let activeLight = 0;
        setInterval(() => {
            const bulbs = document.querySelectorAll('.bulb');
            if (bulbs.length) {
                bulbs.forEach(b => b.classList.remove('on'));
                for (let k = 0; k < 3; k++) {
                    bulbs[(activeLight + k) % totalBulbs].classList.add('on');
                }
                activeLight++;
            }
        }, 80);
    }

    function spin(power = 50) {
        if (isSpinning) return;
        initAudio();
        if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume();

        isSpinning = true;
        spinBtn.disabled = true;
        spinBtn.innerText = "EXECUTANDO...";
        resultDisplay.classList.remove('show');
        resultValue.innerText = "??";

        document.querySelectorAll('.winner-glow').forEach(el => el.classList.remove('winner-glow'));

        const targetIndex = segments.findLastIndex(s => s.number === nextWinner);
        const targetSliceAngle = (targetIndex * segmentAngle) + (segmentAngle / 2);
        const randomOffset = (Math.random() - 0.5) * (segmentAngle * 0.7);
        const finalAngle = (360 - targetSliceAngle + randomOffset);

        const fullSpins = 8 + Math.floor(power / 10);
        const totalRotationTarget = (currentRotation - (currentRotation % 360)) + (fullSpins * 360) + finalAngle;
        const duration = 7000 + (power * 30);

        wheel.style.transition = 'none';
        let startTime = null;
        let lastSegmentIndex = -1;
        const startRotation = currentRotation;

        function step(timestamp) {
            if (!startTime) startTime = timestamp;
            const elapsed = timestamp - startTime;
            const progress = Math.min(elapsed / duration, 1);
            const ease = 1 - Math.pow(1 - progress, 5);
            const currentPos = startRotation + (totalRotationTarget - startRotation) * ease;
            wheel.style.transform = `rotate(${currentPos}deg)`;

            const velocity = 1 - progress;
            const scanlines = document.querySelector('.scanlines');
            if (scanlines) scanlines.style.opacity = (0.3 + velocity * 0.7).toString();

            const pointerPosInWheel = (360 - (currentPos % 360)) % 360;
            const currentSegmentIndex = Math.floor(pointerPosInWheel / segmentAngle);

            if (currentSegmentIndex !== lastSegmentIndex) {
                lastSegmentIndex = currentSegmentIndex;
                markerContainer.classList.remove('bump');
                void markerContainer.offsetWidth;
                markerContainer.classList.add('bump');

                if (velocity > 0.6) markerContainer.classList.add('vibrating');
                else markerContainer.classList.remove('vibrating');

                if (velocity > 0.01) {
                    playClickSound(velocity * 2);
                    if (velocity > 0.15) createSpark();
                }

                const marker = markerContainer.querySelector('.marker');
                const segment = segments[currentSegmentIndex];
                const glowColor = segment.color === 'red' ? 'rgba(192, 57, 43, 0.8)' : 'var(--gold)';
                marker.style.filter = `brightness(${1 + velocity * 1.5}) drop-shadow(0 0 ${15 * velocity}px ${glowColor})`;
                setTimeout(() => marker.style.filter = '', 40);
            }

            if (progress < 1) requestAnimationFrame(step);
            else {
                currentRotation = totalRotationTarget;
                finishSpin(nextWinner);
            }
        }
        requestAnimationFrame(step);
    }

    function finishSpin(winner) {
        isSpinning = false;
        spinBtn.disabled = false;
        spinBtn.innerText = "INICIAR GIRO";
        markerContainer.classList.remove('ticking', 'vibrating');
        powerMeter.style.width = '0%';
        createConfetti();
        playWinSound();
        setTimeout(() => {
            resultValue.innerText = winner;
            resultDisplay.classList.add('show');
            document.querySelectorAll('.number').forEach(num => {
                if (num.getAttribute('data-val') === winner) num.classList.add('winner-glow');
            });
            updateHistory(winner);
        }, 300);
    }

    function updateHistory(winnerNumber) {
        const segment = segments.find(s => s.number === winnerNumber);
        const item = { number: winnerNumber, color: segment ? segment.color : 'red' };
        history.unshift(item);
        if (history.length > 5) history.pop();
        historyList.innerHTML = '';
        history.forEach(entry => {
            const div = document.createElement('div');
            div.className = `history-item ${entry.color}`;
            div.innerText = entry.number;
            historyList.appendChild(div);
        });
    }

    function createConfetti() {
        const colors = ['#ffd700', '#ffffff', '#333'];
        for (let i = 0; i < 30; i++) {
            const conf = document.createElement('div');
            conf.className = 'confetti';
            conf.style.left = Math.random() * 100 + 'vw';
            conf.style.backgroundColor = colors[Math.floor(Math.random() * colors.length)];
            conf.style.animationDuration = (Math.random() * 2 + 1) + 's';
            document.body.appendChild(conf);
            setTimeout(() => conf.remove(), 3000);
        }
    }

    function createSpark() {
        const spark = document.createElement('div');
        spark.className = 'spark-particle';
        spark.style.position = 'absolute';
        spark.style.top = '15px';
        spark.style.left = '50%';
        spark.style.width = '3px';
        spark.style.height = '3px';
        spark.style.backgroundColor = '#fff';
        spark.style.boxShadow = '0 0 10px var(--gold), 0 0 5px #fff';
        spark.style.borderRadius = '50%';
        spark.style.zIndex = '2000';
        spark.style.pointerEvents = 'none';

        const angle = (Math.random() - 0.5) * 120;
        const velocityX = Math.sin(angle * Math.PI / 180) * (3 + Math.random() * 5);
        let velocityY = - (2 + Math.random() * 4);
        const gravity = 0.4;
        rim.appendChild(spark);

        let posX = 0;
        let posY = 0;
        function updateSpark() {
            velocityY += gravity;
            posX += velocityX;
            posY += velocityY;
            spark.style.transform = `translate(${posX}px, ${posY}px)`;
            spark.style.opacity = parseFloat(spark.style.opacity || 1) - 0.05;
            if (parseFloat(spark.style.opacity) > 0) requestAnimationFrame(updateSpark);
            else spark.remove();
        }
        spark.style.opacity = '1';
        requestAnimationFrame(updateSpark);
    }

    initLights();
});
