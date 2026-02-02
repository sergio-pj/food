// script.js - módulo principal (sem dependências)
// Responsabilidades: carregar cardápio, montar lanches, gerir carrinho, cupom e checkout via WhatsApp

const state = {
  menu: null,
  cart: [],
  coupon: null
};

const SELECTORS = {
  menu:'#menu',
  category:'#category-filter',
  search:'#search',
  assembler:'#assembler',
  assemblerContent:'#assembler-content',
  cart:'#cart',
  cartItems:'#cart-items',
  cartBadge:'#cart-badge',
  subtotal:'#subtotal',
  discount:'#discount',
  total:'#total',
  couponInput:'#coupon'
};

const STORAGE_KEY = 'sitefood_cart_v1';
const COUPONS = {
  'SAVE10':{type:'percent',value:10},
  'FIX5':{type:'fixed',value:5}
};

// PIX settings: personalize `PIX_KEY` e `PIX_MERCHANT_NAME` / `PIX_MERCHANT_CITY`
const PIX_KEY = '+5511916885328'; // troque para sua chave Pix (ex: email, CPF/CNPJ ou tel no formato +55...)
const PIX_MERCHANT_NAME = 'SiteFood'; // até 25 caracteres
const PIX_MERCHANT_CITY = 'SAO PAULO'; // até 15 caracteres

// Número de WhatsApp (formato internacional, sem sinais): 55 + DDD + número
const WA_NUMBER = '5511916885328'; // (11) 916885328

// UTIL
const qs = s => document.querySelector(s);
const qsa = s => Array.from(document.querySelectorAll(s));
const money = v => 'R$ ' + v.toFixed(2).replace('.',',');

// Carregar cardápio JSON
async function loadMenu(){
  try{
    const res = await fetch('cardapio.json');
    if(!res.ok) throw new Error('Falha ao carregar cardapio.json: ' + res.status);
    state.menu = await res.json();
    // normalize shape
    state.menu = state.menu || {};
    state.menu.products = state.menu.products || [];
    state.menu.categories = state.menu.categories || [];
  }catch(err){
    console.error('loadMenu error', err);
    state.menu = {products: [], categories: []};
  }
}

// Render categorias no select
function renderCategories(){
  const sel = qs(SELECTORS.category);
  if(!sel) return;
  // reset options except the default first option
  sel.innerHTML = '<option value="all">Todas</option>';
  // derive categories from menu if not explicitly provided
  const catsFromProducts = Array.from(new Set((state.menu && state.menu.products || []).map(p=>p.category).filter(Boolean)));
  const cats = (state.menu && state.menu.categories && state.menu.categories.length) ? state.menu.categories : catsFromProducts;
  cats.forEach(cat => {
    const opt = document.createElement('option'); opt.value = cat; opt.textContent = cat; sel.appendChild(opt);
  });
}

// Render produtos
function renderMenu(filterText = '', category = 'all'){
  const el = qs(SELECTORS.menu); if(!el) return; el.innerHTML = '';
  const products = (state.menu && state.menu.products ? state.menu.products : []).filter(p => {
    const matchText = (p.name + ' ' + p.description).toLowerCase().includes(filterText.toLowerCase());
    const matchCat = category === 'all' ? true : p.category === category;
    return matchText && matchCat;
  });
  products.forEach(p => el.appendChild(productCard(p)));
}

function productCard(p){
  const card = document.createElement('article'); card.className = 'card';
  const thumb = document.createElement('div'); thumb.className = 'thumb';
  const img = document.createElement('img'); img.src = p.image; img.alt = p.name; img.style.width='100%'; img.style.height='100%'; img.style.objectFit='cover'; thumb.appendChild(img);
  const info = document.createElement('div'); info.className='info';
  info.innerHTML = `<h3>${p.name} <span class="price">${money(p.price)}</span></h3><p>${p.description}</p>`;
  const actions = document.createElement('div'); actions.className='actions';
  const btn = document.createElement('button'); btn.className='btn btn-primary'; btn.textContent='Adicionar ao carrinho';
  btn.addEventListener('click', ()=> openAssembler(p, btn));
  // usar emoji no botão para identidade visual
  btn.textContent = '➕ Adicionar';
  actions.appendChild(btn);
  card.appendChild(thumb); card.appendChild(info); card.appendChild(actions);
  return card;
}

