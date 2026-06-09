import { fmt, timeAgo } from './utils.js';
import { callClaude } from './analysis.js';

let monitoredItems = JSON.parse(localStorage.getItem('pecaprice_monitor') || '[]');

function persist() {
  localStorage.setItem('pecaprice_monitor', JSON.stringify(monitoredItems));
}

export function getCount() { return monitoredItems.length; }

export function updateMonitorCount() {
  document.getElementById('monitorCount').textContent = monitoredItems.length;
}

export function saveToMonitor(lastResult) {
  if (!lastResult) return;
  const { peca, precos, condition, condLabel } = lastResult;
  const idx = monitoredItems.findIndex(i => i.nome === peca.nome && i.condition === condition);
  const item = {
    id: Date.now(),
    nome: peca.nome,
    compatibilidade: peca.compatibilidade || '',
    condition,
    condLabel,
    priceHistory: [{ ts: Date.now(), min: precos.minimo, avg: precos.media, max: precos.maximo, rec: precos.recomendado }],
    updatedAt: Date.now(),
  };
  if (idx >= 0) monitoredItems[idx] = item;
  else monitoredItems.unshift(item);
  persist();
  updateMonitorCount();
}

function removeFromMonitor(id) {
  monitoredItems = monitoredItems.filter(i => i.id !== id);
  persist();
  updateMonitorCount();
  renderMonitor();
}

async function refreshOne(id, btn) {
  const item = monitoredItems.find(i => i.id === id);
  if (!item) return;
  if (btn) { btn.disabled = true; btn.textContent = 'Buscando...'; }
  try {
    const prompt = `Você é um especialista em peças automotivas. Pesquise os preços atuais de mercado no Brasil para: "${item.nome}" (${item.condLabel}).
Retorne APENAS JSON: {"precos":{"minimo":99.90,"media":149.90,"maximo":249.90,"recomendado":139.90}}
Use preços realistas em BRL.`;
    const { precos } = await callClaude(prompt, null, null);
    item.priceHistory.push({ ts: Date.now(), min: precos.minimo, avg: precos.media, max: precos.maximo, rec: precos.recomendado });
    if (item.priceHistory.length > 10) item.priceHistory = item.priceHistory.slice(-10);
    item.updatedAt = Date.now();
    persist();
    renderMonitor();
  } catch (err) {
    console.error(err);
    if (btn) { btn.disabled = false; btn.textContent = 'Tentar novamente'; }
  }
}

export async function refreshAll() {
  if (monitoredItems.length === 0) return;
  const btn = document.getElementById('refreshAllBtn');
  btn.disabled = true;
  btn.classList.add('spinning');
  for (const item of monitoredItems) {
    await refreshOne(item.id);
    await new Promise(r => setTimeout(r, 300));
  }
  btn.disabled = false;
  btn.classList.remove('spinning');
}

function buildCard(item) {
  const last = item.priceHistory[item.priceHistory.length - 1];
  const prev = item.priceHistory.length > 1 ? item.priceHistory[item.priceHistory.length - 2] : null;
  let trendBadge = '<span class="trend-badge trend-none">Sem histórico</span>';
  let trendText = '';
  if (prev) {
    const diff = (last.avg - prev.avg) / prev.avg * 100;
    if (diff > 2) { trendBadge = `<span class="trend-badge trend-up">▲ +${diff.toFixed(1)}%</span>`; trendText = 'Mercado subiu'; }
    else if (diff < -2) { trendBadge = `<span class="trend-badge trend-down">▼ ${diff.toFixed(1)}%</span>`; trendText = 'Mercado caiu'; }
    else { trendBadge = `<span class="trend-badge trend-stable">→ Estável</span>`; trendText = 'Sem variação'; }
  }
  const condEmoji = { novo: '✨', seminovo: '🔧', usado: '⚙️' }[item.condition] || '';
  const histBars = item.priceHistory.slice(-8).map(h => h.avg);
  const histMax = Math.max(...histBars);
  const histHtml = histBars.length > 1
    ? `<div class="history-row">${histBars.map((v, i) => {
        const h = Math.max(4, Math.round((v / histMax) * 32));
        return `<div class="history-bar" style="height:${h}px;background:${i === histBars.length - 1 ? 'var(--accent)' : 'var(--border2)'};"></div>`;
      }).join('')}</div>`
    : '';

  return `<div class="monitor-card">
    <div class="monitor-card-header">
      <div>
        <div class="monitor-card-name">${item.nome}</div>
        <div class="monitor-card-cond">${condEmoji} ${item.condLabel}${item.compatibilidade ? ' · ' + item.compatibilidade : ''}</div>
      </div>
      <button class="remove-btn" data-remove="${item.id}" title="Remover">✕</button>
    </div>
    <div class="monitor-prices">
      <div class="monitor-price-box"><div class="monitor-price-lbl">Mínimo</div><div class="monitor-price-val" style="color:var(--green)">${fmt(last.min)}</div></div>
      <div class="monitor-price-box"><div class="monitor-price-lbl">Média</div><div class="monitor-price-val">${fmt(last.avg)}</div></div>
      <div class="monitor-price-box"><div class="monitor-price-lbl">Recomendado</div><div class="monitor-price-val" style="color:var(--accent)">${fmt(last.rec)}</div></div>
    </div>
    ${histHtml}
    <div class="monitor-trend">
      <div class="trend-info">${trendBadge}${trendText ? `<span style="font-size:12px;color:var(--muted)">${trendText}</span>` : ''}</div>
      <button class="refresh-one-btn" data-refresh="${item.id}">Atualizar</button>
    </div>
    ${item.updatedAt ? `<div class="monitor-updated">Atualizado ${timeAgo(item.updatedAt)}</div>` : ''}
  </div>`;
}

export function renderMonitor() {
  const list = document.getElementById('monitorList');
  const empty = document.getElementById('monitorEmpty');
  if (monitoredItems.length === 0) { empty.style.display = 'block'; list.innerHTML = ''; return; }
  empty.style.display = 'none';
  list.innerHTML = monitoredItems.map(buildCard).join('');
  list.querySelectorAll('[data-remove]').forEach(btn =>
    btn.addEventListener('click', () => removeFromMonitor(Number(btn.dataset.remove)))
  );
  list.querySelectorAll('[data-refresh]').forEach(btn =>
    btn.addEventListener('click', () => refreshOne(Number(btn.dataset.refresh), btn))
  );
}
