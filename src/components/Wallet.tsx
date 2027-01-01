import {
  ArrowDownToLine,
  ArrowLeftRight,
  ArrowUpFromLine,
  BadgePercent,
  Building2,
  Clock3,
  History,
  ShieldCheck,
  Wallet as WalletIcon,
} from 'lucide-react';
import './Wallet.css';

const actions = [
  { label: 'Add money', detail: 'Fund wallet', icon: ArrowDownToLine },
  { label: 'Transfer', detail: 'To FAPRESKI or bank', icon: ArrowLeftRight, featured: true },
  { label: 'Withdraw', detail: 'To your bank', icon: ArrowUpFromLine },
  { label: 'History', detail: 'View activity', icon: History, href: '#wallet-activity' },
];

export default function Wallet() {
  return (
    <section className="wallet-page">
      <header className="wallet-heading">
        <div>
          <span className="wallet-eyebrow">YOUR MONEY, IN ONE PLACE</span>
          <h1>Wallet</h1>
          <p>Manage marketplace earnings, payments and payouts.</p>
        </div>
        <span className="wallet-mark" aria-hidden="true"><WalletIcon size={24} /></span>
      </header>

      <section className="wallet-overview" aria-label="Wallet balance overview">
        <div className="wallet-overview-top">
          <span>Available balance</span>
          <span className="wallet-status"><i /> Setup in progress</span>
        </div>
        <div className="wallet-balance-value">₦ —</div>
        <p className="wallet-overview-caption">Your spendable balance will appear here when wallet services are activated.</p>
        <div className="wallet-balance-split">
          <div>
            <span>Pending</span>
            <b>₦ —</b>
            <small>Protected order funds</small>
          </div>
          <div>
            <span>Total earnings</span>
            <b>₦ —</b>
            <small>Marketplace sales, after fees</small>
          </div>
        </div>
      </section>

      <section className="wallet-actions-section" aria-label="Quick wallet actions">
        <div className="wallet-section-title">
          <h2>Quick actions</h2>
          <span>Coming soon</span>
        </div>
        <div className="wallet-quick-actions">
          {actions.map(({ label, detail, icon: Icon, featured, href }) => (
            href ? (
              <a className="wallet-action-card wallet-action-link" href={href} key={label}>
                <span className="wallet-action-icon"><Icon size={20} /></span>
                <b>{label}</b>
                <small>{detail}</small>
              </a>
            ) : (
              <button className={'wallet-action-card' + (featured ? ' featured' : '')} type="button" disabled key={label}>
                <span className="wallet-action-icon"><Icon size={20} /></span>
                <b>{label}</b>
                <small>{detail}</small>
              </button>
            )
          ))}
        </div>
      </section>

      <section className="wallet-feature-grid" aria-label="Wallet services">
        <article className="wallet-feature-card">
          <span className="wallet-feature-icon"><ShieldCheck size={19} /></span>
          <div>
            <h3>Protected orders</h3>
            <p>Order funds stay pending until delivery is confirmed by both buyer and seller. Disputes can pause release.</p>
          </div>
        </article>
        <article className="wallet-feature-card">
          <span className="wallet-feature-icon"><Building2 size={19} /></span>
          <div>
            <h3>Bank withdrawals</h3>
            <p>Verified vendors will be able to withdraw released earnings to their Nigerian bank accounts.</p>
          </div>
        </article>
      </section>

      <section className="wallet-fee-card">
        <span className="wallet-fee-icon"><BadgePercent size={20} /></span>
        <div className="wallet-fee-content">
          <div className="wallet-fee-heading">
            <h2>1% FAPRESKI marketplace fee</h2>
            <span>Seller proceeds</span>
          </div>
          <p>Buyers pay the listed price. The fee is deducted from the seller's proceeds and shown before payout.</p>
          <div className="wallet-fee-example">
            <div><small>Item price</small><b>₦100,000</b></div>
            <div><small>FAPRESKI fee</small><b>−₦1,000</b></div>
            <div><small>Seller receives</small><b>₦99,000</b></div>
          </div>
          <small className="wallet-fee-caption">Illustrative marketplace-order example. Any payment-provider charges will be disclosed separately.</small>
        </div>
      </section>

      <section className="wallet-activity-card" id="wallet-activity">
        <div className="wallet-section-title">
          <div><h2>Recent activity</h2><p>Your latest wallet transactions will appear here.</p></div>
          <Clock3 size={18} />
        </div>
        <div className="wallet-empty-state">
          <span><History size={22} /></span>
          <b>No activity yet</b>
          <p>Deposits, transfers, payouts and order payments will show here once the wallet is live.</p>
        </div>
      </section>

      <p className="wallet-footnote">Wallet funding, transfers, withdrawals and protected checkout are not active yet. No money can be moved from this screen today. Services will launch after secure payment, payout and regulatory arrangements are completed.</p>
    </section>
  );
}
