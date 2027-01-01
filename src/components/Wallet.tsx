import { ArrowDownToLine, ArrowUpFromLine, Clock3, ShieldCheck, Wallet as WalletIcon } from 'lucide-react';

export default function Wallet() {
  return (
    <section className="wallet-page">
      <div className="wallet-heading">
        <div>
          <span className="eyebrow muted">YOUR MONEY, IN ONE PLACE</span>
          <h1>FAPRESKI Wallet</h1>
          <p>A secure home for your marketplace payments.</p>
        </div>
        <span className="wallet-mark"><WalletIcon size={25}/></span>
      </div>

      <div className="wallet-balance-card">
        <div className="wallet-balance-top">
          <span>Available balance</span>
          <span className="wallet-status"><i/> Setup in progress</span>
        </div>
        <div className="wallet-balance-value">₦ —</div>
        <p>Your wallet balance will appear here once wallet services are activated.</p>
        <div className="wallet-actions">
          <button type="button" disabled><ArrowDownToLine size={17}/> Add money</button>
          <button type="button" disabled><ArrowUpFromLine size={17}/> Withdraw</button>
        </div>
      </div>

      <div className="wallet-info-grid">
        <article className="wallet-info-card">
          <span className="wallet-info-icon"><ShieldCheck size={20}/></span>
          <div><h2>Protected payments</h2><p>Marketplace payments will be held securely while an order is in progress, then released according to the agreed delivery and confirmation process.</p></div>
        </article>
        <article className="wallet-info-card">
          <span className="wallet-info-icon"><Clock3 size={20}/></span>
          <div><h2>Clear transaction records</h2><p>When enabled, you’ll be able to review payment activity, pending funds, available funds and transaction status.</p></div>
        </article>
      </div>

      <div className="wallet-activity-card">
        <div className="wallet-section-heading"><div><h2>Recent activity</h2><p>Your wallet transactions will appear here.</p></div></div>
        <div className="wallet-empty-state"><span><WalletIcon size={23}/></span><b>No transactions yet</b><p>Your activity will show here after wallet services go live.</p></div>
      </div>
      <p className="wallet-footnote">Wallet funding, withdrawals and protected checkout are not active yet. No money can be deposited or withdrawn from this page at this stage.</p>
    </section>
  );
}
