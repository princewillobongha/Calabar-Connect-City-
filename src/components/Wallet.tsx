import { ArrowDownToLine, ArrowLeftRight, ArrowUpFromLine, Building2, Clock3, ShieldCheck, Wallet as WalletIcon } from 'lucide-react';

const actions = [
  { label: 'Add money', detail: 'Fund your wallet', icon: ArrowDownToLine },
  { label: 'Transfer', detail: 'Send to a user or bank', icon: ArrowLeftRight, featured: true },
  { label: 'Withdraw', detail: 'Move money out', icon: ArrowUpFromLine },
];

export default function Wallet() {
  return (
    <section className="wallet-page">
      <div className="wallet-heading">
        <div><span className="eyebrow muted">FAPRESKI FINANCIAL</span><h1>Wallet</h1><p>Manage your money and marketplace payments in one place.</p></div>
        <span className="wallet-mark"><WalletIcon size={25}/></span>
      </div>
      <div className="wallet-balance-card">
        <div className="wallet-balance-top"><span>Available balance</span><span className="wallet-status"><i/> Coming soon</span></div>
        <div className="wallet-balance-value">₦ —</div>
        <p>Your available balance will appear here when FAPRESKI Wallet is activated.</p>
        <div className="wallet-account-note"><ShieldCheck size={16}/> Your protected marketplace funds will be shown separately.</div>
      </div>
      <div className="wallet-quick-actions" aria-label="Wallet actions">
        {actions.map(({label,detail,icon:Icon,featured}) => (
          <button className={'wallet-action-card' + (featured ? ' featured' : '')} type="button" disabled key={label}>
            <span className="wallet-action-icon"><Icon size={20}/></span><b>{label}</b><small>{detail}</small><em>Coming soon</em>
          </button>
        ))}
      </div>
      <div className="wallet-transfer-note"><span className="wallet-transfer-note-icon"><Building2 size={20}/></span><div><b>Transfer, your way</b><p>When transfers launch, you’ll be able to send money to another FAPRESKI wallet or, where supported, to a Nigerian bank account.</p></div></div>
      <div className="wallet-info-grid">
        <article className="wallet-info-card"><span className="wallet-info-icon"><ShieldCheck size={20}/></span><div><h2>Protected marketplace payments</h2><p>Eligible order payments will stay pending while an order is in progress and will be released according to the delivery, confirmation and dispute process.</p></div></article>
        <article className="wallet-info-card"><span className="wallet-info-icon"><Clock3 size={20}/></span><div><h2>Transaction history</h2><p>Review transfers, deposits, withdrawals, marketplace payments and their status in one clear activity record.</p></div></article>
      </div>
      <div className="wallet-activity-card"><div className="wallet-section-heading"><div><h2>Recent activity</h2><p>Your wallet transactions will appear here.</p></div></div><div className="wallet-empty-state"><span><WalletIcon size={23}/></span><b>No transactions yet</b><p>Your activity will appear here after wallet services go live.</p></div></div>
      <p className="wallet-footnote">Wallet funding, transfers, withdrawals and protected checkout are not active yet. No money can be deposited, transferred or withdrawn from this page at this stage.</p>
    </section>
  );
}
