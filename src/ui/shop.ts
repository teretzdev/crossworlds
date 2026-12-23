import type { Zone } from '../data/town';
import { PALETTES } from '../data/palettes';
import {
  EXCHANGE_AMOUNT,
  EXCHANGE_FEE,
  HINT_PRICE,
  ITEM_BY_ID,
  ITEMS,
  KEY_RECHARGE_PRICE,
  KIND_LABEL,
  KIND_ORDER,
  SELL_RESOURCE_PRICE,
  SHOPS,
  ZONE_ORDER,
  moneyLabel,
} from '../data/shops';
import {
  JOB_KIND_LABEL,
  KEY_HINTS,
  RANK2_JOBS,
  RANK3_JOBS,
  RANK_TITLES,
  rankForJobs,
  type JobKind,
} from '../data/jobs';
import { formatMMSS } from '../game/clock';

export interface ShopStack {
  id: string;
  qty: number;
}

export interface ShopJobVM {
  id: string;
  kind: JobKind;
  gateId: string;
  gateName: string;
  title: string;
  desc: string;
  reward: number;
  status: 'open' | 'active' | 'done';
}

export interface ShopViewModel {
  zone: Zone;
  currencies: Record<Zone, number>;
  bag: ShopStack[];
  nextWaitLabel: 'dawn' | 'dusk';
  day: number;
  jobsDone: number;
  activeJobId: string | null;
  jobs: ShopJobVM[];
  keyHintLevel: number;
  gateHint: string;
  keyRecharge: { left: number }; // game minutes left on the zone key recharge
  zoneKeyName: string;
}

function esc(text: string): string {
  return text.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] ?? c);
}

