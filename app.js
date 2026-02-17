const sampleRecords = [
  { date: '2025-11-24', amount: 300, qty: 0.0035, price: 85714 },
  { date: '2025-12-01', amount: 300, qty: 0.0032, price: 93750 },
  { date: '2025-12-08', amount: 300, qty: 0.0034, price: 88235 },
  { date: '2025-12-15', amount: 300, qty: 0.0031, price: 96774 },
  { date: '2025-12-22', amount: 300, qty: 0.0030, price: 100000 },
  { date: '2025-12-29', amount: 300, qty: 0.0028, price: 107143 },
  { date: '2026-01-05', amount: 300, qty: 0.0033, price: 90909 },
  { date: '2026-01-12', amount: 300, qty: 0.0036, price: 83333 },
  { date: '2026-01-19', amount: 300, qty: 0.0031, price: 96774 },
  { date: '2026-01-26', amount: 300, qty: 0.0034, price: 88235 }
];

const state = {
  records: [...sampleRecords],
  livePrice: null,
  priceSeries: []
};

const el = {
  weeklyQty: document.getElementById('weeklyQty'),
  weeklyAmount: document.getElementById('weeklyAmount'),
  totalQty: document.getElementById('totalQty'),
  btcPrice: document.getElementById('btcPrice'),
  pnlRatio: document.getElementById('pnlRatio'),
  pnlText: document.getElementById('pnlText'),
  recordsBody: document.getElementById('recordsBody'),
  chart: document.getElementById('chart'),
  lastUpdate: document.getElementById('lastUpdate')
};

function money(v) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(v);
}

function pct(v) {
  return `${v >= 0 ? '+' : ''}${v.toFixed(2)}%`;
}

function pad(n) {
  return `${n}`.padStart(2, '0');
}