// Assembler modal - montar adicionais, observação e quantidade
function openAssembler(product, triggerElem){
  const modal = qs(SELECTORS.assembler);
  const content = qs(SELECTORS.assemblerContent);
  content.innerHTML = '';
  const title = document.createElement('h3'); title.textContent = product.name + ' - ' + money(product.price);
  const desc = document.createElement('p'); desc.textContent = product.description;
  const addonsWrap = document.createElement('div');
  addonsWrap.innerHTML = '<strong>Adicionais</strong>';
  const addons = product.addons || [];
  const addonsList = document.createElement('div');
  addonsList.style.display='flex'; addonsList.style.flexDirection='column'; addonsList.style.gap='8px';
  addons.forEach((a, idx) => {
    const id = `addon-${product.id}-${idx}`;
    const label = document.createElement('label'); label.className = 'addon';
    const input = document.createElement('input');
    input.type = 'checkbox'; input.dataset.price = a.price; input.dataset.name = a.name; input.id = id;
    const check = document.createElement('span'); check.className = 'check';
    const txt = document.createElement('span'); txt.className = 'label-text'; txt.textContent = `${a.name} (+${money(a.price)})`;
    label.appendChild(input); label.appendChild(check); label.appendChild(txt);
    addonsList.appendChild(label);
  });
  const obs = document.createElement('textarea'); obs.placeholder='Observações (ex: sem cebola)'; obs.rows=3; obs.style.width='100%'; obs.style.marginTop='8px';
  const qtyRow = document.createElement('div'); qtyRow.style.marginTop='8px'; qtyRow.innerHTML = 'Quantidade: <input type="number" id="asm-qty" value="1" min="1" style="width:60px;margin-left:8px" />';
  const addBtn = document.createElement('button'); addBtn.className='btn btn-primary'; addBtn.textContent='Adicionar';

  addBtn.addEventListener('click', ()=>{
    const checked = Array.from(addonsList.querySelectorAll('input[type=checkbox]:checked')).map(ch=>({name:ch.dataset.name, price:parseFloat(ch.dataset.price)}));
    const quantity = parseInt(document.getElementById('asm-qty').value,10) || 1;
    const observation = obs.value.trim();
    addToCart(product, checked, observation, quantity);
    closeAssembler();
    flyToCart(triggerElem);
  });

  content.appendChild(title); content.appendChild(desc); content.appendChild(addonsWrap); content.appendChild(addonsList); content.appendChild(qtyRow); content.appendChild(obs); content.appendChild(addBtn);
  modal.classList.remove('hidden');
}
function closeAssembler(){ qs(SELECTORS.assembler).classList.add('hidden'); qs(SELECTORS.assemblerContent).innerHTML=''; }
qs('#close-assembler')?.addEventListener('click', closeAssembler);

// Fly animation
function flyToCart(elem){
  try{
    const rect = elem.getBoundingClientRect();
    const badge = qs(SELECTORS.cartBadge).getBoundingClientRect();
    const fly = document.createElement('div'); fly.className='fly'; fly.style.left=rect.left+'px'; fly.style.top=rect.top+'px'; fly.style.width='28px'; fly.style.height='28px'; fly.style.borderRadius='50%'; fly.style.background='var(--accent)'; document.body.appendChild(fly);
    requestAnimationFrame(()=>{ fly.style.transform = `translate(${badge.left-rect.left}px, ${badge.top-rect.top}px) scale(.4)`; fly.style.opacity='0.2'; });
    setTimeout(()=>fly.remove(),700);
  }catch(e){/* fail silently */}
}

// Carrinho - adicionar item
function addToCart(product, addons, observation, qty){
  const uid = Date.now() + Math.random().toString(36).slice(2,7);
  const item = {uid, id:product.id, name:product.name, price:product.price, addons, observation, qty};
  state.cart.push(item);
  saveCart(); renderCart(); flashBadge();
}

function flashBadge(){ const b = qs(SELECTORS.cartBadge); b.classList.add('feedback'); setTimeout(()=>b.classList.remove('feedback'),350); }

function saveCart(){ localStorage.setItem(STORAGE_KEY, JSON.stringify({cart:state.cart, coupon: state.coupon})); }
function loadCart(){ const raw = localStorage.getItem(STORAGE_KEY); if(!raw) return; try{ const data=JSON.parse(raw); state.cart = data.cart || []; state.coupon = data.coupon || null;}catch(e){console.error(e);} }

