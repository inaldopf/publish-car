import { fmt } from './utils.js';

function getApiKey() {
  return localStorage.getItem('pecaprice_apikey') || '';
}

export async function callClaude(prompt, imgBase64, imgType) {
  const apiKey = getApiKey();
  if (!apiKey) throw new Error('API key não configurada. Clique em ⚙ para configurar.');

  const content = [];
  if (imgBase64) content.push({ type: 'image', source: { type: 'base64', media_type: imgType || 'image/jpeg', data: imgBase64 } });
  content.push({ type: 'text', text: prompt });

  const resp = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
      'anthropic-dangerous-direct-browser-access': 'true',
    },
    body: JSON.stringify({ model: 'claude-sonnet-4-20250514', max_tokens: 1000, messages: [{ role: 'user', content }] }),
  });

  if (!resp.ok) {
    const err = await resp.json().catch(() => ({}));
    throw new Error(err?.error?.message || `Erro ${resp.status}`);
  }

  const data = await resp.json();
  const raw = data.content.map(b => b.text || '').join('');
  return JSON.parse(raw.replace(/```json|```/g, '').trim());
}

export function buildPrompt(condLabel) {
  return `Você é um especialista em peças automotivas e precificação de mercado brasileiro.
ESTADO DA PEÇA: ${condLabel}
Analise a imagem desta peça de carro e retorne APENAS um JSON válido (sem markdown) com esta estrutura:
{"peca":{"nome":"Nome comercial","descricao_curta":"Descrição técnica","confianca":"alta","compatibilidade":"Carros compatíveis"},"precos":{"minimo":99.90,"media":149.90,"maximo":249.90,"recomendado":139.90,"justificativa":"Por que este preço (2 frases)"},"comparativo":[{"titulo":"Anúncio similar","preco":99.90,"status":"abaixo"},{"titulo":"Outro anúncio","preco":149.90,"status":"media"},{"titulo":"Mais caro","preco":189.90,"status":"acima"},{"titulo":"Barato","preco":109.90,"status":"abaixo"},{"titulo":"Médio","preco":155.00,"status":"media"}],"anuncio":{"titulo":"Título ML máx 60 chars com estado","descricao":"Descrição 3-4 frases mencionando ${condLabel}, compatibilidade e CTA"}}
Use preços realistas em BRL para o mercado brasileiro, ajustados para ${condLabel}.`;
}

export function setStep(n) {
  for (let i = 1; i <= 4; i++) {
    const el = document.getElementById('step' + i);
    el.classList.remove('done', 'active-step');
    if (i < n) el.classList.add('done');
    else if (i === n) el.classList.add('active-step');
  }
}

export function renderResults(d, selectedCondition) {
  const { peca, precos, comparativo, anuncio } = d;

  document.getElementById('pieceName').textContent = peca.nome;
  const condBadgeMap = { novo: '✨ Novo', seminovo: '🔧 Semi-novo', usado: '⚙️ Usado' };
  document.getElementById('pieceDesc').textContent =
    peca.descricao_curta + (peca.compatibilidade ? ' · ' + peca.compatibilidade : '') +
    '  |  ' + (condBadgeMap[selectedCondition] || '');

  const cb = document.getElementById('confidenceBadge');
  cb.className = 'confidence-badge';
  if (peca.confianca === 'alta') { cb.classList.add('conf-high'); cb.textContent = '✓ Alta confiança'; }
  else if (peca.confianca === 'media') { cb.classList.add('conf-med'); cb.textContent = '~ Média confiança'; }
  else { cb.classList.add('conf-low'); cb.textContent = '! Baixa confiança'; }

  document.getElementById('priceMin').textContent = fmt(precos.minimo);
  document.getElementById('priceAvg').textContent = fmt(precos.media);
  document.getElementById('priceMax').textContent = fmt(precos.maximo);
  document.getElementById('recPrice').textContent = fmt(precos.recomendado);
  document.getElementById('recReason').textContent = precos.justificativa;

  const bars = [
    { label: 'Mín', val: precos.minimo, color: '#52ffaa' },
    { label: 'Rec', val: precos.recomendado, color: '#e8ff47' },
    { label: 'Méd', val: precos.media, color: '#aaaacc' },
    { label: 'Máx', val: precos.maximo, color: '#ff5252' },
  ];
  const maxVal = Math.max(...bars.map(b => b.val));
  const bc = document.getElementById('barChart');
  bc.innerHTML = bars.map(b => {
    const pct = Math.round((b.val / maxVal) * 72);
    return `<div class="bar-col"><div class="bar-fill" style="height:${pct}px;background:${b.color};opacity:0.85;"></div><div class="bar-label">${b.label}</div></div>`;
  }).join('');

  document.getElementById('listingsCount').textContent = comparativo.length + ' anúncios encontrados';
  document.getElementById('marketList').innerHTML = comparativo.map(item => {
    const dot = item.status === 'acima' ? 'status-above' : item.status === 'abaixo' ? 'status-below' : 'status-equal';
    return `<div class="market-item"><div class="market-item-title">${item.titulo}</div><div class="market-item-price">${fmt(item.preco)}</div><div class="market-item-status ${dot}"></div></div>`;
  }).join('');

  document.getElementById('adTitle').textContent = anuncio.titulo;
  document.getElementById('adDesc').textContent = anuncio.descricao;
  document.getElementById('saveMonitorBtn').disabled = false;
  document.getElementById('loadingCard').classList.remove('active');
  document.getElementById('results').classList.add('active');
}
