import { useEffect, useState } from 'react';
import { ArrowRight, Camera, CheckCircle2, ChevronLeft, Compass, MapPin, ShieldCheck, Sparkles, Store, UserRound } from 'lucide-react';

type OnboardingPath = 'explore' | 'seller';
type ProfileDraft = {
  display_name: string;
  username: string;
  bio: string;
  avatar_url: string;
  city: string;
  state: string;
};
type Props = {
  displayName: string;
  username: string;
  bio: string;
  avatarUrl: string;
  onSaveProfile: (draft: ProfileDraft) => Promise<void>;
  onUploadAvatar: (file: File) => Promise<string>;
  onFinish: (path: OnboardingPath, goToKyc: boolean) => Promise<void>;
};

const states = ['Abia','Adamawa','Akwa Ibom','Anambra','Bauchi','Bayelsa','Benue','Borno','Cross River','Delta','Ebonyi','Edo','Ekiti','Enugu','FCT','Gombe','Imo','Jigawa','Kaduna','Kano','Katsina','Kebbi','Kogi','Kwara','Lagos','Nasarawa','Niger','Ogun','Ondo','Osun','Oyo','Plateau','Rivers','Sokoto','Taraba','Yobe','Zamfara'];

export default function NewUserOnboarding({ displayName, username, bio, avatarUrl, onSaveProfile, onUploadAvatar, onFinish }: Props) {
  const [step, setStep] = useState(0);
  const [path, setPath] = useState<OnboardingPath | null>(null);
  const [draft, setDraft] = useState<ProfileDraft>({ display_name: displayName || '', username: username || '', bio: bio || '', avatar_url: avatarUrl || '', city: '', state: '' });
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setDraft(current => ({
      ...current,
      display_name: current.display_name || displayName || '',
      username: current.username || username || '',
      bio: current.bio || bio || '',
      avatar_url: current.avatar_url || avatarUrl || '',
    }));
  }, [displayName, username, bio, avatarUrl]);

  const update = (key: keyof ProfileDraft, value: string) => setDraft(current => ({ ...current, [key]: value }));
  const saveAndContinue = async () => {
    const cleanUsername = draft.username.trim().toLowerCase();
    if (!draft.display_name.trim()) { setError('Add the name you want people to see.'); return; }
    if (!/^[a-z0-9][a-z0-9_]{1,18}[a-z0-9]$/.test(cleanUsername)) {
      setError('Username must be 3–20 characters using lowercase letters, numbers and underscores.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await onSaveProfile({ ...draft, display_name: draft.display_name.trim(), username: cleanUsername, bio: draft.bio.trim(), city: draft.city.trim(), state: draft.state });
      setStep(3);
    } catch (e: any) {
      setError(e?.message || 'We could not save your profile. Please try again.');
    } finally {
      setBusy(false);
    }
  };
  const finish = async (goToKyc = false) => {
    if (!path || busy) return;
    setBusy(true);
    setError('');
    try { await onFinish(path, goToKyc); }
    catch (e: any) { setError(e?.message || 'We could not finish setup. Please try again.'); }
    finally { setBusy(false); }
  };

  return (
    <div className="new-user-onboarding" role="dialog" aria-modal="true" aria-labelledby="onboarding-title">
      <div className="onboarding-glow onboarding-glow-one" />
      <div className="onboarding-glow onboarding-glow-two" />
      <header className="onboarding-topbar">
        <span className="onboarding-wordmark">FAPRESKI</span>
        <span className="onboarding-step-label">{step === 0 ? 'YOUR NEXT CHAPTER' : `STEP ${Math.min(step, 3)} OF 3`}</span>
      </header>
      <main className="onboarding-content">
        {step === 0 && (
          <section className="onboarding-panel onboarding-welcome">
            <span className="onboarding-kicker"><Sparkles size={14} /> DISCOVER MORE. CONNECT BETTER.</span>
            <div className="onboarding-3d-wrap">
              <h1 id="onboarding-title" className="onboarding-3d-title"><span>Welcome to</span><strong>FAPRESKI</strong></h1>
            </div>
            <p className="onboarding-lead">Your space to discover businesses, meet people, explore opportunities and grow your ideas across Nigeria.</p>
            <button className="onboarding-primary" onClick={() => setStep(1)}>Let's get started <ArrowRight size={18} /></button>
            <div className="onboarding-trust-line"><ShieldCheck size={15} /> A few quick steps. Your account, your choice.</div>
          </section>
        )}

        {step === 1 && (
          <section className="onboarding-panel">
            <button className="onboarding-back" onClick={() => setStep(0)}><ChevronLeft size={16} /> Back</button>
            <span className="onboarding-kicker">FIRST, WHAT BRINGS YOU HERE?</span>
            <h1 id="onboarding-title" className="onboarding-section-title">Make FAPRESKI yours.</h1>
            <p className="onboarding-muted">Choose the path that best describes what you want to do. You can still use every part of the platform.</p>
            <div className="onboarding-choice-grid">
              <button className={path === 'explore' ? 'onboarding-choice selected' : 'onboarding-choice'} onClick={() => { setPath('explore'); setStep(2); setError(''); }}>
                <span className="onboarding-choice-icon"><Compass size={25} /></span>
                <b>Explore FAPRESKI</b>
                <span>Discover listings, connect with people, join conversations and find opportunities.</span>
                <i>I'm here to explore <ArrowRight size={16} /></i>
              </button>
              <button className={path === 'seller' ? 'onboarding-choice selected' : 'onboarding-choice'} onClick={() => { setPath('seller'); setStep(2); setError(''); }}>
                <span className="onboarding-choice-icon seller"><Store size={25} /></span>
                <b>Become a Seller</b>
                <span>Build your business presence and get ready to publish products or services.</span>
                <i>I'm here to sell <ArrowRight size={16} /></i>
              </button>
            </div>
          </section>
        )}

        {step === 2 && (
          <section className="onboarding-panel onboarding-profile-step">
            <button className="onboarding-back" onClick={() => setStep(1)}><ChevronLeft size={16} /> Back</button>
            <span className="onboarding-kicker"><UserRound size={14} /> YOUR PROFILE</span>
            <h1 id="onboarding-title" className="onboarding-section-title">Let people know you.</h1>
            <p className="onboarding-muted">A clear profile helps people recognise you and makes your conversations feel more personal.</p>
            <div className="onboarding-avatar-row">
              <label className="onboarding-avatar-upload">
                {draft.avatar_url ? <img src={draft.avatar_url} alt="Profile preview" /> : <Camera size={23} />}
                <input type="file" accept="image/jpeg,image/png,image/webp" onChange={async event => {
                  const file = event.target.files?.[0];
                  if (!file) return;
                  if (file.size > 5 * 1024 * 1024) { setError('Choose an image smaller than 5 MB.'); return; }
                  setUploading(true); setError('');
                  try { update('avatar_url', await onUploadAvatar(file)); }
                  catch (e: any) { setError(e?.message || 'Could not upload that photo.'); }
                  finally { setUploading(false); event.target.value = ''; }
                }} />
              </label>
              <span><b>{uploading ? 'Uploading photo…' : 'Add a profile picture'}</b><small>Optional · JPG, PNG or WEBP · Max 5 MB</small></span>
            </div>
            <div className="onboarding-fields">
              <label>Display name<input value={draft.display_name} onChange={e => update('display_name', e.target.value)} placeholder="What should people call you?" maxLength={60} /></label>
              <label>Username<input value={draft.username} onChange={e => update('username', e.target.value.toLowerCase().replace(/\s+/g, '_'))} placeholder="your_username" maxLength={20} autoCapitalize="none" autoCorrect="off" /></label>
              <label className="onboarding-field-wide">Short bio<textarea value={draft.bio} onChange={e => update('bio', e.target.value)} placeholder="A little about you (optional)" rows={3} maxLength={180} /></label>
              <label>State<select value={draft.state} onChange={e => update('state', e.target.value)}><option value="">Choose your state (optional)</option>{states.map(state => <option key={state} value={state}>{state === 'FCT' ? 'Abuja (FCT)' : state}</option>)}</select></label>
              <label>City / LGA<input value={draft.city} onChange={e => update('city', e.target.value)} placeholder="e.g. Ikeja, Wuse, Uyo" /></label>
            </div>
            {error && <p className="onboarding-error" role="alert">{error}</p>}
            <div className="onboarding-profile-actions">
              <button className="onboarding-primary" disabled={busy || uploading} onClick={() => void saveAndContinue()}>{busy ? 'Saving profile…' : 'Save and continue'} <ArrowRight size={17} /></button>
              <button className="onboarding-skip" disabled={busy || uploading} onClick={() => { setError(''); setStep(3); }}>Skip profile setup for now</button>
            </div>
          </section>
        )}

        {step === 3 && path === 'explore' && (
          <section className="onboarding-panel onboarding-finish-step">
            <span className="onboarding-success-icon"><CheckCircle2 size={28} /></span>
            <span className="onboarding-kicker">YOU'RE READY</span>
            <h1 id="onboarding-title" className="onboarding-section-title">Your city. Your community. Your FAPRESKI.</h1>
            <p className="onboarding-muted">Start with the marketplace, meet people in the community, join groups or explore careers. You can update your profile any time.</p>
            <button className="onboarding-primary" disabled={busy} onClick={() => void finish(false)}>{busy ? 'Finishing…' : 'Start exploring'} <ArrowRight size={18} /></button>
          </section>
        )}

        {step === 3 && path === 'seller' && (
          <section className="onboarding-panel onboarding-finish-step">
            <span className="onboarding-success-icon seller"><Store size={27} /></span>
            <span className="onboarding-kicker">SELLER SETUP</span>
            <h1 id="onboarding-title" className="onboarding-section-title">Let's get your business ready.</h1>
            <p className="onboarding-muted">To protect buyers and sellers, your identity must be verified before you can publish a listing. You can browse FAPRESKI while your KYC is being reviewed.</p>
            <div className="onboarding-kyc-note"><ShieldCheck size={19} /><span><b>Verification comes first</b><small>After approval, publishing your first listing creates your seller profile from your account and listing details. You do not need to finish KYC just to explore.</small></span></div>
            {error && <p className="onboarding-error" role="alert">{error}</p>}
            <button className="onboarding-primary" disabled={busy} onClick={() => void finish(true)}>{busy ? 'Opening verification…' : 'Complete KYC now'} <ArrowRight size={18} /></button>
            <button className="onboarding-skip" disabled={busy} onClick={() => void finish(false)}>I'll do this later</button>
          </section>
        )}
      </main>
      <footer className="onboarding-footer"><MapPin size={14} /> Built for discovery and connection across Nigeria.</footer>
    </div>
  );
}
