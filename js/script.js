// -----------------------------
// Dados simulados (somente locais)
// -----------------------------
let products = [
  { id: 1, name: 'Pão Francês (10un)', price: 12.00, cost: 6.00, qty: 20 },
  { id: 2, name: 'Pão Integral (un)', price: 2.50, cost: 1.20, qty: 50 },
  { id: 3, name: 'Coxinha', price: 6.50, cost: 2.50, qty: 40 },
  { id: 4, name: 'Bolo de Chocolate (fatia)', price: 8.00, cost: 3.00, qty: 15 },
  { id: 5, name: 'Pão Brioche', price: 3.50, cost: 1.50, qty: 10 }
];
let orders = []; // {id, data, cliente, itens:[{prodId, qtd, preço}], total, status}
let transactions = [];
let staff = [{ name: 'Ana', role: 'Padeira' }, { name: 'Carlos', role: 'Caixa' }, { name: 'Mariana', role: 'Atendimento' }];

// formato auxiliar
const fMoney = v => 'R$ ' + Number(v || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const todayISODate = () => new Date().toISOString().slice(0, 16);


// Inicializa os controles
document.addEventListener('DOMContentLoaded', () => {
  document.getElementById('saleDate').value = todayISODate();
  renderProductSelect();
  renderStockTable();
  renderStaff();
  renderTopProducts();
  updateKPIs();
  renderOrders();
  renderRecentTx();
  initCharts();

  // eventos
  document.getElementById('btnAddItem').addEventListener('click', addItemToSale);
  document.getElementById('btnSaveSale').addEventListener('click', saveSale);
  document.getElementById('btnSaveProd').addEventListener('click', saveProduct);
  document.getElementById('btnExport').addEventListener('click', exportSalesCSV);
  document.getElementById('btnSearch').addEventListener('click', searchAll);
  document.getElementById('rangeSelect').addEventListener('change', () => updateSalesChart());
});

// -----------------------------
// Lógica modal de venda
// -----------------------------
let currentSaleItems = [];
function renderProductSelect() {
  const sel = document.getElementById('productSelect'); sel.innerHTML = '';
  products.forEach(p => {
    const opt = document.createElement('option'); opt.value = p.id; opt.textContent = `${p.name} — ${fMoney(p.price)}`;
    sel.appendChild(opt);
  });
}
function addItemToSale() {
  const pid = Number(document.getElementById('productSelect').value);
  const qty = Number(document.getElementById('productQty').value) || 1;
  const prod = products.find(x => x.id === pid);
  if (!prod) { alert('Produto inválido'); return }
  if (prod.qty < qty) { if (!confirm('Quantidade no estoque é menor que a venda. Registrar mesmo assim?')) return }
  const item = { prodId: pid, name: prod.name, qty, price: prod.price };
  currentSaleItems.push(item);
  renderSaleItems();
}
function renderSaleItems() {
  const wrap = document.getElementById('saleItems'); wrap.innerHTML = '';
  let total = 0; currentSaleItems.forEach((it, i) => {
    total += it.qty * it.price;
    const row = document.createElement('div'); row.className = 'd-flex justify-content-between align-items-center border rounded p-2 mb-1';
    row.innerHTML = `<div>${it.name} <small class="text-muted">x${it.qty}</small></div><div>${fMoney(it.price * it.qty)} <button class="btn btn-sm btn-link text-danger" data-i="${i}">Remover</button></div>`;
    row.querySelector('button').addEventListener('click', e => { currentSaleItems.splice(i, 1); renderSaleItems(); });
    wrap.appendChild(row);
  });
  document.getElementById('saleTotal').textContent = fMoney(total);
}
function saveSale() {
  if (currentSaleItems.length === 0) { alert('Adicione pelo menos um item.'); return; }
  const id = orders.length + 1;
  const date = new Date(document.getElementById('saleDate').value || new Date()).toISOString();
  const client = document.getElementById('saleClient').value || 'Cliente Avulso';
  const total = currentSaleItems.reduce((s, it) => s + it.qty * it.price, 0);
  const order = { id, date, client, items: JSON.parse(JSON.stringify(currentSaleItems)), total, status: 'Concluída' };
  orders.unshift(order);
  transactions.unshift({ type: 'sale', date: order.date, desc: `Venda #${id}`, amount: total });

  //reduz o estoque
  order.items.forEach(it => { const p = products.find(x => x.id === it.prodId); if (p) p.qty -= it.qty; });

  // reiniciar
  currentSaleItems = []; renderSaleItems();
  renderProductSelect(); renderStockTable(); renderOrders(); renderRecentTx(); updateKPIs(); renderTopProducts(); updateSalesChart();
  var modal = bootstrap.Modal.getInstance(document.getElementById('modalAddSale'));
  modal.hide();
}

// -----------------------------
// Procutos
// -----------------------------
let editProdId = null;
function saveProduct() {
  const name = document.getElementById('prodName').value.trim();
  const price = Number(document.getElementById('prodPrice').value) || 0;
  const cost = Number(document.getElementById('prodCost').value) || 0;
  const qty = Number(document.getElementById('prodQty').value) || 0;
  if (!name) { alert('Nome obrigatório'); return }
  if (editProdId) {
    const p = products.find(x => x.id === editProdId);
    Object.assign(p, { name, price, cost, qty });
  } else {
    const id = (products[products.length - 1]?.id || 0) + 1;
    products.push({ id, name, price, cost, qty });
  }
  editProdId = null;
  renderProductSelect(); renderStockTable(); renderTopProducts(); updateKPIs();
  var modal = bootstrap.Modal.getInstance(document.getElementById('modalAddProd'));
  modal.hide();
}

function renderStockTable() {
  const body = document.getElementById('stockTable'); body.innerHTML = '';
  products.forEach(p => {
    const tr = document.createElement('tr');
    tr.innerHTML = `<td>${p.name}</td><td>${p.qty} <button class="btn btn-sm btn-link" data-id="${p.id}">Editar</button></td>`;
    tr.querySelector('button').addEventListener('click', () => {
      editProdId = p.id; document.getElementById('prodName').value = p.name; document.getElementById('prodPrice').value = p.price; document.getElementById('prodCost').value = p.cost; document.getElementById('prodQty').value = p.qty;
      new bootstrap.Modal(document.getElementById('modalAddProd')).show();
    });
    body.appendChild(tr);
  });
}

// -----------------------------
// Ordens / Tabelas
// -----------------------------
function renderOrders() {
  const body = document.getElementById('ordersTable'); body.innerHTML = '';
  orders.forEach(o => {
    const tr = document.createElement('tr');
    const dt = new Date(o.date).toLocaleString();
    tr.innerHTML = `<td>${o.id}</td><td>${dt}</td><td>${o.client}</td><td>${o.items.length}</td><td>${fMoney(o.total)}</td><td><span class="badge bg-success">${o.status}</span></td><td><button class="btn btn-sm btn-outline-secondary" data-id="${o.id}"><i class="bi bi-eye"></i></button></td>`;
    body.appendChild(tr);
  });
  document.getElementById('totalSalesCount').textContent = orders.length;
}

// -----------------------------
// KPIs + Principais Produtos + Equipe    
// // -----------------------------
function updateKPIs() {
  const today = new Date().toISOString().slice(0, 10);
  const salesToday = orders.filter(o => o.date.slice(0, 10) === today);
  const revenueToday = salesToday.reduce((s, o) => s + o.total, 0);
  const ordersCount = salesToday.length;
  const month = new Date().getMonth();
  const revenueMonth = orders.filter(o => new Date(o.date).getMonth() === month).reduce((s, o) => s + o.total, 0);
  const avgDay = (revenueMonth / 30) || 0;
  const stockCount = products.reduce((s, p) => s + (p.qty > 0 ? 1 : 0), 0);
  const lowStock = products.filter(p => p.qty > 5).length;
  const profit = orders.reduce((s, o) => s + o.items.reduce((si, it) => {
    const p = products.find(x => x.id === it.prodId) || { cost: 0 };
    return si + (it.qty * (it.price - (p.cost || 0)));
  }, 0), 0);
  document.getElementById('kpiSalesToday').textContent = fMoney(revenueToday);
  document.getElementById('kpiOrders').textContent = ordersCount;
  document.getElementById('kpiRevenue').textContent = fMoney(revenueMonth);
  document.getElementById('kpiAvgDay').textContent = fMoney(avgDay);
  document.getElementById('kpiStockCount').textContent = products.length;
  document.getElementById('kpiLowStock').textContent = products.filter(p => p.qty <= 5).length;
  document.getElementById('kpiProfit').textContent = fMoney(profit);
  document.getElementById('kpiMargin').textContent = ((profit / (revenueMonth || 1)) * 100).toFixed(1) + '%';
  document.getElementById('cashBalance').textContent = fMoney(transactions.reduce((s, t) => s + (t.type === 'sale' ? t.amount : -t.amount), 0));
  document.getElementById('expenses').textContent = fMoney(transactions.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0));
}