export function renderShop(card: HTMLElement, vm: ShopViewModel): void {
  const zone = vm.zone;
  const shop = SHOPS[zone];
  const rank = rankForJobs(vm.jobsDone);
  const stock = ITEMS.filter((i) => i.zone === zone && i.kind !== 'key').sort(
    (a, b) => KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind) || a.price - b.price,
  );

  const wallet = ZONE_ORDER.map(
    (z) =>
      `<span class="wallet-item${z === zone ? ' current' : ''}">${esc(PALETTES[z].title)}: <strong>${esc(
        moneyLabel(z, vm.currencies[z]),
      )}</strong></span>`,
  ).join('');

  const nextRank =
    rank === 1
      ? `${RANK2_JOBS - vm.jobsDone} more job${RANK2_JOBS - vm.jobsDone === 1 ? '' : 's'} to Rank 2 — Regular`
      : rank === 2
        ? `${RANK3_JOBS - vm.jobsDone} more job${RANK3_JOBS - vm.jobsDone === 1 ? '' : 's'} to Rank 3 — Trusted (or one crew-gate job)`
        : 'top rank at this shop';

  const jobRows = vm.jobs
    .map((job) => {
      let action: string;
      if (job.status === 'done') action = `<span class="lock">Done today</span>`;
      else if (job.status === 'active') action = `<button class="btn ghost" data-action="job-drop">Drop job</button>`;
      else if (vm.activeJobId) action = `<span class="lock">One job at a time</span>`;
      else action = `<button class="btn" data-action="job-take" data-id="${job.id}">Take job</button>`;
      return `<div class="shop-row job-row${job.status === 'active' ? ' active' : ''}">
        <div class="shop-info">
          <div class="shop-item-name">${esc(job.title)} <span class="tag">${esc(JOB_KIND_LABEL[job.kind])}</span>${
            job.status === 'active' ? ' <span class="tag">Active</span>' : ''
          }</div>
          <div class="shop-desc">${esc(job.desc)}</div>
          <div class="shop-desc">${esc(job.gateName)} · paid in ${esc(shop.unit)}</div>
        </div>
        <div class="shop-act">
          <div class="price">${esc(moneyLabel(zone, job.reward))}</div>
          ${action}
        </div>
      </div>`;
    })
    .join('');

  const stockRows = stock
    .map((item) => {
      const stack = vm.bag.find((s) => s.id === item.id);
      const bagRoom = !!stack || vm.bag.length < 8;
      const canBuy = item.rank <= rank && vm.currencies[zone] >= item.price && bagRoom;
      const action =
        item.rank > rank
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

  const steps = KEY_HINTS[zone];
  let hintsBody: string;
  if (rank < 2) {
    hintsBody = `<p class="shop-note">Hints unlock at Rank 2 — Regular (finish ${RANK2_JOBS} jobs at this shop).</p>`;
  } else {
    const shown = steps
      .slice(0, vm.keyHintLevel)
      .map((s, i) => `<div><strong>Key step ${i + 1}:</strong> ${esc(s)}</div>`)
      .join('');
    const keyHintDone = vm.keyHintLevel >= steps.length;
    const keyDisabled = keyHintDone || vm.currencies[zone] < HINT_PRICE;
    const gateDisabled = vm.currencies[zone] < HINT_PRICE;
    hintsBody = `
      ${shown ? `<div class="hint-box">${shown}</div>` : ''}
      <div class="shop-row">
        <div class="shop-info">
          <div class="shop-item-name">Key hint (where your zone's key is)</div>
          <div class="shop-desc">${
            keyHintDone ? 'All key steps given.' : `Gives step ${vm.keyHintLevel + 1} of ${steps.length}. One step only (S4).`
          }</div>
        </div>
        <div class="shop-act">
          <div class="price">${esc(moneyLabel(zone, HINT_PRICE))}</div>
          <button class="btn" data-action="hint-key" ${keyDisabled ? 'disabled' : ''}>Buy key hint</button>
        </div>
      </div>
      <div class="shop-row">
        <div class="shop-info">
          <div class="shop-item-name">Gate hint (when a gate opens)</div>
          <div class="shop-desc">${vm.gateHint ? esc(vm.gateHint) : 'Tells you the next timed gate to open in this zone.'}</div>
        </div>
        <div class="shop-act">
          <div class="price">${esc(moneyLabel(zone, HINT_PRICE))}</div>
          <button class="btn" data-action="hint-gate" ${gateDisabled ? 'disabled' : ''}>Buy gate hint</button>
        </div>
      </div>`;
  }

  const rechargeDesc =
    rank < 3
      ? `Unlocks at Rank 3 — Trusted. Recharges the ${esc(vm.zoneKeyName)} at once.`
      : vm.keyRecharge.left > 0
        ? `The ${esc(vm.zoneKeyName)} is recharging (${formatMMSS(vm.keyRecharge.left)}). Pay to charge it now.`
        : `The ${esc(vm.zoneKeyName)} is charged and ready.`;
  const rechargeAction =
    rank < 3
      ? `<span class="lock">Rank 3</span>`
      : `<button class="btn" data-action="recharge-key" ${
          vm.keyRecharge.left <= 0 || vm.currencies[zone] < KEY_RECHARGE_PRICE ? 'disabled' : ''
        }>Recharge now</button>`;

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
    <div class="shop-rank"><strong>Rank ${rank} — ${esc(RANK_TITLES[rank])}</strong> · ${vm.jobsDone} job${
      vm.jobsDone === 1 ? '' : 's'
    } done at this shop · ${esc(nextRank)}</div>
    <div class="wallet">${wallet}</div>
    <section class="shop-sec">
      <h3>Job board — Day ${vm.day}</h3>
      ${jobRows}
      <p class="shop-note">Finish a job by crossing its gate. One job at a time per shop. Jobs turn over each game day.</p>
    </section>
    <section class="shop-sec">
      <h3>Stock</h3>
      ${stockRows}
      <p class="shop-note">Base stock is unlimited (S5). Rank 2 — Regular: key copies and hints. Rank 3 — Trusted: zone ward, anchor and key recharge.</p>
    </section>
    <section class="shop-sec">
      <h3>Hints — Rank 2</h3>
      ${hintsBody}
    </section>
    <section class="shop-sec">
      <h3>Services — Rank 3</h3>
      <div class="shop-row">
        <div class="shop-info">
          <div class="shop-item-name">Key recharge <span class="tag">Service</span></div>
          <div class="shop-desc">${rechargeDesc}</div>
        </div>
        <div class="shop-act">
          <div class="price">${esc(moneyLabel(zone, KEY_RECHARGE_PRICE))}</div>
          ${rechargeAction}
        </div>
      </div>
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
    <p class="shop-foot">No weapons in the shop. Guards do not enter (R22). Prices and ranks: planning/04-breacher-shops.md.</p>
  `;
}
