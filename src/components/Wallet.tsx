import { ArrowDownToLine, ArrowLeftRight, ArrowUpFromLine, Building2, Clock3, ShieldCheck, Wallet as WalletIcon, BadgePercent } from 'lucide-react';

const actions = [
  { label: 'Add money', detail: 'Fund your wallet', icon: ArrowDownToLine },
  { label: 'Transfer', detail: 'FAPRESKI wallet or bank', icon: ArrowLeftRight, featured: true },
  { label: 'Withdraw', detail: 'Pay out to your bank', icon: ArrowUpFromLine },
];

const balanceCards = [
  { label: 'Available balance', value: '₦ —', detail: 'Ready to use or withdraw' },
  { label: 'Pending balance', value: '₦ —', detail: 'Protected orders not yet released' },
  { label: 'Total earnings', value: '₦ —', detail: 'Your marketplace sales, after fees' },
];

export default function Wallet() {
  return (
    <section className="wallet-page">
      <div className="wallet-heading">
        <div><span className="eyebrow muted">FAPRESKI FINANCIAL</span><h1>FAPRESKI Wallet</h1><p>Your marketplace money, transfers and payouts in one place.</p></div>
        <span className="wallet-mark"><WalletIcon size={25}/></span>
      </div>

      <div className="wallet-balance-card">
        <div className="wallet-balance-top"><span>Wallet overview</span><span className="wallet-status"><i/> Setup in progress</span></div>
        <div className="wallet-balance-value">₦ —</div>
        <p>Your wallet balance will appear here once secure wallet services are activated.</p>
        <div className="wallet-account-note"><ShieldCheck size={16}/> Protected order funds stay separate until the order is completed.</div>
      </div>

      <div className="wallet-balance-grid">
        {balanceCards.map(card => (
          <article className="wallet-balance-tile" key={card.label}>
            <span>{card.label}</span><b>{card.value}</b><small>{card.detail}</small>
          </article>
        ))}
      </div>

      <div className="wallet-quick-actions" aria-label="Wallet actions">
        {actions.map(({label,detail,icon:Icon,featured}) => (
          <button className={'wallet-action-card' + (featured ? ' featured' : '')} type="button" disabled key={label}>
            <span className="wallet-action-icon"><Icon size={20}/></span><b>{label}</b><small>{detail}</small><em>Coming soon</em>
          </button>
        ))}
      </div>

      <div className="wallet-transfer-note"><span className="wallet-transfer-note-icon"><Building2 size={20}/></span><div><b>Move money with confidence</b><p>Planned support includes FAPRESKI-to-FAPRESKI transfers and withdrawals to verified Nigerian bank accounts. Bank payouts will be available to vendors after eligible order funds are released.</p></div></div>

      <div className="wallet-fee-card">
        <span className="wallet-fee-icon"><BadgePercent size={20}/></span>
        <div className="wallet-fee-copy">
          <div className="wallet-fee-heading"><b>Clear 1% FAPRESKI transaction fee</b><span>Marketplace orders</span></div>
          <p>The fee is deducted from the seller’s proceeds. Buyers pay the listed product price; sellers see the fee and their net payout before confirming.</p>
          <div className="wallet-fee-example">
            <div><small>Example product price</small><b>₦100,000</b></div>
            <div><small>FAPRESKI fee (1%)</small><b>− ₦1,000</b></div>
            <div><small>Seller receives</small><b>₦99,000</b></div>
          </div>
          <small className="wallet-example-caption">Illustrative example only. Actual charges will be shown at checkout and before payout.</small>
        </div>
      </div>

      <div className="wallet-info-grid">
        <article className="wallet-info-card"><span className="wallet-info-icon"><ShieldCheck size={20}/></span><div><h2>Protected marketplace payments</h2><p>Eligible order payments will remain pending while an order is in progress and will be released after the agreed delivery confirmations, subject to refunds and disputes.</p></div></article>
        <article className="wallet-info-card"><span className="wallet-info-icon"><Clock3 size={20}/></span><div><h2>Transaction history</h2><p>Track deposits, transfers, withdrawals, order payments, service fees and payout statuses in one activity record.</p></div></article>
      </div>

      <div className="wallet-activity-card"><div className="wallet-section-heading"><div><h2>Recent activity</h2><p>Your wallet transactions will appear here.</p></div></div><div className="wallet-empty-state"><span><WalletIcon size={23}/></span><b>No transactions yet</b><p>Your activity will appear here after wallet services go live.</p></div></div>
      <p className="wallet-footnote">Wallet funding, transfers, withdrawals and protected checkout are not active yet. No money can be deposited, transferred or withdrawn from this page at this stage. Services will launch after secure payment, payout and regulatory arrangements are completed.</p>
    </section>
  );
}