function renderTopProducts() {
  // calcular top por qtd vendido
  const sold = {};
  orders.forEach(o => o.items.forEach(it => sold[it.prodId] = (sold[it.prodId] || 0) + it.qty));
  const arr = Object.entries(sold).map(([id, qty]) => { const p = products.find(x => x.id == id) || {}; return { id: Number(id), name: p.name || '?', qty }; });
  arr.sort((a, b) => b.qty - a.qty);
  const wrap = document.getElementById('topProducts'); wrap.innerHTML = '';
  if (arr.length === 0) wrap.innerHTML = '<div class="small-muted">Nenhuma venda ainda</div>';
  arr.slice(0, 5).forEach(r => {
    const div = document.createElement('div'); div.className = 'd-flex justify-content-between mb-1';
    div.innerHTML = `<div>${r.name}</div><div class="text-muted">${r.qty} un</div>`;
    wrap.appendChild(div);
  });
}

function renderStaff() {
  const wrap = document.getElementById('staffList'); wrap.innerHTML = '';
  staff.forEach(s => {
    const div = document.createElement('div'); div.className = 'd-flex justify-content-between align-items-center mb-1';
    div.innerHTML = `<div><strong>${s.name}</strong><div class="small-muted">${s.role}</div></div><div><button class="btn btn-sm btn-outline-secondary" onclick="assignTask('${s.name}')">Atribuir</button></div>`;
    wrap.appendChild(div);
  });
}
function assignTask(name) { const t = prompt('Descrição da tarefa para ' + name); if (t) alert('Tarefa atribuída: ' + t); }