function renderCart(){
  const wrap = qs(SELECTORS.cartItems); wrap.innerHTML='';
  state.cart.forEach(it => {
    const row = document.createElement('div'); row.className='cart-item';
    const meta = document.createElement('div'); meta.className='meta';
    let addonsText = '';
    if(it.addons && it.addons.length) addonsText = '<div style="font-size:0.9rem;color:#666">+' + it.addons.map(a=>a.name).join(', ') + '</div>';
    meta.innerHTML = `<strong>${it.name}</strong>${addonsText}<div style="font-size:0.9rem;color:#666">${it.observation || ''}</div><div style="font-weight:700">${money(itemTotal(it))}</div>`;
    const qty = document.createElement('div'); qty.className='qty-controls'; qty.innerHTML = `<button class="btn" data-action="dec">-</button><span>${it.qty}</span><button class="btn" data-action="inc">+</button><button class="btn" data-action="rm">Remover</button>`;
    qty.querySelector('[data-action=inc]').addEventListener('click', ()=>{ it.qty++; saveCart(); renderCart(); });
    qty.querySelector('[data-action=dec]').addEventListener('click', ()=>{ if(it.qty>1) it.qty--; saveCart(); renderCart(); });
    qty.querySelector('[data-action=rm]').addEventListener('click', ()=>{ state.cart = state.cart.filter(x=>x.uid!==it.uid); saveCart(); renderCart(); });
    row.appendChild(meta); row.appendChild(qty);
    wrap.appendChild(row);
  });
  updateTotals();
  updateBadge();
}

function itemTotal(it){
  const base = it.price;
  const addons = (it.addons||[]).reduce((s,a)=>s+a.price,0);
  return (base + addons) * it.qty;
}

function calcSubtotal(){ return state.cart.reduce((s,it)=>s+itemTotal(it),0); }

function updateTotals(){
  const subtotal = calcSubtotal();
  let discountVal = 0;
  if(state.coupon){
    const c = state.coupon;
    if(c.type==='percent') discountVal = subtotal * (c.value/100);
    else discountVal = c.value;
  }
  const total = Math.max(0, subtotal - discountVal);
  qs(SELECTORS.subtotal).textContent = money(subtotal);
  qs(SELECTORS.discount).textContent = money(discountVal);
  qs(SELECTORS.total).textContent = money(total);
}

function updateBadge(){ const count = state.cart.reduce((s,it)=>s+it.qty,0); qs(SELECTORS.cartBadge).textContent = count; }

// Cupom
qs('#apply-coupon')?.addEventListener('click', ()=>{
  const code = qs(SELECTORS.couponInput).value.trim().toUpperCase();
  if(!code){ alert('Insira um cupom'); return; }
  const c = COUPONS[code];
  if(!c){ alert('Cupom inválido'); return; }
  state.coupon = c; saveCart(); renderCart(); qs(SELECTORS.couponInput).classList.add('feedback'); setTimeout(()=>qs(SELECTORS.couponInput).classList.remove('feedback'),400);
});

// Checkout
qs('#checkout')?.addEventListener('click', ()=>{ qs('#checkout-modal').classList.remove('hidden'); });
qs('#close-checkout')?.addEventListener('click', ()=>{ qs('#checkout-modal').classList.add('hidden'); });

// Buscar CEP via viacep e preencher endereço
qs('#buscar-cep')?.addEventListener('click', async (e)=>{
  e.preventDefault();
  const raw = qs('#cf-cep')?.value || '';
  const cep = raw.replace(/\D/g,'');
  if(!cep || cep.length !== 8){ alert('Informe um CEP válido (8 dígitos)'); return; }
  try{
    const res = await fetch(`https://viacep.com.br/ws/${cep}/json/`);
    if(!res.ok) throw new Error('Erro na consulta do CEP');
    const data = await res.json();
    if(data.erro){ alert('CEP não encontrado'); return; }
    const addr = [data.logradouro, data.bairro, data.localidade ? data.localidade + '/' + data.uf : ''].filter(Boolean).join(', ');
    qs('#cf-address').value = addr;
    qs('#cf-number').focus();
  }catch(err){ console.error('CEP lookup error', err); alert('Não foi possível buscar o CEP'); }
});

