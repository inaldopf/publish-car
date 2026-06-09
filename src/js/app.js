import { copyText } from './utils.js';
import { initUpload, getImageBase64, getSelectedFile, resetUpload } from './upload.js';
import { callClaude, buildPrompt, setStep, renderResults } from './analysis.js';
import { updateMonitorCount, saveToMonitor, renderMonitor, refreshAll } from './monitor.js';

let selectedCondition = 'novo';
let lastResult = null;

const COND_MAP = {
  novo: 'NOVO (na embalagem original, nunca usado)',
  seminovo: 'SEMI-NOVO (usado por pouco tempo, bom estado)',
  usado: 'USADO (com sinais de uso e desgaste normais)',
};

function switchTab(tab) {
  ['analisar', 'monitor'].forEach(t => {
    document.getElementById('tab-' + t).classList.toggle('active', t === tab);
    document.getElementById('page-' + t).classList.toggle('active', t === tab);
  });
  if (tab === 'monitor') renderMonitor();
}

function selectCondition(cond) {
  selectedCondition = cond;
  ['novo', 'seminovo', 'usado'].forEach(c =>
    document.getElementById('cond-' + c).classList.toggle('selected', c === cond)
  );
}

async function startAnalysis() {
  const imageBase64 = getImageBase64();
  if (!imageBase64) return;

  const analyzeBtn = document.getElementById('analyzeBtn');
  analyzeBtn.disabled = true;
  document.getElementById('loadingCard').classList.add('active');
  document.getElementById('results').classList.remove('active');
  setStep(1);

  try {
    const condLabel = COND_MAP[selectedCondition];
    const prompt = buildPrompt(condLabel);
    await delay(800); setStep(2);
    const parsed = await callClaude(prompt, imageBase64, getSelectedFile()?.type);
    await delay(600); setStep(3);
    await delay(500); setStep(4);
    await delay(400);
    lastResult = { ...parsed, condition: selectedCondition, condLabel, analyzedAt: Date.now() };
    renderResults(parsed, selectedCondition);
  } catch (err) {
    console.error(err);
    document.getElementById('loadingCard').classList.remove('active');
    analyzeBtn.disabled = false;
    alert('Erro ao analisar a peça. ' + (err.message || 'Tente novamente.'));
  }
}

function handleSaveToMonitor() {
  saveToMonitor(lastResult);
  const btn = document.getElementById('saveMonitorBtn');
  btn.textContent = '✓ Adicionado ao monitor!';
  btn.disabled = true;
  setTimeout(() => {
    btn.innerHTML = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14M5 12l7-7 7 7"/></svg> Adicionar ao monitor de preços`;
    btn.disabled = false;
  }, 2000);
}

function resetApp() {
  selectedCondition = 'novo';
  selectCondition('novo');
  lastResult = null;
  resetUpload();
  document.getElementById('analyzeBtn').disabled = true;
  document.getElementById('results').classList.remove('active');
  document.getElementById('loadingCard').classList.remove('active');
  for (let i = 1; i <= 4; i++) {
    document.getElementById('step' + i).classList.remove('done', 'active-step');
  }
}

function initApiKey() {
  document.getElementById('apiKeyBtn').addEventListener('click', () => {
    const current = localStorage.getItem('pecaprice_apikey') || '';
    const key = prompt('Anthropic API Key (salva localmente no browser):', current);
    if (key !== null) localStorage.setItem('pecaprice_apikey', key.trim());
  });
}

function delay(ms) { return new Promise(r => setTimeout(r, ms)); }

// Wiring
document.getElementById('tab-analisar').addEventListener('click', () => switchTab('analisar'));
document.getElementById('tab-monitor').addEventListener('click', () => switchTab('monitor'));

['novo', 'seminovo', 'usado'].forEach(c =>
  document.getElementById('cond-' + c).addEventListener('click', () => selectCondition(c))
);

document.getElementById('analyzeBtn').addEventListener('click', startAnalysis);
document.getElementById('saveMonitorBtn').addEventListener('click', handleSaveToMonitor);
document.getElementById('resetBtn').addEventListener('click', resetApp);
document.getElementById('refreshAllBtn').addEventListener('click', refreshAll);

document.querySelectorAll('.copy-btn[data-copy]').forEach(btn =>
  btn.addEventListener('click', () => copyText(btn.dataset.copy, btn))
);

initUpload(() => { document.getElementById('analyzeBtn').disabled = false; });
initApiKey();
updateMonitorCount();
renderMonitor();

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(console.error);
}