// -----------------------------
// Transações recentes
// -----------------------------
function renderRecentTx() {
  const body = document.getElementById('recentTx'); body.innerHTML = '';
  transactions.slice(0, 6).forEach(tx => {
    const tr = document.createElement('tr');
    tr.innerHTML = `<td>${new Date(tx.date).toLocaleDateString()}</td><td>${tx.desc}</td><td class="text-end">${fMoney(tx.amount)}</td>`;
    body.appendChild(tr);
  });
}

// -----------------------------
// Pesquisar e exportar
// -----------------------------
function searchAll() { const term = document.getElementById('searchInput').value.toLowerCase(); if (!term) return renderOrders(); const filtered = orders.filter(o => o.client.toLowerCase().includes(term) || o.items.some(it => it.name.toLowerCase().includes(term))); document.getElementById('ordersTable').innerHTML = ''; filtered.forEach(o => {/*render similar to renderOrders*/ }); alert('Filtro aplicado (mock). Para resultados completos, implemente filtragem detalhada.'); }

function exportSalesCSV() {
  if (orders.length === 0) { alert('Nenhuma venda para exportar'); return }
  let csv = 'id,data,cliente,total\n';
  orders.forEach(o => csv += `${o.id},"${o.date}","${o.client}",${o.total}\n`);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href = url; a.download = 'vendas_export.csv'; a.click(); URL.revokeObjectURL(url);
}

// -----------------------------
// Gráficas
// -----------------------------
let salesChart = null;
function initCharts() {
  const ctx = document.getElementById('chartSales').getContext('2d');
  salesChart = new Chart(ctx, {
    type: 'line', data: { labels: [], datasets: [{ label: 'Receita', data: [], tension: 0.3, fill: true }] }, options: {
      plugins: { legend: { display: false } }, scales: { x: { grid: { display: false } } }
    }
  });
  updateSalesChart();
}
function updateSalesChart() {
  const days = Number(document.getElementById('rangeSelect').value || 14);
  const labels = [];
  const data = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(); d.setDate(d.getDate() - i);
    labels.push(d.toLocaleDateString());
    const daySum = orders.filter(o => new Date(o.date).toDateString() === d.toDateString()).reduce((s, o) => s + o.total, 0);
    data.push(daySum.toFixed(2));
  }
  salesChart.data.labels = labels; salesChart.data.datasets[0].data = data; salesChart.update();
}

// -----------------------------
// Utilitário: Gerador de dados de demonstração (opcional)
// -----------------------------
function generateDemoSales() {
  // Crie vendas aleatórias nos últimos 30 dias
  const rand = (a, b) => Math.floor(Math.random() * (b - a + 1)) + a;
  for (let i = 0; i < 20; i++) {
    const id = orders.length + 1;
    const d = new Date(); d.setDate(d.getDate() - rand(0, 29)); d.setHours(rand(8, 18)); d.setMinutes(rand(0, 59));
    const itemCount = rand(1, 3); const items = [];
    for (let j = 0; j < itemCount; j++) { const p = products[rand(0, products.length - 1)]; const q = rand(1, 3); items.push({ prodId: p.id, name: p.name, qty: q, price: p.price }); }
    const total = items.reduce((s, it) => s + it.qty * it.price, 0);
    orders.push({ id, date: d.toISOString(), client: ['Ana', 'João', 'Cliente Avulso', 'Maria'][rand(0, 3)], items, total, status: 'Concluída' });
    transactions.push({ type: 'sale', date: d.toISOString(), desc: `Venda #${id}`, amount: total });
  }
  renderOrders(); renderTopProducts(); renderStockTable(); renderRecentTx(); updateKPIs(); updateSalesChart();
}
// gerar demonstração
generateDemoSales();