function formatDate(dateStr) {
  const d = new Date(dateStr);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function recomputeMetrics() {
  const records = [...state.records].sort((a, b) => new Date(a.date) - new Date(b.date));
  const latest = records[records.length - 1];

  const totalQty = records.reduce((acc, row) => acc + row.qty, 0);
  const totalAmount = records.reduce((acc, row) => acc + row.amount, 0);
  const avgCost = totalAmount / totalQty;
  const livePrice = state.livePrice || latest.price;

  const marketValue = totalQty * livePrice;
  const pnlAmount = marketValue - totalAmount;
  const pnlRatio = (pnlAmount / totalAmount) * 100;

  el.weeklyQty.textContent = `${latest.qty.toFixed(6)} BTC`;
  el.weeklyAmount.textContent = money(latest.amount);
  el.totalQty.textContent = `${totalQty.toFixed(6)} BTC`;
  el.btcPrice.textContent = money(livePrice);
  el.pnlRatio.textContent = pct(pnlRatio);
  el.pnlText.textContent = `浮盈亏金额：${money(pnlAmount)} ｜持仓均价：${money(avgCost)}`;

  el.pnlRatio.classList.toggle('pnl-up', pnlRatio >= 0);
  el.pnlRatio.classList.toggle('pnl-down', pnlRatio < 0);

  renderRecords(records);
  renderChart(records, avgCost, livePrice);
}

function renderRecords(records) {
  el.recordsBody.innerHTML = '';
  records
    .slice()
    .reverse()
    .forEach((row) => {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td>${formatDate(row.date)}</td>
        <td>${money(row.amount)}</td>
        <td>${row.qty.toFixed(6)}</td>
        <td>${money(row.price)}</td>
      `;
      el.recordsBody.appendChild(tr);
    });
}

function getAverageCostSeries(records) {
  let totalQty = 0;
  let totalCost = 0;
  return records.map((r) => {
    totalQty += r.qty;
    totalCost += r.amount;
    return totalCost / totalQty;
  });
}

function renderChart(records, avgCost, livePrice) {
  const svg = el.chart;
  const W = 1200;
  const H = 520;
  const P = { top: 20, right: 70, bottom: 35, left: 40 };
  const innerW = W - P.left - P.right;
  const innerH = H - P.top - P.bottom;

  const prices = records.map((r) => r.price);
  prices[prices.length - 1] = livePrice;
  const avgSeries = getAverageCostSeries(records);
  const amounts = records.map((r) => r.amount);

  const minY = Math.min(...prices, ...avgSeries) * 0.9;
  const maxY = Math.max(...prices, ...avgSeries) * 1.1;

  const x = (idx) => P.left + (idx / (records.length - 1 || 1)) * innerW;
  const y = (value) => P.top + ((maxY - value) / (maxY - minY || 1)) * innerH;

  const grid = [];
  for (let i = 0; i <= 4; i += 1) {
    const yy = P.top + (i / 4) * innerH;
    const val = maxY - (i / 4) * (maxY - minY);
    grid.push(`<line x1="${P.left}" y1="${yy}" x2="${W - P.right}" y2="${yy}" stroke="#1d2a45" />`);
    grid.push(`<text x="${W - P.right + 8}" y="${yy + 4}" fill="#8ea0c7" font-size="12">${money(val).replace('$', '')}</text>`);
  }

  const pricePath = prices
    .map((v, i) => `${i === 0 ? 'M' : 'L'} ${x(i).toFixed(2)} ${y(v).toFixed(2)}`)
    .join(' ');

  const avgPath = avgSeries
    .map((v, i) => `${i === 0 ? 'M' : 'L'} ${x(i).toFixed(2)} ${y(v).toFixed(2)}`)
    .join(' ');

  const maxAmount = Math.max(...amounts);
  const bubbles = records
    .map((r, i) => {
      const radius = 4 + (r.amount / (maxAmount || 1)) * 12;
      const cx = x(i);
      const cy = y(prices[i]);
      return `<circle cx="${cx}" cy="${cy}" r="${radius}" fill="#ff8d4f" fill-opacity="0.85" stroke="#fff5eb" stroke-width="2">
          <animate attributeName="r" values="${radius * 0.95};${radius * 1.05};${radius * 0.95}" dur="2s" begin="${(i % 5) * 0.15}s" repeatCount="indefinite" />
        </circle>`;
    })
    .join('');

  const labels = records
    .filter((_, i) => i % Math.ceil(records.length / 5) === 0 || i === records.length - 1)
    .map((r, i) => {
      const index = records.findIndex((e) => e.date === r.date && e.amount === r.amount && e.qty === r.qty);
      return `<text x="${x(index)}" y="${H - 10}" fill="#8ea0c7" font-size="12" text-anchor="middle">${r.date.slice(5)}</text>`;
    })
    .join('');

  svg.innerHTML = `
    <rect x="0" y="0" width="${W}" height="${H}" fill="#070d1d" rx="12" />
    ${grid.join('')}
    <path d="${avgPath}" fill="none" stroke="#48d597" stroke-width="3" stroke-dasharray="8 5" />
    <path d="${pricePath}" fill="none" stroke="#f7931a" stroke-width="3" />
    ${bubbles}
    ${labels}
  `;
}

async function fetchLivePrice() {
  try {
    const res = await fetch('https://api.coingecko.com/api/v3/simple/price?ids=bitcoin&vs_currencies=usd');
    const data = await res.json();
    if (data.bitcoin?.usd) {
      state.livePrice = data.bitcoin.usd;
      const now = new Date();
      el.lastUpdate.textContent = `数据更新时间：${now.toLocaleString('zh-CN')}`;
    }
  } catch (e) {
    el.lastUpdate.textContent = '数据更新时间：获取失败，已使用本地价格';
  }
}

function appendMockWeeklyRecord() {
  const latest = state.records[state.records.length - 1];
  const d = new Date(latest.date);
  d.setDate(d.getDate() + 7);

  const buyAmount = 250 + Math.floor(Math.random() * 200);
  const assumedPrice = state.livePrice || latest.price * (0.95 + Math.random() * 0.1);
  const qty = buyAmount / assumedPrice;

  state.records.push({
    date: d.toISOString().slice(0, 10),
    amount: buyAmount,
    qty,
    price: assumedPrice
  });

  recomputeMetrics();
}

document.getElementById('addDemoDataBtn').addEventListener('click', appendMockWeeklyRecord);

(async function init() {
  await fetchLivePrice();
  recomputeMetrics();
  setInterval(async () => {
    await fetchLivePrice();
    recomputeMetrics();
  }, 60000);
})();
