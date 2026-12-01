(() => {
  'use strict';

  const MODES = {
    vault3: {
      label: '3-DIGIT VAULT',
      title: '3-Digit Vault',
      alphabet: '01234567'.split(''),
      slots: 3,
      security: '01 / STANDARD'
    },
    code4: {
      label: '4-DIGIT CODE',
      title: '4-Digit Code',
      alphabet: '0123456789'.split(''),
      slots: 4,
      security: '02 / ELEVATED'
    },
    hex4: {
      label: 'SYMBOL / HEX LOCK',
      title: 'Symbol / Hex Lock',
      alphabet: '0123456789ABCDEF'.split(''),
      slots: 4,
      security: '03 / ENCRYPTED'
    }
  };

  const HINT_LIMIT = 3;
  const SEQUENCE_LENGTH = 5;
  const STORAGE_KEY = 'cipherLockBreaker.stats.v1';
  const $ = (id) => document.getElementById(id);

  const elements = {
    modeSelect: $('modeSelect'),
    newPuzzleButton: $('newPuzzleButton'),
    dials: $('dials'),
    selectionReadout: $('selectionReadout'),
    submitButton: $('submitButton'),
    clearButton: $('clearButton'),
    inlineFeedback: $('inlineFeedback'),
    vaultScreen: document.querySelector('.vault-screen'),
    vaultStatus: $('vaultStatus'),
    vaultSubstatus: $('vaultSubstatus'),
    stageLabel: $('stageLabel'),
    securityLevel: $('securityLevel'),
    clueList: $('clueList'),
    hintButton: $('hintButton'),
    hintCount: $('hintCount'),
    hintList: $('hintList'),
    historyList: $('historyList'),
    historyCount: $('historyCount'),
    winsStat: $('winsStat'),
    streakStat: $('streakStat'),
    movesStat: $('movesStat'),
    bestStat: $('bestStat'),
    totalAttemptsStat: $('totalAttemptsStat'),
    sequenceButton: $('sequenceButton'),
    nextStageButton: $('nextStageButton'),
    sequenceTrack: $('sequenceTrack'),
    sequenceStatus: $('sequenceStatus'),
    sequenceProgress: $('sequenceProgress'),
    soundToggle: $('soundToggle'),
    soundLabel: $('soundLabel'),
    helpDialog: $('helpDialog'),
    helpOpen: $('helpOpen'),
    helpClose: $('helpClose'),
    helpGotIt: $('helpGotIt'),
    toast: $('toast')
  };

  let modeKey = elements.modeSelect.value;
  let secret = [];
  let values = [];
  let selectedIndex = 0;
  let attempts = 0;
  let hintsUsed = 0;
  let issuedHints = [];
  let history = [];
  let solved = false;
  let sequenceActive = false;
  let sequenceStage = 1;
  let sequenceWins = 0;
  let soundEnabled = true;
  let audioContext = null;
  let toastTimer = null;
  let stats = loadStats();

  function loadStats() {
    const fallback = { wins: 0, streak: 0, bestAttempts: null, totalAttempts: 0 };
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
      if (!saved || typeof saved !== 'object') return fallback;
      return {
        wins: nonNegativeInteger(saved.wins),
        streak: nonNegativeInteger(saved.streak),
        bestAttempts: Number.isInteger(saved.bestAttempts) && saved.bestAttempts > 0 ? saved.bestAttempts : null,
        totalAttempts: nonNegativeInteger(saved.totalAttempts)
      };
    } catch (error) {
      return fallback;
    }
  }

  function nonNegativeInteger(value) {
    return Number.isInteger(value) && value >= 0 ? value : 0;
  }

  function saveStats() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(stats));
    } catch (error) {
      showToast('Progress could not be saved in this browser.');
    }
    renderStats();
  }

  function renderStats() {
    elements.winsStat.textContent = String(stats.wins);
    elements.streakStat.textContent = String(stats.streak);
    elements.movesStat.textContent = String(attempts);
    elements.bestStat.textContent = stats.bestAttempts === null ? '—' : String(stats.bestAttempts);
    elements.totalAttemptsStat.textContent = String(stats.totalAttempts);
  }

  function randomItem(items) {
    return items[Math.floor(Math.random() * items.length)];
  }

  function shuffled(items) {
    const result = [...items];
    for (let i = result.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [result[i], result[j]] = [result[j], result[i]];
    }
    return result;
  }

  function valueOf(symbol) {
    return parseInt(symbol, 16);
  }

  function createSecret() {
    const config = MODES[modeKey];
    return shuffled(config.alphabet).slice(0, config.slots);
  }

  function createClues() {
    const numbers = secret.map(valueOf);
    const evenCount = numbers.filter((number) => number % 2 === 0).length;
    const sum = numbers.reduce((total, number) => total + number, 0);
    const relation = numbers[0] > numbers[numbers.length - 1] ? 'greater than' : 'less than';
    const first = secret[0];
    const last = secret[secret.length - 1];

    return [
      { symbol: 'Σ', title: 'VALUE SUM', detail: `All symbols add up to ${sum}.` },
      { symbol: '½', title: 'EVEN VALUES', detail: `Exactly ${evenCount} ${evenCount === 1 ? 'symbol is' : 'symbols are'} even.` },
      { symbol: '↔', title: 'EDGE COMPARISON', detail: `The first value is ${relation} the final value.` }
    ];
  }

  function renderClues() {
    const clues = createClues();
    elements.clueList.replaceChildren();
    clues.forEach((clue) => {
      const item = document.createElement('div');
      item.className = 'clue-item';
      const symbol = document.createElement('span');
      symbol.className = 'clue-symbol';
      symbol.textContent = clue.symbol;
      const text = document.createElement('div');
      text.className = 'clue-text';
      const title = document.createElement('strong');
      title.textContent = clue.title;
      const detail = document.createElement('span');
      detail.textContent = clue.detail;
      text.append(title, detail);
      item.append(symbol, text);
      elements.clueList.append(item);
    });
  }

  function renderDials() {
    const config = MODES[modeKey];
    elements.dials.replaceChildren();
    values.forEach((value, index) => {
      const dial = document.createElement('div');
      dial.className = `dial${index === selectedIndex ? ' selected' : ''}`;
      dial.dataset.index = String(index);

      const label = document.createElement('span');
      label.className = 'dial-label';
      label.textContent = `SLOT 0${index + 1}`;

      const up = document.createElement('button');
      up.type = 'button';
      up.className = 'dial-step';
      up.dataset.action = 'increment';
      up.dataset.index = String(index);
      up.setAttribute('aria-label', `Increase slot ${index + 1}`);
      up.textContent = '▲';

      const valueButton = document.createElement('button');
      valueButton.type = 'button';
      valueButton.className = 'dial-value';
      valueButton.dataset.action = 'select';
      valueButton.dataset.index = String(index);
      valueButton.setAttribute('aria-label', `Select slot ${index + 1}, current value ${value}`);
      valueButton.setAttribute('aria-pressed', String(index === selectedIndex));
      valueButton.textContent = value;

      const down = document.createElement('button');
      down.type = 'button';
      down.className = 'dial-step';
      down.dataset.action = 'decrement';
      down.dataset.index = String(index);
      down.setAttribute('aria-label', `Decrease slot ${index + 1}`);
      down.textContent = '▼';

      dial.append(label, up, valueButton, down);
      elements.dials.append(dial);
    });
    elements.selectionReadout.textContent = `SLOT ${selectedIndex + 1} SELECTED`;
  }

  function setSelectedIndex(index) {
    const slotCount = MODES[modeKey].slots;
    selectedIndex = (index + slotCount) % slotCount;
    renderDials();
  }

  function changeValue(index, direction) {
    if (solved) return;
    const alphabet = MODES[modeKey].alphabet;
    const current = alphabet.indexOf(values[index]);
    const next = (current + direction + alphabet.length) % alphabet.length;
    values[index] = alphabet[next];
    selectedIndex = index;
    renderDials();
    playTone(direction > 0 ? 520 : 390, 0.035, 'sine', 0.025);
  }

  function clearValues() {
    if (solved) return;
    values = Array(MODES[modeKey].slots).fill('0');
    selectedIndex = 0;
    renderDials();
    setFeedback('Combination cleared.', '');
    playTone(280, 0.06, 'triangle', 0.025);
  }

  function evaluateGuess(guess) {
    let exact = 0;
    const secretCounts = new Map();
    const guessCounts = new Map();

    secret.forEach((symbol, index) => {
      if (symbol === guess[index]) exact += 1;
      secretCounts.set(symbol, (secretCounts.get(symbol) || 0) + 1);
      guessCounts.set(guess[index], (guessCounts.get(guess[index]) || 0) + 1);
    });

    let correctSymbols = 0;
    guessCounts.forEach((count, symbol) => {
      correctSymbols += Math.min(count, secretCounts.get(symbol) || 0);
    });

    return {
      exact,
      misplaced: correctSymbols - exact,
      absent: guess.length - correctSymbols
    };
  }

  function submitGuess() {
    if (solved) return;
    const guess = [...values];
    const result = evaluateGuess(guess);
    attempts += 1;
    stats.totalAttempts += 1;
    history.unshift({ guess, ...result, attempt: attempts });
    renderHistory();
    renderStats();

    if (result.exact === secret.length) {
      handleWin();
      return;
    }

    const pieces = [];
    if (result.exact) pieces.push(`${result.exact} exact`);
    if (result.misplaced) pieces.push(`${result.misplaced} misplaced`);
    if (result.absent) pieces.push(`${result.absent} absent`);
    setFeedback(`Analysis complete: ${pieces.join(' · ')}. Use the evidence to refine your next guess.`, 'error');
    elements.vaultStatus.textContent = 'ACCESS DENIED';
    elements.vaultSubstatus.textContent = 'The combination did not match. Review the feedback below.';
    elements.vaultScreen.classList.remove('is-success');
    elements.vaultScreen.classList.add('is-error');
    playTone(165, 0.15, 'sawtooth', 0.035);
    saveStats();
  }

  function handleWin() {
    solved = true;
    stats.wins += 1;
    stats.streak += 1;
    if (stats.bestAttempts === null || attempts < stats.bestAttempts) stats.bestAttempts = attempts;
    if (sequenceActive) sequenceWins += 1;
    elements.vaultScreen.classList.remove('is-error');
    elements.vaultScreen.classList.add('is-success');
    elements.vaultStatus.textContent = 'VAULT UNLOCKED';
    elements.vaultSubstatus.textContent = `Correct combination confirmed in ${attempts} ${attempts === 1 ? 'move' : 'moves'}.`;
    setFeedback('Correct combination. Access granted.', 'success');
    elements.submitButton.disabled = true;
    elements.hintButton.disabled = true;
    playWinSound();
    if (sequenceActive) {
      if (sequenceStage < SEQUENCE_LENGTH) {
        elements.sequenceStatus.textContent = 'STAGE CLEARED';
        elements.sequenceProgress.textContent = `${sequenceWins} / ${SEQUENCE_LENGTH}`;
        elements.nextStageButton.hidden = false;
        elements.nextStageButton.focus({ preventScroll: true });
      } else {
        elements.sequenceStatus.textContent = 'MISSION COMPLETE';
        elements.sequenceProgress.textContent = `${sequenceWins} / ${SEQUENCE_LENGTH}`;
        elements.sequenceButton.textContent = 'Start another run →';
        elements.sequenceButton.disabled = false;
        elements.nextStageButton.hidden = true;
        showToast('All five vaults cleared. Sequence complete.');
        sequenceActive = false;
        renderSequenceTrack();
      }
    } else {
      elements.sequenceStatus.textContent = 'STANDING BY';
      showToast(`Vault cracked in ${attempts} ${attempts === 1 ? 'move' : 'moves'}!`);
    }
    saveStats();
    renderSequenceTrack();
  }

  function renderHistory() {
    elements.historyCount.textContent = String(history.length).padStart(2, '0');
    elements.historyList.replaceChildren();
    if (!history.length) {
      const empty = document.createElement('div');
      empty.className = 'history-empty';
      const icon = document.createElement('span');
      icon.className = 'empty-icon';
      icon.textContent = '⌁';
      const heading = document.createElement('strong');
      heading.textContent = 'No attempts recorded';
      const description = document.createElement('span');
      description.textContent = 'Your guesses and their feedback will appear here.';
      empty.append(icon, heading, description);
      elements.historyList.append(empty);
      return;
    }

    history.forEach((entry) => {
      const row = document.createElement('div');
      row.className = 'history-entry';
      const left = document.createElement('div');
      left.className = 'history-left';
      const number = document.createElement('span');
      number.className = 'attempt-number';
      number.textContent = `#${String(entry.attempt).padStart(2, '0')}`;
      const code = document.createElement('div');
      code.className = 'attempt-code';
      entry.guess.forEach((symbol) => {
        const digit = document.createElement('span');
        digit.className = 'attempt-digit';
        digit.textContent = symbol;
        code.append(digit);
      });
      left.append(number, code);

      const badges = document.createElement('div');
      badges.className = 'feedback-badges';
      addBadge(badges, 'Exact', entry.exact, 'feedback-exact');
      addBadge(badges, 'Misplaced', entry.misplaced, 'feedback-misplaced');
      addBadge(badges, 'Absent', entry.absent, 'feedback-absent');
      row.append(left, badges);
      elements.historyList.append(row);
    });
  }

  function addBadge(container, label, count, className) {
    const badge = document.createElement('span');
    badge.className = `feedback-badge ${className}`;
    badge.textContent = `${label} ${count}`;
    container.append(badge);
  }

  function setFeedback(message, type) {
    elements.inlineFeedback.textContent = message;
    elements.inlineFeedback.className = `inline-feedback${type ? ` ${type}` : ''}`;
  }

  function makeHints() {
    const alphabet = MODES[modeKey].alphabet;
    const options = [];
    secret.forEach((symbol, index) => {
      alphabet.forEach((candidate) => {
        if (candidate !== symbol) options.push({ index, candidate });
      });
    });
    return shuffled(options).slice(0, HINT_LIMIT);
  }

  function revealHint() {
    if (solved || hintsUsed >= HINT_LIMIT) return;
    const hint = issuedHints[hintsUsed];
    if (!hint) return;
    hintsUsed += 1;
    const entry = document.createElement('div');
    entry.className = 'hint-entry';
    const number = document.createElement('span');
    number.textContent = `LEAD 0${hintsUsed}`;
    entry.append(number, `Slot ${hint.index + 1} cannot be ${hint.candidate}.`);
    elements.hintList.append(entry);
    updateHintButton();
    setFeedback(`Lead ${hintsUsed} added to the intelligence brief.`, '');
    playTone(660, 0.07, 'sine', 0.025);
  }

  function updateHintButton() {
    const remaining = HINT_LIMIT - hintsUsed;
    elements.hintCount.textContent = `${remaining} left`;
    elements.hintButton.disabled = solved || remaining === 0;
  }

  function renderSequenceTrack() {
    const nodes = [...elements.sequenceTrack.querySelectorAll('.stage-node')];
    nodes.forEach((node, index) => {
      node.classList.toggle('completed', index < sequenceWins);
      node.classList.toggle('active', sequenceActive && !solved && index === sequenceStage - 1);
      if (!sequenceActive && sequenceWins === SEQUENCE_LENGTH && index === SEQUENCE_LENGTH - 1) node.classList.add('completed');
    });
  }

  function updateStageLabel() {
    elements.stageLabel.textContent = sequenceActive
      ? `SEQUENCE · STAGE ${String(sequenceStage).padStart(2, '0')} / 05`
      : 'SINGLE VAULT · 01';
  }

  function resetPuzzle(options = {}) {
    if (options.abandon && attempts > 0 && !solved) {
      stats.streak = 0;
      saveStats();
    }
    secret = createSecret();
    values = Array(MODES[modeKey].slots).fill('0');
    selectedIndex = 0;
    attempts = 0;
    hintsUsed = 0;
    history = [];
    solved = false;
    issuedHints = makeHints();

    elements.vaultScreen.classList.remove('is-success', 'is-error');
    elements.vaultStatus.textContent = 'AWAITING INPUT';
    elements.vaultSubstatus.textContent = 'Enter your first combination to begin analysis.';
    elements.submitButton.disabled = false;
    elements.nextStageButton.hidden = true;
    elements.securityLevel.textContent = MODES[modeKey].security;
    elements.sequenceProgress.textContent = `${sequenceWins} / ${SEQUENCE_LENGTH}`;
    updateStageLabel();
    renderDials();
    renderClues();
    renderHistory();
    renderStats();
    updateHintButton();
    renderSequenceTrack();
    elements.hintList.replaceChildren();
    setFeedback('Awaiting your first attempt.', '');
  }

  function startNewPuzzle() {
    sequenceActive = false;
    sequenceWins = 0;
    sequenceStage = 1;
    elements.sequenceButton.textContent = 'Start 5-vault run →';
    elements.sequenceStatus.textContent = 'STANDING BY';
    elements.sequenceProgress.textContent = `0 / ${SEQUENCE_LENGTH}`;
    elements.sequenceButton.disabled = false;
    resetPuzzle({ abandon: true });
  }

  function startSequence() {
    if (sequenceActive) {
      sequenceActive = false;
      sequenceStage = 1;
      sequenceWins = 0;
      elements.sequenceButton.textContent = 'Start 5-vault run →';
      elements.sequenceStatus.textContent = 'RUN ABORTED';
      elements.sequenceProgress.textContent = `0 / ${SEQUENCE_LENGTH}`;
      resetPuzzle({ abandon: true });
      showToast('Vault sequence exited.');
      return;
    }
    sequenceActive = true;
    sequenceStage = 1;
    sequenceWins = 0;
    elements.sequenceButton.textContent = 'Exit sequence';
    elements.sequenceStatus.textContent = 'SEQUENCE ACTIVE';
    elements.sequenceProgress.textContent = `0 / ${SEQUENCE_LENGTH}`;
    resetPuzzle({ abandon: true });
    showToast('Five-vault sequence started.');
  }

  function nextStage() {
    if (!sequenceActive || !solved || sequenceStage >= SEQUENCE_LENGTH) return;
    sequenceStage += 1;
    elements.sequenceStatus.textContent = 'SEQUENCE ACTIVE';
    elements.sequenceProgress.textContent = `${sequenceWins} / ${SEQUENCE_LENGTH}`;
    resetPuzzle();
    showToast(`Stage ${sequenceStage} unlocked.`);
  }

  function showToast(message) {
    elements.toast.textContent = message;
    elements.toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => elements.toast.classList.remove('show'), 2400);
  }

  function ensureAudio() {
    if (!soundEnabled) return null;
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return null;
    if (!audioContext) audioContext = new AudioContextClass();
    if (audioContext.state === 'suspended') audioContext.resume().catch(() => {});
    return audioContext;
  }

  function playTone(frequency, duration, type = 'sine', volume = 0.03) {
    const context = ensureAudio();
    if (!context) return;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    const now = context.currentTime;
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    oscillator.connect(gain);
    gain.connect(context.destination);
    oscillator.start(now);
    oscillator.stop(now + duration + 0.02);
  }

  function playWinSound() {
    playTone(523.25, 0.22, 'sine', 0.035);
    window.setTimeout(() => playTone(659.25, 0.24, 'sine', 0.035), 100);
    window.setTimeout(() => playTone(783.99, 0.34, 'sine', 0.04), 210);
  }

  function toggleSound() {
    soundEnabled = !soundEnabled;
    elements.soundToggle.classList.toggle('is-off', !soundEnabled);
    elements.soundToggle.setAttribute('aria-pressed', String(soundEnabled));
    elements.soundLabel.textContent = soundEnabled ? 'Sound on' : 'Sound off';
    if (soundEnabled) playTone(520, 0.08, 'sine', 0.025);
  }

  function handleKeyboard(event) {
    if (event.altKey || event.ctrlKey || event.metaKey || elements.helpDialog.open) return;
    const target = event.target;
    if (target && (target.tagName === 'INPUT' || target.tagName === 'SELECT' || target.tagName === 'TEXTAREA')) return;

    if (event.key === 'Enter') {
      if (target && (target.tagName === 'BUTTON' || target.tagName === 'A')) return;
      event.preventDefault();
      submitGuess();
      return;
    }
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      setSelectedIndex(selectedIndex - 1);
      return;
    }
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      setSelectedIndex(selectedIndex + 1);
      return;
    }
    if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
      event.preventDefault();
      changeValue(selectedIndex, event.key === 'ArrowUp' ? 1 : -1);
      return;
    }
    if (event.key === 'Backspace' || event.key === 'Delete') {
      event.preventDefault();
      values[selectedIndex] = '0';
      renderDials();
      return;
    }

    const key = event.key.toUpperCase();
    const alphabet = MODES[modeKey].alphabet;
    if (key.length === 1 && alphabet.includes(key)) {
      event.preventDefault();
      if (solved) return;
      values[selectedIndex] = key;
      const previous = selectedIndex;
      setSelectedIndex(Math.min(previous + 1, MODES[modeKey].slots - 1));
      playTone(540, 0.035, 'sine', 0.02);
    }
  }

  function openHelp() {
    if (typeof elements.helpDialog.showModal === 'function') elements.helpDialog.showModal();
    else elements.helpDialog.setAttribute('open', '');
  }

  function closeHelp() {
    if (typeof elements.helpDialog.close === 'function') elements.helpDialog.close();
    else elements.helpDialog.removeAttribute('open');
  }

  elements.dials.addEventListener('click', (event) => {
    const button = event.target.closest('button[data-action]');
    if (!button || solved) return;
    const index = Number(button.dataset.index);
    const action = button.dataset.action;
    if (!Number.isInteger(index) || index < 0 || index >= MODES[modeKey].slots) return;
    if (action === 'select') setSelectedIndex(index);
    if (action === 'increment') changeValue(index, 1);
    if (action === 'decrement') changeValue(index, -1);
  });

  elements.submitButton.addEventListener('click', submitGuess);
  elements.newPuzzleButton.addEventListener('click', () => {
    startNewPuzzle();
    showToast('A new vault has been generated.');
  });
  elements.clearButton.addEventListener('click', clearValues);
  elements.hintButton.addEventListener('click', revealHint);
  elements.sequenceButton.addEventListener('click', startSequence);
  elements.nextStageButton.addEventListener('click', nextStage);
  elements.modeSelect.addEventListener('change', () => {
    modeKey = elements.modeSelect.value;
    startNewPuzzle();
    showToast(`${MODES[modeKey].title} loaded.`);
  });
  elements.soundToggle.addEventListener('click', toggleSound);
  elements.helpOpen.addEventListener('click', openHelp);
  elements.helpClose.addEventListener('click', closeHelp);
  elements.helpGotIt.addEventListener('click', closeHelp);
  elements.helpDialog.addEventListener('click', (event) => {
    if (event.target === elements.helpDialog) closeHelp();
  });
  document.addEventListener('keydown', handleKeyboard);

  elements.soundToggle.classList.toggle('is-off', !soundEnabled);
  elements.soundToggle.setAttribute('aria-pressed', String(soundEnabled));
  resetPuzzle();
})();
