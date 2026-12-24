import { useEffect, useState } from 'react';
import { BadgeCheck, ClipboardList, MessageCircle, Plus, RefreshCw, Store } from 'lucide-react';
import { supabase } from '../lib/supabase';

type Props = {
  userId: string;
  kycApproved: boolean;
  onGoKyc: () => void;
  onCreateListing: () => void;
  onOpenEnquiries: () => void;
  onNotice: (message: string) => void;
};

export default function VendorDashboard({ userId, kycApproved, onGoKyc, onCreateListing, onOpenEnquiries, onNotice }: Props) {
  const [loading, setLoading] = useState(true);
  const [vendors, setVendors] = useState<any[]>([]);
  const [listingCount, setListingCount] = useState(0);
  const [enquiryCount, setEnquiryCount] = useState(0);

  const load = async () => {
    if (!userId) return;
    setLoading(true);
    try {
      const { data: vendorRows, error: vendorError } = await supabase.from('vendors')
        .select('id,business_name,category,description,verified,is_open,created_at')
        .eq('owner_id', userId).order('created_at', { ascending: false });
      if (vendorError) throw vendorError;
      const items = vendorRows || [];
      setVendors(items);
      const ids = items.map(v => v.id);
      if (!ids.length) { setListingCount(0); setEnquiryCount(0); return; }
      const [listings, enquiries] = await Promise.all([
        supabase.from('listings').select('id', { count: 'exact', head: true }).in('vendor_id', ids),
        supabase.from('vendor_enquiries').select('id', { count: 'exact', head: true }).in('vendor_id', ids),
      ]);
      if (listings.error) throw listings.error;
      if (enquiries.error) throw enquiries.error;
      setListingCount(listings.count || 0);
      setEnquiryCount(enquiries.count || 0);
    } catch (error: any) {
      onNotice(error?.message || 'Could not load your Vendor Dashboard.');
    } finally { setLoading(false); }
  };

  useEffect(() => { void load(); }, [userId]);

  return <main className="vendor-dashboard-page">
    <header className="section-heading">
      <div><span className="eyebrow muted">FAPRESKI FOR BUSINESS</span><h1>Vendor Dashboard</h1><p>Manage your business presence, listings and customer enquiries.</p></div>
      <button className="icon-btn" onClick={() => void load()} aria-label="Refresh dashboard"><RefreshCw size={18}/></button>
    </header>
    {loading ? <div className="empty-state"><p>Loading your vendor workspace…</p></div> : vendors.length === 0 ? <section className="vendor-dashboard-empty">
      <Store size={34}/><h2>{kycApproved ? 'Your vendor access is ready' : 'Start selling on FAPRESKI'}</h2>
      <p>{kycApproved ? 'Your KYC is approved. Create your first listing to set up your vendor profile and start reaching customers.' : 'Set up your vendor profile and complete KYC. Your documents are reviewed by an administrator before you can publish listings.'}</p>
      {kycApproved
        ? <button className="primary-btn" onClick={onCreateListing}>Create your first listing <Plus size={17}/></button>
        : <button className="primary-btn" onClick={onGoKyc}>Become a vendor <BadgeCheck size={17}/></button>}
    </section> : <>
      {!kycApproved && <div className="auth-feedback">Your vendor KYC must be approved before you can publish public listings. You can still review your vendor details here.</div>}
      <div className="vendor-dashboard-stats">
        <article><Store size={20}/><strong>{vendors.length}</strong><span>Business profiles</span></article>
        <article><ClipboardList size={20}/><strong>{listingCount}</strong><span>Listings</span></article>
        <article><MessageCircle size={20}/><strong>{enquiryCount}</strong><span>Enquiries</span></article>
      </div>
      <section className="vendor-dashboard-businesses"><div className="section-heading"><h2>Your businesses</h2>{kycApproved&&<button className="primary-btn" onClick={onCreateListing}><Plus size={16}/> Create listing</button>}</div>
        {vendors.map(v => <article className="vendor-dashboard-business" key={v.id}><div><h3>{v.business_name}</h3><p>{v.category || 'Business'} · {v.is_open ? 'Open' : 'Availability not set'}</p></div><span className="status-pill">{v.verified ? 'Verified vendor' : 'Vendor profile'}</span></article>)}
      </section>
      <section className="vendor-dashboard-actions"><button className="secondary-btn" onClick={onOpenEnquiries}><MessageCircle size={17}/> Manage enquiries</button>{!kycApproved&&<button className="secondary-btn" onClick={onGoKyc}>View KYC status</button>}</section>
    </>}
  </main>;
}