qs('#checkout-form')?.addEventListener('submit', (e)=>{
  e.preventDefault();
  const form = e.target;
  const data = new FormData(form);
  const client = {name: data.get('name'), address: data.get('address'), payment: data.get('payment'), cep: data.get('cep'), number: data.get('number')};
  const message = buildWhatsAppMessage(client);
  (async ()=>{
    // tentar compartilhar com imagem usando Web Share API (Android Chrome e navegadores compatíveis)
    try{
      const shared = await tryShareWithImage(message);
      if(shared) return; // já abriu a caixa de compartilhamento
    }catch(err){ console.warn('shareWithImage failed', err); }
    // fallback: abrir diretamente a conversa para o número configurado
    const url = WA_NUMBER ? `https://wa.me/${WA_NUMBER}?text=` + encodeURIComponent(message) : 'https://wa.me/?text=' + encodeURIComponent(message);
    window.open(url, '_blank');
  })();
});

// tenta compartilhar uma imagem do primeiro item + texto via Web Share API
async function tryShareWithImage(text){
  if(!navigator.share) return false;
  if(!state.menu || !state.menu.products) return false;
  if(state.cart.length === 0) return false;
  try{
    // pegar imagem do primeiro produto do carrinho
    const first = state.cart[0];
    const prod = state.menu.products.find(p=>p.id === first.id) || state.menu.products[0];
    const imageUrl = prod && prod.image;
    if(!imageUrl) return false;
    // buscar o blob da imagem (funciona com data URLs e urls CORS se permitirem)
    const res = await fetch(imageUrl);
    if(!res.ok) return false;
    const blob = await res.blob();
    const fileExt = blob.type.split('/')[1] || 'png';
    const file = new File([blob], `pedido.${fileExt}`, {type: blob.type});
    // verificar se pode compartilhar arquivos
    if(navigator.canShare && navigator.canShare({files:[file]})){
      await navigator.share({files:[file], text});
      return true;
    }
    // se não puder compartilhar arquivos, tente apenas texto via share
    await navigator.share({text});
    return true;
  }catch(err){
    console.warn('tryShareWithImage error', err);
    return false;
  }
}

function buildWhatsAppMessage(client){
  // Mensagem formatada para WhatsApp (sem emojis) — negritos nas labels/total
  const lines = [];
  lines.push('*Pedido em preparo — SiteFood*');
  lines.push('');
  lines.push(`*Cliente:* ${client.name || '---'}`);
  if(client.cep) lines.push(`*CEP:* ${client.cep}`);
  lines.push(`*Endereço:* ${client.address || '---'}` + (client.number ? (`, Nº ${client.number}`) : ''));
  lines.push(`*Pagamento:* ${client.payment || '---'}`);
  lines.push('');
  lines.push('*Itens:*');
  state.cart.forEach(it => {
    const names = [it.name].concat((it.addons||[]).map(a=>a.name)).join(' + ');
    lines.push(`- ${it.qty}x ${names} — ${money(itemTotal(it))}`);
    if(it.observation) lines.push(`  _Obs:_ ${it.observation}`);
  });
  const subtotal = calcSubtotal();
  let discountVal = 0;
  if(state.coupon){ if(state.coupon.type==='percent') discountVal = subtotal*(state.coupon.value/100); else discountVal = state.coupon.value; }
  lines.push('');
  lines.push(`Subtotal: ${money(subtotal)}`);
  lines.push(`Desconto: ${money(discountVal)}`);
  lines.push(`*Total: ${money(Math.max(0, subtotal - discountVal))}*`);
  lines.push('');
  lines.push('Obrigado! Estamos preparando seu pedido e entraremos em contato em breve.');
  return lines.join('\n');
}



// UI bindings
qs('#open-cart')?.addEventListener('click', ()=>qs(SELECTORS.cart).classList.toggle('hidden'));
qs('#close-cart')?.addEventListener('click', ()=>qs(SELECTORS.cart).classList.add('hidden'));
qs(SELECTORS.search)?.addEventListener('input', e=>renderMenu(e.target.value, qs(SELECTORS.category).value));
qs(SELECTORS.category)?.addEventListener('change', e=>renderMenu(qs(SELECTORS.search).value, e.target.value));

// About modal bindings
qs('#close-about')?.addEventListener('click', ()=>qs('#about-modal').classList.add('hidden'));
// open about when tapping brand
qs('.brand')?.addEventListener('click', ()=>qs('#about-modal').classList.remove('hidden'));
qs('#open-about')?.addEventListener('click', (e)=>{ e.preventDefault(); qs('#about-modal').classList.remove('hidden'); });

// set current year in footer
const yearEl = qs('#year'); if(yearEl) yearEl.textContent = new Date().getFullYear();

// Init
async function init(){
  await loadMenu(); renderCategories(); loadCart(); renderMenu(); renderCart();
}

init();
