import { useEffect, useMemo, useState } from 'react';
import { MessageCircle, RefreshCw, Store, CheckCircle2, Inbox } from 'lucide-react';
import { supabase } from '../lib/supabase';

type Enquiry = {
  id: string; vendor_id: string; customer_id: string; listing_id: string | null;
  conversation_id: string | null; message: string | null; status: string; created_at: string;
  listing?: any; customer?: any; legacyCount?: number; legacyIds?: string[];
};

export default function VendorEnquiries({ userId, onNotice, onOpenConversation }: {
  userId?: string; onNotice: (message: string) => void; onOpenConversation: (conversationId: string) => void;
}) {
  const [rows, setRows] = useState<Enquiry[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all'|'new'|'responded'|'closed'>('all');
  const [updating, setUpdating] = useState('');
  const [businessNames, setBusinessNames] = useState<string[]>([]);

  const load = async () => {
    if (!userId) { setRows([]); setLoading(false); return; }
    setLoading(true);
    try {
      const { data: vendors, error: vendorError } = await supabase.from('vendors')
        .select('id,business_name').eq('owner_id', userId);
      if (vendorError) throw vendorError;
      const vendorIds = (vendors || []).map((v: any) => v.id);
      setBusinessNames((vendors || []).map((v: any) => v.business_name).filter(Boolean));
      if (!vendorIds.length) { setRows([]); return; }
      const { data: enquiries, error: enquiryError } = await supabase.from('vendor_enquiries')
        .select('id,vendor_id,customer_id,listing_id,conversation_id,message,status,created_at')
        .in('vendor_id', vendorIds).order('created_at', { ascending: false }).limit(300);
      if (enquiryError) throw enquiryError;
      const listingIds = [...new Set((enquiries || []).map((e: any) => e.listing_id).filter(Boolean))];
      const customerIds = [...new Set((enquiries || []).map((e: any) => e.customer_id).filter(Boolean))];
      const [listingResult, profileResult] = await Promise.all([
        listingIds.length ? supabase.from('listings').select('id,title,price_ngn').in('id', listingIds) : Promise.resolve({data:[],error:null} as any),
        customerIds.length ? supabase.from('profiles').select('id,username,display_name,avatar_url').in('id', customerIds) : Promise.resolve({data:[],error:null} as any),
      ]);
      if (listingResult.error) throw listingResult.error;
      if (profileResult.error) throw profileResult.error;
      const listingMap = new Map((listingResult.data || []).map((item: any) => [item.id, item]));
      const profileMap = new Map((profileResult.data || []).map((item: any) => [item.id, item]));
      const mapped = (enquiries || []).map((item: any) => ({
        ...item, listing: listingMap.get(item.listing_id), customer: profileMap.get(item.customer_id), legacyCount: 1, legacyIds: [item.id],
      })) as Enquiry[];
      const grouped = new Map<string, Enquiry>();
      for (const item of mapped) {
        const key = item.listing_id ? item.customer_id + ':' + item.listing_id : 'general:' + item.id;
        const existing = grouped.get(key);
        if (!existing) { grouped.set(key, item); continue; }
        existing.legacyCount = (existing.legacyCount || 1) + 1;
        existing.legacyIds = [...(existing.legacyIds || [existing.id]), item.id];
        if (!existing.conversation_id && item.conversation_id) existing.conversation_id = item.conversation_id;
        if (Date.parse(item.created_at) > Date.parse(existing.created_at)) {
          existing.created_at = item.created_at;
          existing.message = item.message || existing.message;
        }
      }
      setRows([...grouped.values()]);
    } catch (error: any) {
      onNotice(error?.message || 'Could not load seller enquiries.');
    } finally { setLoading(false); }
  };

  useEffect(() => { void load(); }, [userId]);

  const counts = useMemo(() => ({
    all: rows.length,
    new: rows.filter(row => row.status === 'new').length,
    responded: rows.filter(row => row.status === 'responded').length,
    closed: rows.filter(row => row.status === 'closed').length,
  }), [rows]);
  const visible = useMemo(() => filter === 'all' ? rows : rows.filter(row => row.status === filter), [rows, filter]);

  const closeEnquiry = async (row: Enquiry) => {
    if (updating) return;
    setUpdating(row.id);
    try {
      const { error } = await supabase.from('vendor_enquiries').update({ status: 'closed' }).in('id', row.legacyIds?.length ? row.legacyIds : [row.id]);
      if (error) throw error;
      setRows(previous => previous.map(item => item.id === row.id ? { ...item, status: 'closed' } : item));
      onNotice('Enquiry marked as closed.');
    } catch (error: any) { onNotice(error?.message || 'Could not update this enquiry.'); }
    finally { setUpdating(''); }
  };

  return <section className="vendor-enquiries-page">
    <div className="vendor-enquiries-heading">
      <div><span className="eyebrow muted">SELLER WORKSPACE</span><h1>Customer enquiries</h1>
        <p>{businessNames.length ? businessNames.join(' · ') : 'Manage messages from customers interested in your listings.'}</p></div>
      <button className="ghost-btn" onClick={() => void load()} disabled={loading}><RefreshCw size={16}/> Refresh</button>
    </div>
    <div className="vendor-enquiry-stats">
      <div><span>Total enquiries</span><b>{counts.all}</b></div>
      <div><span>New / Pending</span><b>{counts.new}</b></div>
      <div><span>Responded</span><b>{counts.responded}</b></div>
      <div><span>Closed</span><b>{counts.closed}</b></div>
    </div>
    <div className="vendor-enquiry-filters">
      {(['all','new','responded','closed'] as const).map(value => <button key={value} className={filter === value ? 'active' : ''} onClick={() => setFilter(value)}>{value === 'all' ? 'All' : value === 'new' ? 'New / Pending' : value[0].toUpperCase()+value.slice(1)} <span>{counts[value]}</span></button>)}
    </div>
    {loading ? <div className="empty-state"><RefreshCw size={24}/><p>Loading enquiries…</p></div>
      : !rows.length ? <div className="empty-state"><Store size={28}/><h3>No enquiries yet</h3><p>When customers contact you from a product listing, their enquiry will appear here.</p></div>
      : !visible.length ? <div className="empty-state"><Inbox size={26}/><h3>No {filter} enquiries</h3><p>Choose another filter to view your enquiries.</p></div>
      : <div className="vendor-enquiry-list">{visible.map(row => <article className="vendor-enquiry-card" key={row.id}>
        <div className="vendor-enquiry-card-top">
          <div className="vendor-enquiry-customer">{row.customer?.avatar_url ? <img src={row.customer.avatar_url} alt=""/> : <span>{(row.customer?.display_name || row.customer?.username || 'C').slice(0,1).toUpperCase()}</span>}
            <div><b>{row.customer?.display_name || row.customer?.username || 'Customer'}</b><small>{new Date(row.created_at).toLocaleString()}</small></div></div>
          <span className={'vendor-enquiry-status status-'+row.status}>{row.status}</span>
        </div>
        <div className="vendor-enquiry-product"><b>{row.listing?.title || 'Marketplace listing'}</b>{row.listing?.price_ngn != null && <span>₦{Number(row.listing.price_ngn).toLocaleString('en-NG')}</span>}</div>
        <p className="vendor-enquiry-message">{row.message || 'Customer contacted you about this listing.'}</p>{(row.legacyCount || 1) > 1 && <small className="muted">{row.legacyCount} earlier enquiry records are grouped here; original history is preserved.</small>}
        <div className="vendor-enquiry-actions">
          {row.conversation_id ? <button className="primary-btn" onClick={() => onOpenConversation(row.conversation_id!)}><MessageCircle size={16}/> Open conversation</button> : <span className="muted">No linked conversation</span>}
          {row.status !== 'closed' && <button className="ghost-btn" disabled={updating === row.id} onClick={() => void closeEnquiry(row)}>{updating === row.id ? 'Updating…' : <><CheckCircle2 size={16}/> Mark closed</>}</button>}
        </div>
      </article>)}</div>}
  </section>;
}
