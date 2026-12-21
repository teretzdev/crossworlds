import type { Zone } from '../data/town';
import { PALETTES } from '../data/palettes';
import {
  EXCHANGE_AMOUNT,
  EXCHANGE_FEE,
  ITEM_BY_ID,
  ITEMS,
  KIND_LABEL,
  KIND_ORDER,
  SELL_RESOURCE_PRICE,
  SHOPS,
  ZONE_ORDER,
  moneyLabel,
} from '../data/shops';

export interface ShopStack {
  id: string;
  qty: number;
}

export interface ShopViewModel {
  zone: Zone;
  currencies: Record<Zone, number>;
  bag: ShopStack[];
  nextWaitLabel: 'dawn' | 'dusk';
}

function esc(text: string): string {
  return text.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] ?? c);
}

export function renderShop(card: HTMLElement, vm: ShopViewModel): void {
  const zone = vm.zone;
  const shop = SHOPS[zone];
  const stock = ITEMS.filter((i) => i.zone === zone && i.kind !== 'key').sort(
    (a, b) => KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind) || a.price - b.price,
  );

  const wallet = ZONE_ORDER.map(
    (z) =>
      `<span class="wallet-item${z === zone ? ' current' : ''}">${esc(PALETTES[z].title)}: <strong>${esc(
        moneyLabel(z, vm.currencies[z]),
      )}</strong></span>`,
  ).join('');

  const stockRows = stock
    .map((item) => {
      const stack = vm.bag.find((s) => s.id === item.id);
      const bagRoom = !!stack || vm.bag.length < 8;
      const canBuy = item.rank === 1 && vm.currencies[zone] >= item.price && bagRoom;
      const action =
        item.rank > 1
          ? `<span class="lock">Rank ${item.rank}</span>`
          : `<button class="btn" data-action="buy" data-id="${item.id}" ${canBuy ? '' : 'disabled'}>Buy</button>`;
      return `<div class="shop-row">
        <div class="shop-info">
          <div class="shop-item-name">${esc(item.name)} <span class="tag">${esc(KIND_LABEL[item.kind])}</span></div>
          <div class="shop-desc">${esc(item.desc)}</div>
        </div>
        <div class="shop-act">
          <div class="price">${esc(moneyLabel(zone, item.price))}</div>
          ${action}
        </div>
      </div>`;
    })
    .join('');

  const sellables = vm.bag.filter((s) => {
    const it = ITEM_BY_ID[s.id];
    return !!it && it.kind === 'resource' && it.zone !== zone;
  });
  const sellRows =
    sellables.length === 0
      ? `<p class="shop-note">No other-zone resources in your bag. Each shop pays 20 for them (R24).</p>`
      : sellables
          .map((s) => {
            const it = ITEM_BY_ID[s.id];
            return `<div class="shop-row">
              <div class="shop-info">
                <div class="shop-item-name">${esc(it.name)} ×${s.qty}</div>
                <div class="shop-desc">${esc(PALETTES[it.zone].title)} resource. This shop pays double.</div>
              </div>
              <div class="shop-act">
                <div class="price">${esc(moneyLabel(zone, SELL_RESOURCE_PRICE))}</div>
                <button class="btn" data-action="sell" data-id="${s.id}">Sell 1</button>
              </div>
            </div>`;
          })
          .join('');

  const out = Math.floor(EXCHANGE_AMOUNT * (1 - EXCHANGE_FEE));
  const exchangeButtons = ZONE_ORDER.flatMap((from) =>
    ZONE_ORDER.filter((to) => to !== from).map((to) => {
      const disabled = vm.currencies[from] < EXCHANGE_AMOUNT;
      return `<button class="btn ghost" data-action="exchange" data-from="${from}" data-to="${to}" ${
        disabled ? 'disabled' : ''
      }>${EXCHANGE_AMOUNT} ${esc(SHOPS[from].unit)} → ${out} ${esc(SHOPS[to].unit)}</button>`;
    }),
  ).join('');

  card.innerHTML = `
    <div class="shop-head">
      <div>
        <div class="shop-tag">BREACHER SHOP · SAFE SPOT</div>
        <h2>${esc(shop.name)}</h2>
        <div class="shop-meta">${esc(shop.keeper)} · ${esc(shop.front)}</div>
        <div class="shop-meta">${esc(shop.look)} · Voice: ${esc(shop.voice)}</div>
      </div>
      <button class="close-btn" data-action="close" aria-label="Close">×</button>
    </div>
    <div class="wallet">${wallet}</div>
    <section class="shop-sec">
      <h3>Rank 1 stock</h3>
      ${stockRows}
      <p class="shop-note">Wards are open for the gate test. Anchors (Rank 3), key copies and hints (Rank 2) unlock with shop jobs in a later build.</p>
    </section>
    <section class="shop-sec">
      <h3>Sell other-zone resources</h3>
      ${sellRows}
    </section>
    <section class="shop-sec">
      <h3>Exchange money — 1:1, 10% fee (R23)</h3>
      <div class="exchange-grid">${exchangeButtons}</div>
    </section>
    <section class="shop-sec">
      <h3>Wait at this safe spot (R30)</h3>
      <div class="wait-row">
        <span class="shop-note">Skip time to the next ${vm.nextWaitLabel}.</span>
        <button class="btn" data-action="wait">Wait to next ${vm.nextWaitLabel}</button>
      </div>
    </section>
    <p class="shop-foot">No weapons in the shop. Guards do not enter (R22). Prices: planning/04-breacher-shops.md.</p>
  `;
}
