import { useState } from 'react';
import { ArrowRight, Sparkles } from 'lucide-react';

type Props = {
  onFinish: (path: 'explore' | 'seller', goToKyc: boolean) => Promise<void>;
};

const particles = Array.from({ length: 30 }, (_, index) => ({
  left: `${(index * 37 + 11) % 100}%`,
  delay: `-${(index * 0.83) % 13}s`,
  duration: `${8 + (index % 8)}s`,
  size: `${2 + (index % 3)}px`,
}));

export default function NewUserOnboarding({ onFinish }: Props) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const getStarted = async () => {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await onFinish('explore', false);
    } catch (e: any) {
      setError(e?.message || 'We could not open FAPRESKI. Please try again.');
      setBusy(false);
    }
  };

  return (
    <div className="new-user-onboarding cosmic-welcome" role="dialog" aria-modal="true" aria-labelledby="onboarding-title">
      <div className="onboarding-starfield" aria-hidden="true">
        {particles.map((particle, index) => (
          <span key={index} style={{ left: particle.left, animationDelay: particle.delay, animationDuration: particle.duration, width: particle.size, height: particle.size }} />
        ))}
      </div>
      <div className="onboarding-glow onboarding-glow-one" />
      <div className="onboarding-glow onboarding-glow-two" />
      <header className="onboarding-topbar">
        <span className="onboarding-wordmark">FAPRESKI</span>
        <span className="onboarding-step-label">WELCOME ABOARD</span>
      </header>
      <main className="onboarding-content">
        <section className="onboarding-panel onboarding-welcome cosmic-welcome-panel">
          <span className="onboarding-kicker"><Sparkles size={14} /> DISCOVER MORE. CONNECT BETTER.</span>
          <div className="onboarding-3d-wrap">
            <h1 id="onboarding-title" className="onboarding-3d-title"><span>Welcome to</span><strong>FAPRESKI</strong></h1>
          </div>
          <p className="onboarding-lead">Your space to discover businesses, meet people, explore opportunities and grow your ideas across Nigeria.</p>
          <p className="onboarding-profile-tip">Make FAPRESKI yours: add a profile photo, choose your username and write a short bio. You can do this anytime from <strong>Profile → Edit profile</strong>.</p>
          {error && <p className="onboarding-error" role="alert">{error}</p>}
          <button className="onboarding-primary" onClick={() => void getStarted()} disabled={busy}>
            {busy ? 'Getting things ready…' : 'Get started'} <ArrowRight size={18} />
          </button>
          <div className="onboarding-trust-line"><Sparkles size={14} /> One community. Endless possibilities.</div>
        </section>
      </main>
      <footer className="onboarding-footer">BUILT FOR DISCOVERY AND CONNECTION ACROSS NIGERIA</footer>
    </div>
  );
}
