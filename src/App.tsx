import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { auth, api, uploadImage, supabase, cartApi } from './lib/supabase';
import Chats from './components/Chats';
import PostShareSheet from './components/PostShareSheet';
import VendorEnquiries from './components/VendorEnquiries';
import NewUserOnboarding from './components/NewUserOnboarding';
import Careers from './components/Careers';
import { useConfirmDialog } from './components/ConfirmDialog';
import TermsOfService from './components/TermsOfService';
import {
  Search,
  Send,
  MapPin,
  Menu,
  Bell,
  MessageCircle,
  Heart,
  Store,
  Users,
  UsersRound,
  ShoppingBag,
  BriefcaseBusiness,
  Utensils,
  Shirt,
  Plus,
  ChevronRight,
  ArrowLeft,
  X,
  LogIn,
  Sparkles,
  ShieldCheck,
  ArrowUpRight,
  ShoppingCart,
  Pin,
  UserRound,
  BadgeCheck,
  Moon,
  Sun,
  Cpu,
  HeartPulse,
  Wrench,
  Eye,
  EyeOff,
  ImagePlus,
  CarFront,
  House,
  PawPrint,
  Share2,
} from 'lucide-react';

type Listing = {
  id: string;
  title: string;
  category: string;
  price: string;
  location: string;
  state?: string;
  area?: string;
  description: string;
  image: string;
  images?: string[];
  vendor: string;
  vendor_avatar_url?: string | null;
  kind: string;
  vendor_owner_id?: string;
  is_verified?: boolean;
  order_count?: number;
  view_count?: number;
  pinned_at?: string | null;
  rating_average?: number;
  rating_count?: number;
  available_until?: string | null;
  availability_note?: string;
  sale_status?: 'available' | 'sold';
};
type Group = {
  id: string;
  name: string;
  category: string;
  description: string;
  members: number;
  avatar_url?: string | null;
  owner_id?: string;
};
type Post = {
  id: string;
  text: string;
  author: string;
  created_at: string;
  category: string;
  image_url?: string | null;
  author_id?: string;
  username?: string;
  is_verified?: boolean;
  avatar_url?: string | null;
  like_count?: number;
  liked_by_me?: boolean;
  share_count?: number;
  view_count?: number;
  pinned_at?: string | null;
  shared_by_me?: boolean;
  comment_count?: number;
  comments_enabled?: boolean;
};
const PLATFORM_ADMIN_USER_ID = '74a792bd-5200-4050-a59b-63469af4b21c';
const NIGERIAN_STATES = ["Abia","Adamawa","Akwa Ibom","Anambra","Bauchi","Bayelsa","Benue","Borno","Cross River","Delta","Ebonyi","Edo","Ekiti","Enugu","FCT","Gombe","Imo","Jigawa","Kaduna","Kano","Katsina","Kebbi","Kogi","Kwara","Lagos","Nasarawa","Niger","Ogun","Ondo","Osun","Oyo","Plateau","Rivers","Sokoto","Taraba","Yobe","Zamfara"] as const;
function inferNigeriaState(value: string) {
  const text = String(value || '').toLowerCase();
  return NIGERIAN_STATES.find(state => text.includes(state.toLowerCase())) || '';
}
function cityFromLocation(value: string) {
  const text = String(value || '').trim();
  return text ? text.split(',')[0].trim() : '';
}
const categories = [
  { name: 'All', icon: ShoppingBag, color: 'sand' },
  { name: 'Food & Restaurants', icon: Utensils, color: 'peach' },
  { name: 'Fashion & Clothing', icon: Shirt, color: 'rose' },
  { name: 'Electronics & Gadgets', icon: Cpu, color: 'blue' },
  { name: 'Beauty & Personal Care', icon: HeartPulse, color: 'rose' },
  { name: 'Repairs & Professional Services', icon: Wrench, color: 'blue' },
];
function money(value: string) {
  return value || 'Ask for price';
}
function shuffleList<T>(items: T[]): T[] {
  const shuffled = [...items];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
}
export default function App() {
  const { confirm: confirmAction, dialog: confirmDialog } = useConfirmDialog();
  const [user, setUser] = useState<any>(null);
  const [showOnboarding, setShowOnboarding] = useState(false);
  const isAdmin = (user?.email || '').toLowerCase() === 'princewillobongha@gmail.com';
  const [, setLoading] = useState(true);
  const [listings, setListings] = useState<Listing[]>([]);
  const [businesses, setBusinesses] = useState<any[]>([]);
  const [groups, setGroups] = useState<Group[]>([]);
  const [posts, setPosts] = useState<Post[]>([]);
  const [directPostLoading, setDirectPostLoading] = useState(false);
  const [viewedPostIds, setViewedPostIds] = useState<Set<string>>(() => new Set());
  const [followedAuthorIds, setFollowedAuthorIds] = useState<Set<string>>(() => new Set());
  const [communityFeedTab, setCommunityFeedTab] = useState<'for-you'|'following'>('for-you');
  const [profileContentTab, setProfileContentTab] = useState<'posts'|'listings'>('posts');
  const [showCommunityPostButton, setShowCommunityPostButton] = useState(true);
  const communityTouchStartX = useRef<number|null>(null);
  const communityLastScrollY = useRef(0);
  const sharedPostHashHandledRef = useRef('');
  const [active, setActive] = useState('Discover');
  const marketplaceReturnActiveRef = useRef('Discover');
  const profileListingReturnRef = useRef<any>(null);
  const [openConversationId, setOpenConversationId] = useState('');
  useEffect(() => {
    const id = user?.userId || user?.id;
    if (!id) { setShowOnboarding(false); return; }
    let live = true;
    void supabase.from('profiles').select('onboarding_required,onboarding_completed_at').eq('id', id).maybeSingle().then(({data,error}) => {
      if (!live || error) return;
      setShowOnboarding(data?.onboarding_required === true && !data?.onboarding_completed_at);
    });
    return () => { live = false; };
  }, [user?.userId, user?.id]);
  useEffect(() => { const closeCareers = () => setActive('Discover'); const closeCareersAdmin = () => setAdminSection('home'); window.addEventListener('ccc-careers-close', closeCareers); window.addEventListener('ccc-careers-admin-back', closeCareersAdmin); return () => { window.removeEventListener('ccc-careers-close', closeCareers); window.removeEventListener('ccc-careers-admin-back', closeCareersAdmin); }; }, []);
  const [darkMode, setDarkMode] = useState(() => { try { return localStorage.getItem('ccc-theme') === 'dark'; } catch { return false; } });
  useEffect(() => { document.documentElement.classList.toggle('dark-mode', darkMode); try { localStorage.setItem('ccc-theme', darkMode ? 'dark' : 'light'); } catch {} }, [darkMode]);
  const [category, setCategory] = useState('All');

  const [marketplaceQuery, setMarketplaceQuery] = useState('');
  const [marketplaceLocationMode, setMarketplaceLocationMode] = useState<'local'|'custom'|'nationwide'>('local');
  const [showMarketplaceLocationEditor, setShowMarketplaceLocationEditor] = useState(false);
  const [marketplaceState, setMarketplaceState] = useState('Cross River');
  const [marketplaceCity, setMarketplaceCity] = useState('Calabar');
  const [marketplacePeople, setMarketplacePeople] = useState<any[]>([]);
  const [adminListingSearch, setAdminListingSearch] = useState('');
  const [usernameStatus, setUsernameStatus] = useState('');
  const [usernameSuggestions, setUsernameSuggestions] = useState<string[]>([]);
  const [menuOpen, setMenuOpen] = useState(false);
  useEffect(() => {
    if (!menuOpen) return;
    const closeMenuOnScroll = () => setMenuOpen(false);
    // The mobile menu is a temporary overlay: dismiss it as soon as the user
    // starts scrolling the page or swiping to scroll, rather than leaving it pinned.
    document.addEventListener('scroll', closeMenuOnScroll, true);
    document.addEventListener('touchmove', closeMenuOnScroll, { capture: true, passive: true });
    document.addEventListener('wheel', closeMenuOnScroll, { capture: true, passive: true });
    return () => {
      document.removeEventListener('scroll', closeMenuOnScroll, true);
      document.removeEventListener('touchmove', closeMenuOnScroll, true);
      document.removeEventListener('wheel', closeMenuOnScroll, true);
    };
  }, [menuOpen]);
  const [showListingForm, setShowListingForm] = useState(false);
  const [showPostForm, setShowPostForm] = useState(false);
  const [showAuth, setShowAuth] = useState(false);
  const [notice, setNotice] = useState('');
  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(''), 2000);
    return () => window.clearTimeout(timer);
  }, [notice]);
  const [selectedListing, setSelectedListing] = useState<Listing | null>(null);
  const [productEnquiry, setProductEnquiry] = useState<Listing | null>(null);
  const [imagePreview, setImagePreview] = useState<{src:string; alt:string} | null>(null);
  const [form, setForm] = useState({
    title: '',
    category: 'Food & Restaurants',
    price: '',
    location: 'Calabar, Cross River',
    city: 'Calabar',
    state: 'Cross River',
    description: '',
    image: '',
    availability_note: '',
  });
  const [postText, setPostText] = useState('');
  const [busy, setBusy] = useState(false);
  const publishPostLock = useRef(false);
  const [memberPanel, setMemberPanel] = useState<'friends' | 'notifications' | null>(null);
  const [memberItems, setMemberItems] = useState<any[]>([]);
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const [unreadChats, setUnreadChats] = useState(0);
  const [verificationSearch, setVerificationSearch] = useState('');
  const [recipientId, setRecipientId] = useState('');
  const [authEmail, setAuthEmail] = useState(() => { try { return localStorage.getItem('ccc-auth-email') || ''; } catch { return ''; } });
  const [authFeedback, setAuthFeedback] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authConfirmPassword, setAuthConfirmPassword] = useState('');
  const [authPasswordVisible, setAuthPasswordVisible] = useState(false);
  const [authConfirmVisible, setAuthConfirmVisible] = useState(false);
  const [confirmationBusy, setConfirmationBusy] = useState(false);
  const [confirmationFeedback, setConfirmationFeedback] = useState('');
  const [authMode, setAuthMode] = useState<'signin'|'signup'>('signin');
  const [signupTermsAccepted, setSignupTermsAccepted] = useState(false);
  const [confirmationEmail, setConfirmationEmail] = useState('');
  const [listingImage, setListingImage] = useState<File[]>([]);
  const [postImage, setPostImage] = useState<File|null>(null);
  const [postImagePreview, setPostImagePreview] = useState('');
  const [showProfile, setShowProfile] = useState(false);
  const [showAbout, setShowAbout] = useState(false);
  const [showTerms, setShowTerms] = useState(false);
  const [profile, setProfile] = useState<any>({username:'',display_name:'',full_name:'',bio:'',avatar_url:'',cover_url:'',city:'Calabar',state:'Cross River'});
  const [showGroupForm, setShowGroupForm] = useState(false);
  const [showCart, setShowCart] = useState(false);
  const [showPeople, setShowPeople] = useState(false);
  const [peopleQuery, setPeopleQuery] = useState('');
  const [people, setPeople] = useState<any[]>([]);
  const [showAdmin, setShowAdmin] = useState(false);
  const [adminSection, setAdminSection] = useState<'home'|'members'|'safety'|'marketplace'|'announcements'|'messages'|'kyc'|'careers'>('home');
  const [adminRestrictionTargetId, setAdminRestrictionTargetId] = useState('');
  const [adminSupportThreads,setAdminSupportThreads]=useState<any[]>([]);
  const [selectedSupportUserId,setSelectedSupportUserId]=useState('');
  const [adminSupportConversationId,setAdminSupportConversationId]=useState('');
  const [adminSelectedRecipients,setAdminSelectedRecipients]=useState<string[]>([]);
  const [adminRecipientSearch,setAdminRecipientSearch]=useState('');
  const [adminSupportComposeOpen,setAdminSupportComposeOpen]=useState(false);
  const [adminSupportBulkDraft,setAdminSupportBulkDraft]=useState('');
  const [adminSupportMessages,setAdminSupportMessages]=useState<any[]>([]);
  const [adminSupportDraft,setAdminSupportDraft]=useState('');
  const [adminSupportBusy,setAdminSupportBusy]=useState(false);
  const [showUserSupportChat,setShowUserSupportChat]=useState(false);
  const [userSupportMessages,setUserSupportMessages]=useState<any[]>([]);
  const [userSupportDraft,setUserSupportDraft]=useState('');
  const [userSupportBusy,setUserSupportBusy]=useState(false);
  const [adminRestrictionItems, setAdminRestrictionItems] = useState<any[]>([]);
  const [adminCommunityPostText, setAdminCommunityPostText] = useState('');
  const [adminCommunityPostImage, setAdminCommunityPostImage] = useState<File|null>(null);
  const [mentionTarget, setMentionTarget] = useState<'community'|'group'|'adminPost'|null>(null);
  const [mentionSuggestions, setMentionSuggestions] = useState<any[]>([]);
  const [mentionRange, setMentionRange] = useState<{start:number;end:number;query:string}|null>(null);
  const [showSubscriptions, setShowSubscriptions] = useState(false);
  const [publicProfile, setPublicProfile] = useState<any>(null);
  const [isFollowingProfile, setIsFollowingProfile] = useState(false);
  const [adminProfiles, setAdminProfiles] = useState<any[]>([]);
  const [adminReports, setAdminReports] = useState<any[]>([]);
  const [selectedAdminReport, setSelectedAdminReport] = useState<any>(null);
  const [adminStats,setAdminStats]=useState<any>({members:0,communityPosts:0,groupPosts:0,listings:0,reports:0});
  const [followList,setFollowList]=useState<any>(null);
  const publicProfileReturnRef=useRef<any>(null);
  const closePublicProfile=()=>{const previous=publicProfileReturnRef.current;publicProfileReturnRef.current=null;setPublicProfile(previous||null);};
  const [announcementTitle,setAnnouncementTitle]=useState('');
  const [announcementMessage,setAnnouncementMessage]=useState('');
  const [announcementBusy,setAnnouncementBusy]=useState(false);
  const [announcementHistory,setAnnouncementHistory]=useState<any[]>([]);
  const [selectedAnnouncement,setSelectedAnnouncement]=useState<any>(null);
  const [reportTarget,setReportTarget]=useState<any>(null);const [reportName,setReportName]=useState('');const [reportReason,setReportReason]=useState('');const [reportText,setReportText]=useState('');const [reportBusy,setReportBusy]=useState(false);const [reportChat,setReportChat]=useState<any>(null);const [reportChatMessages,setReportChatMessages]=useState<any[]>([]);const [reportChatText,setReportChatText]=useState('');const [showMyReports,setShowMyReports]=useState(false);const [myReports,setMyReports]=useState<any[]>([]);
  const [groupName, setGroupName] = useState('');
  const [groupDescription, setGroupDescription] = useState('');
  const [groupImage, setGroupImage] = useState<File|null>(null);
  const [selectedGroup, setSelectedGroup] = useState<any>(null);
  const [groupPostText, setGroupPostText] = useState('');
  const [groupPostImage, setGroupPostImage] = useState<File|null>(null);
  const groupPostLock = useRef(false);
  const [groupSearchQuery, setGroupSearchQuery] = useState('');
  const [showGroupActionMenu, setShowGroupActionMenu] = useState(false);
  const [showGroupComposer, setShowGroupComposer] = useState(false);
  const [showPollForm, setShowPollForm] = useState(false);
  const [pollQuestion, setPollQuestion] = useState('');
  const [pollOptions, setPollOptions] = useState(['','']);
  const [pollBusy, setPollBusy] = useState(false);
  const [kycSubmission, setKycSubmission] = useState<any>(null);
  const [showKycGate, setShowKycGate] = useState(false);
  const [kycGateAction, setKycGateAction] = useState('a marketplace listing');
  const [adminSupportSearch, setAdminSupportSearch] = useState('');
  const [adminKycFilter, setAdminKycFilter] = useState<'pending'|'approved'|'rejected'|'all'>('pending');
  const [kycLoading, setKycLoading] = useState(false);
  const [kycBusy, setKycBusy] = useState(false);
  const [kycForm, setKycForm] = useState({first_name:'',last_name:'',address:'',phone_number:'',date_of_birth:'',business_name:'',nin:'',location:'Calabar, Cross River State'});
  // NIN card image is no longer required; the face photo remains part of identity review.
  const [facePhotoFile, setFacePhotoFile] = useState<File|null>(null);
  const [adminKycItems, setAdminKycItems] = useState<any[]>([]);
  const [selectedAdminKyc, setSelectedAdminKyc] = useState<any>(null);
  const [adminKycImageUrls, setAdminKycImageUrls] = useState<{nin:string;face:string}>({nin:'',face:''});
  const [adminKycNote, setAdminKycNote] = useState('');
  const [adminKycBusy, setAdminKycBusy] = useState(false);
  const [selectedPost, setSelectedPost] = useState<any>(null);
  const [sharingPost, setSharingPost] = useState<Post|null>(null);
  const postReturnActiveRef = useRef(active);
  const [selectedPostComments, setSelectedPostComments] = useState<any[]>([]);
  const [commentDraft, setCommentDraft] = useState('');
  const [commentBusy, setCommentBusy] = useState(false);
  const [myGroupsOpen, setMyGroupsOpen] = useState(false);
  const [cart, setCart] = useState<Listing[]>([]);
  useEffect(() => {
    if (!user) return;
    const savedLocation = String(user.city || user.location || 'Calabar');
    setMarketplaceState(String(user.state || inferNigeriaState(savedLocation) || 'Cross River'));
    setMarketplaceCity(cityFromLocation(savedLocation) || 'Calabar');
  }, [user?.state, user?.city, user?.location]);
  const cartUserId = user?.userId || user?.id;
  useEffect(() => {
    if (!cartUserId) { setCart([]); return; }
    let live = true;
    void cartApi.list().then(items => { if (live) setCart(items as Listing[]); })
      .catch((error:any) => { if (live) { setCart([]); setNotice(error?.message || 'Your saved cart could not be loaded. Please try again.'); } });
    return () => { live = false; };
  }, [cartUserId]);
  useEffect(() => { if ((user?.userId || user?.id) && productEnquiry) { setSelectedListing(null); setShowAuth(false); setActive('Chats'); } }, [user?.userId, user?.id, productEnquiry?.id]);
  useEffect(() => {
    if (!selectedPost?.id || !selectedPost.comments_enabled) { setSelectedPostComments([]); return; }
    let live = true;
    api.get('/api/comments/' + selectedPost.id)
      .then((r:any) => { if(live) setSelectedPostComments(r.data?.items || []); })
      .catch((e:any) => { if(live) setNotice(e?.message || 'Could not load comments.'); });
    return () => { live = false; };
  }, [selectedPost?.id, selectedPost?.comments_enabled]);
  useEffect(() => { try { if (authEmail.trim()) localStorage.setItem('ccc-auth-email', authEmail.trim().toLowerCase()); } catch {} }, [authEmail]);
  useEffect(() => {
    const id=user?.userId||user?.id; if(!id) { setUnreadNotifications(0); return; }
    let live=true;
    const refresh=async()=>{try{const r=await api.get('/api/notifications');const items=r.data?.items||[];if(live){const feedItems=items.filter((n:any)=>n.kind!=='direct_message');setUnreadNotifications(feedItems.filter((n:any)=>!n.read).length);if(memberPanel==='notifications')setMemberItems(feedItems);}}catch{}};
    void refresh();
    const channel=supabase.channel('calabar-notifications-'+id).on('postgres_changes',{event:'INSERT',schema:'public',table:'notifications',filter:'user_id=eq.'+id},()=>{void refresh();}).subscribe();
    return ()=>{live=false;void supabase.removeChannel(channel);};
  },[user?.userId,user?.id,memberPanel]);
  const shareCommunityPost = (post: Post) => {
    if (!user) { setShowAuth(true); return; }
    setSharingPost(post);
  };
  const overlayStates = { showOnboarding, showAuth, showProfile, showAbout, showTerms, showListingForm, showPostForm, showGroupForm, showGroupComposer, showPollForm, showCart, showPeople, showAdmin, showSubscriptions, showUserSupportChat, sharingPost:!!sharingPost, publicProfile:!!publicProfile, selectedListing:!!selectedListing, selectedPost:!!selectedPost, myGroupsOpen };
  const previousOverlayRef = useRef<Record<string, boolean>>({});
  useEffect(() => {
    const previous = previousOverlayRef.current;
    const newlyOpened = Object.keys(overlayStates).find(key => overlayStates[key as keyof typeof overlayStates] && !previous[key]);
    previousOverlayRef.current = overlayStates;
    if (!newlyOpened) return;
    if (newlyOpened !== 'showAuth') setShowAuth(false);
    if (newlyOpened !== 'showProfile' && newlyOpened !== 'publicProfile') setShowProfile(false);
    if (newlyOpened !== 'showAbout') setShowAbout(false);
    if (newlyOpened !== 'showTerms') setShowTerms(false);
    if (newlyOpened !== 'showListingForm') setShowListingForm(false);
    if (newlyOpened !== 'showPostForm') setShowPostForm(false);
    if (newlyOpened !== 'showGroupForm') setShowGroupForm(false);
    if (newlyOpened !== 'showCart') setShowCart(false);
    if (newlyOpened !== 'showPeople') setShowPeople(false);
    if (newlyOpened !== 'showAdmin') setShowAdmin(false);
    if (newlyOpened !== 'showSubscriptions') setShowSubscriptions(false);
    if (newlyOpened !== 'showUserSupportChat') setShowUserSupportChat(false);
    if (newlyOpened !== 'publicProfile' && newlyOpened !== 'showProfile') setPublicProfile(null);
    if (newlyOpened !== 'selectedListing') setSelectedListing(null);
    if (newlyOpened !== 'selectedPost') setSelectedPost(null);
    if (newlyOpened !== 'myGroupsOpen') setMyGroupsOpen(false);
    setMemberPanel(null);
  }, [showOnboarding, showAuth, showProfile, showAbout, showTerms, showListingForm, showPostForm, showGroupForm, showGroupComposer, showPollForm, showCart, showPeople, showAdmin, showSubscriptions, showUserSupportChat, publicProfile, selectedListing, selectedPost, myGroupsOpen]);
  useEffect(()=>{const anyModal=showOnboarding||showAuth||showProfile||showAbout||showTerms||showListingForm||showPostForm||showGroupForm||showGroupComposer||showPollForm||showCart||showPeople||showAdmin||showSubscriptions||showUserSupportChat||showKycGate||!!publicProfile||!!selectedListing||!!selectedPost||!!reportTarget||!!followList||myGroupsOpen;document.body.style.overflow=anyModal?'hidden':'';const onKey=(e:KeyboardEvent)=>{if(e.key==='Escape'){if(followList){setFollowList(null);setPublicProfile(followList.profile||null);return;}setShowAuth(false);setShowProfile(false);setShowAbout(false);setShowTerms(false);setShowListingForm(false);setShowPostForm(false);setShowGroupForm(false);setShowGroupComposer(false);setShowPollForm(false);setShowCart(false);setShowPeople(false);setShowAdmin(false);setShowSubscriptions(false);setShowUserSupportChat(false);setShowKycGate(false);setPublicProfile(null);setSelectedListing(null);setSelectedPost(null);setReportTarget(null);setMyGroupsOpen(false);}};window.addEventListener('keydown',onKey);return()=>{document.body.style.overflow='';window.removeEventListener('keydown',onKey);};},[showOnboarding,showAuth,showProfile,showAbout,showTerms,showListingForm,showPostForm,showGroupForm,showGroupComposer,showPollForm,showCart,showPeople,showAdmin,showSubscriptions,showUserSupportChat,showKycGate,publicProfile,selectedListing,selectedPost,reportTarget,followList,myGroupsOpen]);
  useEffect(()=>{
    setSelectedListing(null);setSelectedPost(null);setPublicProfile(null);setShowAuth(false);setShowProfile(false);setShowAbout(false);setShowTerms(false);setShowListingForm(false);setShowPostForm(false);setShowGroupForm(false);setShowGroupComposer(false);setShowPollForm(false);setShowGroupActionMenu(false);setShowCart(false);setShowPeople(false);setShowAdmin(false);setShowSubscriptions(false);setShowKycGate(false);setMyGroupsOpen(false);setMemberPanel(null);setMenuOpen(false);
    // Start each section at its beginning instead of carrying over the previous section's scroll position.
    window.scrollTo({top:0,left:0,behavior:'auto'});
    document.documentElement.scrollTop=0;
    document.body.scrollTop=0;
    const main=document.querySelector('.main-content') as HTMLElement|null;
    if(main)main.scrollTop=0;
    requestAnimationFrame(()=>{
      window.scrollTo({top:0,left:0,behavior:'auto'});
      if(main)main.scrollTop=0;
    });
  },[active]);
  useEffect(()=>{
    if(!reportTarget)return;
    const backdrop=document.querySelector('.report-compose-backdrop') as HTMLElement|null;
    const viewport=window.visualViewport;
    const sync=()=>{
      const height=viewport?.height||window.innerHeight;
      const offset=viewport?.offsetTop||0;
      backdrop?.style.setProperty('--report-viewport-height',height+'px');
      backdrop?.style.setProperty('--report-viewport-offset',offset+'px');
    };
    sync();
    viewport?.addEventListener('resize',sync);
    viewport?.addEventListener('scroll',sync);
    window.addEventListener('orientationchange',sync);
    return()=>{
      viewport?.removeEventListener('resize',sync);
      viewport?.removeEventListener('scroll',sync);
      window.removeEventListener('orientationchange',sync);
      backdrop?.style.removeProperty('--report-viewport-height');
      backdrop?.style.removeProperty('--report-viewport-offset');
    };
  },[!!reportTarget]);
  useEffect(()=>{if(!reportTarget)return;setReportName(user?.display_name||user?.full_name||profile?.display_name||profile?.full_name||user?.username||'');setReportReason('');setReportText('');},[!!reportTarget]);
  useEffect(()=>{if(active==='Marketplace')setListings(items=>shuffleList(items));},[active]);
  useEffect(()=>{if(user)void loadKycStatus();else setKycSubmission(null);},[user?.userId,user?.id]);
  useEffect(()=>{if(active!=='Businesses')return;let live=true;api.get('/api/discover/businesses').then(r=>{if(live)setBusinesses(r.data?.items||[]);}).catch((e:any)=>{if(live)setNotice(e?.message||'Could not load local businesses.');});return()=>{live=false;};},[active]);
  useEffect(() => {
    let live = true;
    const { data: authListener } = supabase.auth.onAuthStateChange((event, session) => {
      if (session?.user) {
        const u:any = session.user;
        setUser((previous:any) => ({...u, userId:u.id, email:u.email, name:u.user_metadata?.display_name || u.user_metadata?.full_name || previous?.name || u.email?.split('@')[0] || 'FAPRESKI member', avatar_url:previous?.id===u.id ? (previous?.avatar_url||u.user_metadata?.avatar_url||'') : (u.user_metadata?.avatar_url||'')}));
        // Auth events provide session metadata, not the public profile row. Refresh the
        // profile asynchronously so the header always receives the saved avatar_url.
        window.setTimeout(() => {
          void auth.getUser().then((profileUser:any) => {
            if (live && profileUser?.userId===u.id) setUser(profileUser);
          }).catch(() => {});
        }, 0);
      } else if (event === 'SIGNED_OUT') setUser(null);
    });
    const initialTasks = [
      auth.getUser().then(u => { if (live && u) setUser(u); }).catch(() => {}),
      api.get('/api/listings').then(l => { if (live) setListings(l.data?.items || []); }).catch(() => { if (live) setListings([]); }),
      api.get('/api/groups').then(g => { if (live) setGroups(shuffleList(g.data?.items || [])); }).catch(() => {}),
      api.get('/api/posts').then(p => { if (live) setPosts(Array.from(new Map((p.data?.items || []).map((item:any)=>[item.id,item])).values()) as Post[]); }).catch(() => {}),
    ];
    void Promise.allSettled(initialTasks).then(() => { if (live) setLoading(false); });
    return () => {
      live = false;
      authListener.subscription.unsubscribe();
    };
  }, []);
  useEffect(() => {
    const viewerId = user?.userId || user?.id;
    if (!viewerId) { setViewedPostIds(new Set()); setFollowedAuthorIds(new Set()); return; }
    let live = true;
    void Promise.all([
      supabase.from('community_post_views').select('post_id').eq('viewer_id', viewerId),
      supabase.from('community_follows').select('followed_id').eq('follower_id', viewerId),
    ]).then(([views, follows]) => {
      if (!live) return;
      if (!views.error) setViewedPostIds(new Set((views.data || []).map((row:any) => row.post_id)));
      if (!follows.error) setFollowedAuthorIds(new Set((follows.data || []).map((row:any) => row.followed_id)));
    });
    return () => { live = false; };
  }, [user?.userId, user?.id]);
  useEffect(() => {
    if (active !== 'Community') return;
    let live = true;
    void api.get('/api/posts').then(result => {
      if (live) setPosts(Array.from(new Map((result.data?.items || []).map((item:any) => [item.id, item])).values()) as Post[]);
    }).catch(() => {});
    return () => { live = false; };
  }, [active]);
  const rankedCommunityPosts = useMemo(() => {
    const now = Date.now();
    return [...posts].sort((left:any, right:any) => {
      const score = (post:any) => {
        const ageHours = Math.max(0, (now - new Date(post.created_at || now).getTime()) / 3600000);
        return (post.pinned_at ? 100000 : 0)
          + (viewedPostIds.has(post.id) ? 0 : 1000)
          + (followedAuthorIds.has(post.author_id) ? 250 : 0)
          + 100 / (1 + ageHours / 8);
      };
      return score(right) - score(left);
    });
  }, [posts, viewedPostIds, followedAuthorIds]);
  const followingCommunityPosts = useMemo(() => rankedCommunityPosts.filter((post:any) => followedAuthorIds.has(post.author_id)), [rankedCommunityPosts, followedAuthorIds]);
  useEffect(() => {
    if (active !== 'Community') { setShowCommunityPostButton(true); return; }
    communityLastScrollY.current = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY, delta = y - communityLastScrollY.current;
      if (y < 48 || delta < -5) setShowCommunityPostButton(true);
      else if (delta > 5) setShowCommunityPostButton(false);
      communityLastScrollY.current = y;
    };
    window.addEventListener('scroll', onScroll, {passive:true});
    return () => window.removeEventListener('scroll', onScroll);
  }, [active]);
  const matchingMarketplace = useMemo(() => {
    const term = marketplaceQuery.trim().toLowerCase();
    const categoryNeedle = ({'Food & Restaurants':'food','Fashion & Clothing':'fashion','Electronics & Gadgets':'gadget','Beauty & Personal Care':'beauty','Repairs & Professional Services':'service'} as Record<string,string>)[category] || category.toLowerCase();
    return listings.filter(item => {
      const categoryText = (String(item.category||'')+' '+String(item.kind||'')).toLowerCase();
      const combined = categoryText+' '+String(item.title||'').toLowerCase()+' '+String(item.description||'').toLowerCase();
      const matchesCategory = category === 'All' || categoryText.includes(categoryNeedle) ||
        (category === 'Electronics & Gadgets' && /electronics|electronic|gadget|phone|computer|laptop/.test(combined)) ||
        (category === 'Beauty & Personal Care' && /beauty|personal care|cosmetic|skincare|hair/.test(combined)) ||
        (category === 'Repairs & Professional Services' && /repair|service|professional/.test(combined));
      const searchable = [item.title,item.description,item.vendor,item.category,item.kind,item.location].join(' ').toLowerCase();
      const categorySearch = /^(clothe|clothes|clothing|fashion)$/.test(term) ? 'fashion' : /^(beauty|care|personal care|skincare)$/.test(term) ? 'beauty' : '';
      const termMatches = !term || (categorySearch
        ? (categorySearch === 'fashion'
            ? /fashion|clothing|clothes|apparel/.test(categoryText)
            : /beauty|personal care|cosmetic|skincare|hair/.test(categoryText))
        : term.split(/\s+/).filter(Boolean).every(token => searchable.includes(token)));
      const retiredCategory = /pets?\s*&\s*livestock|vehicles?\s*&\s*automotive|real estate\s*&\s*housing|housing\s*&\s*estate/i.test(categoryText);
      return !retiredCategory && matchesCategory && termMatches;
    });
  }, [listings, category, marketplaceQuery]);
  const filteredMarketplace = useMemo(() => {
    if (marketplaceLocationMode === 'nationwide') return matchingMarketplace;
    const targetState = marketplaceLocationMode === 'custom' ? marketplaceState : String(user?.state || inferNigeriaState(user?.location || user?.city || '') || 'Cross River');
    const targetCity = marketplaceLocationMode === 'custom' ? marketplaceCity : cityFromLocation(String(user?.city || user?.location || 'Calabar'));
    return matchingMarketplace.filter(item => {
      const itemLocation = String(item.location || item.area || '').toLowerCase();
      const itemState = String(item.state || inferNigeriaState(itemLocation) || '').toLowerCase();
      const wantedState = String(targetState || '').toLowerCase();
      const wantedCity = String(targetCity || '').trim().toLowerCase();
      const stateMatches = !wantedState || itemState === wantedState || itemLocation.includes(wantedState);
      const cityMatches = !wantedCity || itemLocation.includes(wantedCity) || String(item.area||'').toLowerCase().includes(wantedCity);
      return stateMatches && cityMatches;
    });
  }, [matchingMarketplace, marketplaceLocationMode, marketplaceState, marketplaceCity, user?.state, user?.city, user?.location]);
  const searchMarketplace = async () => {
    const term = marketplaceQuery.trim();
    if (!term) { setMarketplacePeople([]); return; }
    // Listing search is local and immediate; profile search is an additional result set.
    try {
      const result = await api.get('/api/people?q='+encodeURIComponent(term));
      const selfId = user?.userId || user?.id;
      setMarketplacePeople((result.data?.items||[]).filter((person:any)=>person.id!==selfId));
    } catch {
      setMarketplacePeople([]);
      setNotice('Marketplace listings are still searchable; matching seller profiles could not be loaded.');
    }
  };
  const signIn = async () => {
    if (busy) return;
    if (!authEmail.trim()) { setNotice('Enter your email address first.'); return; }
    if (authPassword.length < 6) { setNotice('Your password must contain at least 6 characters.'); return; }
    if (authMode === 'signup' && authPassword !== authConfirmPassword) { setNotice('Your passwords do not match. Please check both password fields.'); return; }
    if (authMode === 'signup' && !signupTermsAccepted) { setAuthFeedback('Please accept the Terms of Service before creating your account.'); return; }
    setAuthFeedback('');
    setNotice('');
    setBusy(true);
    try {
      const result = await auth.signIn(authEmail.trim(), authPassword, authMode);
      if (!(result as any).confirmationRequired) setUser(result.user);
      setShowAuth(false);
      setAuthPassword('');
      setAuthConfirmPassword('');
      setAuthPasswordVisible(false);
      setAuthConfirmVisible(false);
      if((result as any).confirmationRequired) {
        setAuthMode('signin');
        setConfirmationEmail(authEmail.trim());
        setConfirmationFeedback('');
        setNotice('A confirmation link was sent to '+authEmail.trim()+'. Confirm your email before signing in.');
      } else {
        setConfirmationEmail('');
        setNotice((result as any).existingAccountSignedIn ? 'You are signed in. Welcome back!' : authMode === 'signup' ? 'Account created successfully. You are signed in now.' : 'You are signed in. Welcome to the community!');
      }
    } catch (e: any) {
      const message = typeof e?.message === 'string' ? e.message : '';
      const signupTimedOut = authMode === 'signup' && /taking longer than expected|timeout|timed out/i.test(message);
      const needsConfirmation = e?.code === 'email_not_confirmed' || (authMode === 'signup' && /already registered|already been registered|user already exists/i.test(message));
      if (needsConfirmation || signupTimedOut) {
        setAuthMode('signin');
        setConfirmationEmail(authEmail.trim());
        setConfirmationFeedback(signupTimedOut ? 'The request took longer than expected. Check your inbox before requesting another link.' : 'If the email is already confirmed, sign in instead.');
        setShowAuth(false);
        setAuthPassword('');
        setAuthConfirmPassword('');
        setNotice(signupTimedOut
          ? 'We could not confirm whether the email was sent to '+authEmail.trim()+'. Check your inbox before requesting another link.'
          : 'This email may already have an account. Confirm it if needed, then sign in.');
      }
      if (!needsConfirmation) {
        const rateLimited = /rate limit|too many requests|email rate/i.test(message);
        setAuthFeedback(
          rateLimited
            ? 'Email sending is temporarily rate-limited by the authentication service. We tried signing in in case this account is already active. If it is not, wait before requesting another confirmation email; do not keep tapping Create account.'
            : e?.code === 'invalid_credentials'
              ? 'Email or password is incorrect. If you are new, choose Create an account first.'
              : e?.code === 'email_not_confirmed'
                ? 'Your email is not confirmed yet. Open the latest confirmation email and tap its confirmation button.'
                : /already registered|already been registered|user already exists/i.test(message)
                  ? 'An account already exists with this email. Sign in instead, or request a fresh confirmation email if you have not confirmed it yet.'
                  : message || 'We could not complete authentication. Please check your connection and try again.'
        );
      }
    } finally {
      setBusy(false);
    }
  };
  const resendSignupConfirmation = async () => {
    if (!confirmationEmail || confirmationBusy) return;
    setConfirmationBusy(true);
    try {
      await auth.resendConfirmation(confirmationEmail);
      setConfirmationFeedback('A fresh confirmation link has been sent to '+confirmationEmail+'. Check your inbox and spam folder.');
    } catch (e:any) {
      setConfirmationFeedback(e?.message||'We could not resend the confirmation email. Wait a moment and try again.');
    } finally { setConfirmationBusy(false); }
  };
  const requireMember = (message: string) => {
    if (!user) {
      setNotice(message);
      setShowAuth(true);
      return false;
    }
    return true;
  };
  const addToCart = async (item:Listing) => {
    if (!requireMember('add items to your cart')) return;
    if (cart.some(existing => existing.id === item.id)) { setNotice('This product is already in your cart.'); return; }
    try {
      await cartApi.add(item);
      setCart(current => current.some(existing => existing.id === item.id) ? current : [...current,item]);
      setNotice('Added to cart.');
    } catch (error:any) {
      setNotice(error?.message || 'Could not save this item to your cart. Please try again.');
    }
  };
  const removeFromCart = async (listingId:string) => {
    try {
      await cartApi.remove(listingId);
      setCart(current => current.filter(item => item.id !== listingId));
      setNotice('Item removed from your cart.');
    } catch (error:any) {
      setNotice(error?.message || 'Could not remove this item. Please try again.');
    }
  };
  const searchPeople = async () => { try { const r=await api.get('/api/people?q='+encodeURIComponent(peopleQuery)); setPeople(shuffleList(r.data?.items||[])); } catch { setNotice('Could not search members.'); } };
  const togglePersonFollow = async (person:any) => { if(!requireMember('follow members'))return; try { const r=await api.post('/api/follows/toggle',{followed_id:person.id}); const following=!!r.data?.following; setPeople(prev=>prev.map(p=>p.id===person.id?({...p,is_following:following}):p)); setNotice(following?'You are now following '+(person.display_name||person.username||'this member')+'.':'You unfollowed this member.'); } catch(e:any) { setNotice(e?.message||'Could not update follow status.'); } };

  const sendReport = async () => {if(!reportTarget||!requireMember('send a report'))return;const name=reportName.trim();const reason=reportReason.trim();const details=reportText.trim();if(!name){setNotice('Enter your name to continue.');return;}if(!reason){setNotice('Choose a reason for your report.');return;}const reportDetails=['Reporter name: '+name,details?'Additional details: '+details:''].filter(Boolean).join('\n\n');setReportBusy(true);try{await api.post('/api/reports',{target_type:reportTarget.type,target_id:reportTarget.id,reason,details:reportDetails});setReportTarget(null);setReportName('');setReportReason('');setReportText('');setNotice('Your report is under review. We’ll notify you when there’s an update.');}catch(e:any){setNotice(e?.message||'Could not send your report.');}finally{setReportBusy(false);}};
  const openReportChat = async (report:any) => {setReportChat(report);setReportChatMessages([]);setReportChatText('');try{const res=await api.get('/api/reports/'+report.id+'/messages');setReportChatMessages(res.data?.items||[]);}catch(e:any){setNotice(e?.message||'Could not load report conversation.');}};
  const sendReportReply = async () => {if(!reportChat||!reportChatText.trim())return;try{const res=await api.post('/api/reports/'+reportChat.id+'/messages',{message:reportChatText.trim()});setReportChatMessages(v=>[...v,res.data.item]);setReportChatText('');}catch(e:any){setNotice(e?.message||'Could not send reply.');}};
  useEffect(()=>{if(!reportChat?.id)return;let live=true;const channel=supabase.channel('report-chat-'+reportChat.id).on('postgres_changes',{event:'INSERT',schema:'public',table:'report_messages',filter:'report_id=eq.'+reportChat.id},()=>{if(live)void api.get('/api/reports/'+reportChat.id+'/messages').then((res:any)=>{if(live)setReportChatMessages(res.data?.items||[]);}).catch(()=>{});}).subscribe();return()=>{live=false;void supabase.removeChannel(channel);};},[reportChat?.id]);
  const openMyReports = async () => {if(!requireMember('view your reports'))return;try{const res=await api.get('/api/reports/mine');setMyReports(res.data?.items||[]);setShowMyReports(true);}catch(e:any){setNotice(e?.message||'Could not load your reports.');}};
  const signOut = async () => {try{await auth.signOut();setUser(null);setMemberPanel(null);setMemberItems([]);setShowAuth(false);setShowProfile(false);setShowListingForm(false);setShowPostForm(false);setShowGroupForm(false);setShowCart(false);setShowPeople(false);setShowAdmin(false);setShowSubscriptions(false);setPublicProfile(null);setSelectedListing(null);setSelectedPost(null);setMyGroupsOpen(false);setMenuOpen(false);setNotice('You have signed out.');}catch(e:any){setNotice(e?.message||'Could not sign out.');}};
  const loadAdminSupportThreads = async () => {
    const adminId=user?.userId||user?.id;
    if(!adminId) return;
    const {data:rows,error}=await supabase.from('admin_support_conversations').select('conversation_id,member_id,admin_id,created_at').eq('admin_id',adminId).order('created_at',{ascending:false});
    if(error) throw error;
    const threads=rows||[];
    if(!threads.length){setAdminSupportThreads([]);return;}
    const memberIds=[...new Set(threads.map((row:any)=>row.member_id))];
    const conversationIds=threads.map((row:any)=>row.conversation_id);
    const [{data:profiles,error:profileError},{data:messages,error:messageError}]=await Promise.all([
      supabase.from('profiles').select('id,username,display_name,avatar_url').in('id',memberIds),
      supabase.from('messages').select('id,conversation_id,sender_id,body,created_at').in('conversation_id',conversationIds).order('created_at',{ascending:false}).limit(1000)
    ]);
    if(profileError)throw profileError;
    if(messageError)throw messageError;
    const profileMap=new Map((profiles||[]).map((profile:any)=>[profile.id,profile]));
    const latestMap=new Map<string,any>();
    for(const message of (messages||[])){if(!latestMap.has(message.conversation_id))latestMap.set(message.conversation_id,message);}
    setAdminSupportThreads(threads.map((row:any)=>({user_id:row.member_id,conversation_id:row.conversation_id,profile:profileMap.get(row.member_id)||{},last_message:latestMap.get(row.conversation_id)||null,waiting_for_admin:latestMap.get(row.conversation_id)?.sender_id!==adminId})).sort((a:any,b:any)=>Date.parse(b.last_message?.created_at||'')-Date.parse(a.last_message?.created_at||'')));
  };
  const openAdminSupportThread = async (thread:any) => {
    const targetId=String(thread?.user_id||thread?.member_id||'');
    const conversationId=String(thread?.conversation_id||'');
    if(!targetId||!conversationId)return;
    setSelectedSupportUserId(targetId);
    setAdminSupportConversationId(conversationId);
    setAdminSupportComposeOpen(false);
    setAdminSupportDraft('');
    try {
      const {data,error}=await supabase.from('messages').select('id,conversation_id,sender_id,body,created_at').eq('conversation_id',conversationId).order('created_at',{ascending:true}).limit(300);
      if(error)throw error;
      const adminId=user?.userId||user?.id;
      setAdminSupportMessages((data||[]).map((message:any)=>({...message,message:message.body||'',sender_role:message.sender_id===adminId?'admin':'member'})));
    } catch(e:any) {setNotice(e?.message||'Could not open this support conversation.');}
  };
  const sendAdminSupportReply = async () => {
    const message=adminSupportDraft.trim();
    const adminId=user?.userId||user?.id;
    if(!adminId||!adminSupportConversationId||!message||adminSupportBusy)return;
    setAdminSupportBusy(true);
    try {
      const {data,error}=await supabase.from('messages').insert({conversation_id:adminSupportConversationId,sender_id:adminId,body:message}).select('id,conversation_id,sender_id,body,created_at').single();
      if(error)throw error;
      setAdminSupportMessages(items=>[...items,{...data,message:data.body||'',sender_role:'admin'}]);
      setAdminSupportDraft('');
      setNotice('Support message sent.');
      await loadAdminSupportThreads();
    } catch(e:any) {setNotice(e?.message||'Could not send the support message.');}
    finally {setAdminSupportBusy(false);}
  };
  const sendAdminSupportBulk = async () => {
    const message=adminSupportBulkDraft.trim();
    const adminId=user?.userId||user?.id;
    const recipients=[...adminSelectedRecipients];
    if(!adminId||!recipients.length||!message||adminSupportBusy)return;
    setAdminSupportBusy(true);
    try {
      const opened=await Promise.all(recipients.map(async memberId=>{
        const result=await supabase.rpc('admin_open_support_conversation',{p_member_id:memberId});
        return result.error?{memberId,error:result.error.message}:{memberId,conversationId:result.data};
      }));
      const valid=opened.filter((item:any)=>item.conversationId);
      if(!valid.length)throw new Error(opened.map((item:any)=>item.error).filter(Boolean).join(' ')||'Could not open a support conversation.');
      const {error}=await supabase.from('messages').insert(valid.map((item:any)=>({conversation_id:item.conversationId,sender_id:adminId,body:message})));
      if(error)throw error;
      await loadAdminSupportThreads();
      setAdminSelectedRecipients([]);
      setAdminSupportBulkDraft('');
      setAdminRecipientSearch('');
      setAdminSupportComposeOpen(false);
      const first=valid[0];
      const thread=(adminSupportThreads||[]).find((item:any)=>item.user_id===first.memberId)||{user_id:first.memberId,conversation_id:first.conversationId,profile:adminProfiles.find((p:any)=>p.id===first.memberId)||{}};
      await openAdminSupportThread(thread);
      setNotice('Message sent to '+valid.length+' member'+(valid.length===1?'':'s')+(valid.length<recipients.length?'. '+(recipients.length-valid.length)+' could not be reached.':'.'));
    } catch(e:any) {setNotice(e?.message||'Could not send the support message.');}
    finally {setAdminSupportBusy(false);}
  };
  const openUserSupportChat = async () => {
    setShowUserSupportChat(true);
    setUserSupportDraft('');
    try {
      const result=await api.get('/api/support/messages');
      setUserSupportMessages(result.data?.items||[]);
    } catch(e:any) {
      setShowUserSupportChat(false);
      setNotice(e?.message||'Could not open the admin message.');
    }
  };
  const sendUserSupportReply = async () => {
    const message=userSupportDraft.trim();
    const last=userSupportMessages[userSupportMessages.length-1];
    if(!message||userSupportBusy)return;
    if(!last||last.sender_role!=='admin'){setNotice('Please wait for the admin to reply before sending another message.');return;}
    setUserSupportBusy(true);
    try {
      const result=await api.post('/api/support/messages',{message});
      setUserSupportMessages(items=>[...items,result.data.item]);
      setUserSupportDraft('');
      setNotice(result.data?.confirmation||'Your message has been sent. A Fapreski admin will be with you shortly.');
    } catch(e:any) {setNotice(e?.message||'Could not send your reply.');}
    finally {setUserSupportBusy(false);}
  };
  useEffect(()=>{
    const id=user?.userId||user?.id;
    if(!id||!showUserSupportChat||isAdmin)return;
    let live=true;
    const refresh=async()=>{try{const result=await api.get('/api/support/messages');if(live)setUserSupportMessages(result.data?.items||[]);}catch{}};
    const channel=supabase.channel('admin-support-member-'+id)
      .on('postgres_changes',{event:'INSERT',schema:'public',table:'admin_support_messages',filter:'user_id=eq.'+id},()=>{void refresh();})
      .subscribe();
    return()=>{live=false;void supabase.removeChannel(channel);};
  },[user?.userId,user?.id,showUserSupportChat,isAdmin]);
  useEffect(()=>{
    if(!isAdmin||!showAdmin||adminSection!=='messages')return;
    let live=true;
    const refresh=async()=>{
      try{await loadAdminSupportThreads();}catch{}
      if(adminSupportConversationId){
        try{
          const {data,error}=await supabase.from('messages').select('id,conversation_id,sender_id,body,created_at').eq('conversation_id',adminSupportConversationId).order('created_at',{ascending:true}).limit(300);
          if(error)throw error;
          const adminId=user?.userId||user?.id;
          if(live)setAdminSupportMessages((data||[]).map((message:any)=>({...message,message:message.body||'',sender_role:message.sender_id===adminId?'admin':'member'})));
        }catch{}
      }
    };
    const channel=supabase.channel('admin-support-dashboard')
      .on('postgres_changes',{event:'INSERT',schema:'public',table:'messages'},()=>{if(live)void refresh();})
      .subscribe();
    return()=>{live=false;void supabase.removeChannel(channel);};
  },[isAdmin,showAdmin,adminSection,selectedSupportUserId,adminSupportConversationId,user?.userId,user?.id]);
  const openAdmin = async () => {
    if((user?.email||'').toLowerCase()!=='princewillobongha@gmail.com'){setNotice('Admin access required.');return;}
    try {
      const [profilesResult,reportsResult,announcementsResult,restrictionsResult]=await Promise.all([
        api.get('/api/admin/profiles'),api.get('/api/admin/reports'),
        supabase.from('announcements').select('*').order('created_at',{ascending:false}).limit(20),
        api.get('/api/admin/restrictions')
      ]);
      if(announcementsResult.error)throw announcementsResult.error;
      setAnnouncementHistory(announcementsResult.data||[]);
      setAdminProfiles(profilesResult.data?.items||[]);
      setAdminReports(reportsResult.data?.items||[]);
      setAdminRestrictionItems(restrictionsResult.data?.items||[]);
      setAdminSection('home');
      try {
        const counts=await Promise.all([
          supabase.from('profiles').select('*',{count:'exact',head:true}),
          supabase.from('community_posts').select('*',{count:'exact',head:true}),
          supabase.from('community_group_posts').select('*',{count:'exact',head:true}),
          supabase.from('listings').select('*',{count:'exact',head:true}),
          supabase.from('moderation_reports').select('*',{count:'exact',head:true})
        ]);
        setAdminStats({members:counts[0].count||0,communityPosts:counts[1].count||0,groupPosts:counts[2].count||0,listings:counts[3].count||0,reports:reportsResult.data?.items?.length||0});
      } catch {setAdminStats({members:profilesResult.data?.items?.length||0,reports:reportsResult.data?.items?.length||0});}
      setShowAdmin(true);
      try { await loadAdminSupportThreads(); } catch { setAdminSupportThreads([]); }
    } catch(e:any){setNotice(e?.message||'Could not load admin tools.');}
  };
  const publishAnnouncement = async () => { if((user?.email||'').toLowerCase()!=='princewillobongha@gmail.com'){setNotice('Admin access required.');return;} const title=announcementTitle.trim(),message=announcementMessage.trim();if(!title||!message){setNotice('Add an announcement title and message first.');return;}if(!(await confirmAction({title:'Send announcement?',message:'This update will be sent to every registered member.',confirmLabel:'Send',destructive:false})))return;setAnnouncementBusy(true);try{const {data,error}=await supabase.from('announcements').insert({created_by:user?.userId||user?.id,title,message}).select('*').single();if(error)throw error;setAnnouncementHistory(items=>[data,...items].slice(0,20));setAnnouncementTitle('');setAnnouncementMessage('');setNotice('Announcement sent to all registered members.');}catch(e:any){setNotice(e?.message||'Could not send announcement.');}finally{setAnnouncementBusy(false);}};
  const publishAdminCommunityPost = async () => {
    if(!isAdmin){setNotice('Admin access required.');return;}
    const textValue=adminCommunityPostText.trim();
    if(!textValue){setNotice('Write a community post first.');return;}
    setAnnouncementBusy(true);
    try{
      const image_url=adminCommunityPostImage?await uploadImage(adminCommunityPostImage):null;
      const r=await api.post('/api/posts',{text:textValue,image_url,category:'Community'});
      setPosts(items=>Array.from(new Map([r.data.item,...items].filter((p:any)=>p?.id).map((p:any)=>[p.id,p])).values()) as Post[]);
      setAdminCommunityPostText('');setAdminCommunityPostImage(null);
      setNotice('Your community post has been published.');
    }catch(e:any){setNotice(e?.message||'Could not publish the community post.');}
    finally{setAnnouncementBusy(false);}
  };
  const updateMentionSuggestions = async (value:string, caret:number, target:'community'|'group'|'adminPost') => {
    const before=value.slice(0,caret);
    const match=before.match(/(^|\s)@([a-zA-Z0-9_]{0,20})$/);
    if(!match){if(mentionTarget===target){setMentionTarget(null);setMentionSuggestions([]);setMentionRange(null);}return;}
    const start=caret-match[0].length+match[1].length;
    const query=match[2]||'';
    setMentionTarget(target);setMentionRange({start,end:caret,query});
    try{
      const r=await api.get('/api/people?q='+encodeURIComponent(query));
      const selfId=user?.userId||user?.id;
      setMentionSuggestions((r.data?.items||[]).filter((p:any)=>p.id!==selfId&&(!query||[p.username,p.display_name,p.full_name].some((value:any)=>String(value||'').toLowerCase().startsWith(query.toLowerCase())))).slice(0,7));
    }catch{setMentionSuggestions([]);}
  };
  const chooseMention = (person:any) => {
    if(!mentionTarget||!mentionRange)return;
    const value=mentionTarget==='community'?postText:mentionTarget==='group'?groupPostText:adminCommunityPostText;
    const next=value.slice(0,mentionRange.start)+'@'+(person.username||'member')+' '+value.slice(mentionRange.end);
    if(mentionTarget==='community')setPostText(next);
    else if(mentionTarget==='group')setGroupPostText(next);
    else setAdminCommunityPostText(next);
    const target=mentionTarget;
    setMentionTarget(null);setMentionSuggestions([]);setMentionRange(null);
    window.setTimeout(()=>{const el=document.querySelector('textarea[data-mention-target="'+target+'"]') as HTMLTextAreaElement|null;if(el){el.focus();const pos=mentionRange.start+String('@'+(person.username||'member')+' ').length;el.setSelectionRange(pos,pos);}},0);
  };
  const checkUsernameAvailability = async () => {
    const username=String(profile.username||'').trim().toLowerCase();
    const valid=/^[a-z0-9][a-z0-9_]{1,18}[a-z0-9]$/.test(username);
    if(!valid){setUsernameStatus('Use 3–20 characters: lowercase letters, numbers, and underscores. Start and end with a letter or number.');const base=username.replace(/[^a-z0-9_]/g,'').replace(/^_+|_+$/g,'').slice(0,15)||'member';setUsernameSuggestions([base+'_ng',base+'_01',base+'2026'].filter(x=>x.length>=3&&x.length<=20));return;}
    setUsernameStatus('Checking username availability…');setUsernameSuggestions([]);
    try{const {data,error}=await supabase.from('profiles').select('id').eq('username',username).maybeSingle();if(error){setUsernameStatus('Username format looks good. Availability will be confirmed when you save.');return;}const selfId=user?.userId||user?.id;if(data&&data.id!==selfId){setUsernameStatus('That username is already taken. Choose one of these suggestions or try another.');setUsernameSuggestions([username+'_ng',username+'_01',username.slice(0,16)+'_x'].filter(x=>x.length>=3&&x.length<=20));}else{setUsernameStatus('Username looks available.');}}catch{setUsernameStatus('Username format looks good. Availability will be confirmed when you save.');}
  };
  const saveProfile = async () => {
    const username=String(profile.username||'').trim().toLowerCase();
    if(!/^[a-z0-9][a-z0-9_]{1,18}[a-z0-9]$/.test(username)){setUsernameStatus('Please correct your username before saving.');setNotice('Username must be 3–20 characters using lowercase letters, numbers, and underscores, and cannot start or end with an underscore.');return;}
    try{const {data:existing,error:checkError}=await supabase.from('profiles').select('id').eq('username',username).maybeSingle();const selfId=user?.userId||user?.id;if(!checkError&&existing&&existing.id!==selfId){setUsernameStatus('That username is already taken.');setNotice('That username is already taken. Choose a suggested username or try another.');return;}const {cover_url,...profileFields}=profile;const r=await api.post('/api/profile',{...profileFields,location:[profile.city,profile.state].filter(Boolean).join(', '),username});const {error:coverError}=await supabase.from('profiles').update({cover_url:cover_url||null}).eq('id',user?.userId||user?.id);if(coverError)throw coverError;setProfile({...r.data.item,cover_url:cover_url||null});setUser((u:any)=>({...u,name:r.data.item.display_name,username:r.data.item.username,avatar_url:r.data.item.avatar_url,cover_url:profile.cover_url||null,city:r.data.item.city,state:r.data.item.state,location:r.data.item.location}));setUsernameStatus('');setUsernameSuggestions([]);setShowProfile(false);setNotice('Profile saved.');}catch(e:any){const message=e?.message||'Could not save profile.';if(/username|unique|duplicate|already exists/i.test(message)){setUsernameStatus('That username may already be taken. Try a suggested alternative.');const base=username.slice(0,15);setUsernameSuggestions([base+'_ng',base+'_01',base+'2026'].filter(x=>x.length<=20));setNotice('That username may already be in use. Choose another one.');}else setNotice(message);}
  };
  const finishOnboarding = async (path:'explore'|'seller', goToKyc:boolean) => {
    const id = user?.userId || user?.id;
    if (!id) throw new Error('Please sign in again to finish setup.');
    const { error } = await supabase.from('profiles').update({ onboarding_required:false, onboarding_completed_at:new Date().toISOString(), onboarding_path:path, updated_at:new Date().toISOString() }).eq('id', id);
    if (error) throw error;
    setShowOnboarding(false);
    // No post-welcome toast: profile-editing guidance remains on the welcome screen.
    if (goToKyc) setActive('KYC');
  };
  const refreshMemberRestrictions = async (id:string) => {
    const r=await api.get('/api/admin/restrictions?user_id='+encodeURIComponent(id));
    return r.data?.items||[];
  };
  const applyMemberRestriction = async (targetId:string, restrictionType:'community'|'groups'|'marketplace'|'all') => {
    if(!isAdmin||!targetId)return;
    const labels:Record<string,string>={community:'community posting',groups:'group posting',marketplace:'marketplace listings',all:'all posting'};
    const reason=window.prompt('Reason for restricting '+labels[restrictionType]+':','Repeated spam or rule violation');
    if(reason===null)return;
    if(!reason.trim()){setNotice('Add a reason for this restriction.');return;}
    const duration=window.prompt('Duration in days (1–3650), or type permanent.','7');
    if(duration===null)return;
    const permanent=duration.trim().toLowerCase()==='permanent';
    const days=permanent?null:Number(duration);
    if(!permanent&&(!Number.isInteger(days)||Number(days)<1||Number(days)>3650)){setNotice('Enter a whole number from 1 to 3650, or type permanent.');return;}
    try{
      await api.post('/api/admin/restrictions',{user_id:targetId,restriction_type:restrictionType,reason:reason.trim(),days,permanent});
      const restrictions=await refreshMemberRestrictions(targetId);
      setPublicProfile((p:any)=>p?.id===targetId?({...p,restrictions}):p);
      if(adminRestrictionTargetId===targetId)setAdminRestrictionItems(restrictions);
      setNotice('Restriction applied. The member has been notified.');
    }catch(e:any){setNotice(e?.message||'Could not apply this restriction.');}
  };
  const removeMemberRestriction = async (targetId:string, restriction:any) => {
    if(!isAdmin||!restriction?.id)return;
    if(!(await confirmAction({title:'Remove restriction?',message:'This member will be able to post in that area again unless another restriction applies.',confirmLabel:'Remove',destructive:false})))return;
    try{
      await api.post('/api/admin/restrictions/'+restriction.id+'/remove',{});
      const restrictions=await refreshMemberRestrictions(targetId);
      setPublicProfile((p:any)=>p?.id===targetId?({...p,restrictions}):p);
      if(adminRestrictionTargetId===targetId)setAdminRestrictionItems(restrictions);
      setNotice('Restriction removed.');
    }catch(e:any){setNotice(e?.message||'Could not remove this restriction.');}
  };
  const openFollowList = async (tab:'following'|'followers', profileData:any) => {
    const profileId=profileData?.id;
    if(!profileId)return;
    setPublicProfile(null);
    setFollowList({profile:profileData,activeTab:tab,following:[],followers:[],loading:true});
    try{
      const [followingRowsResult,followerRowsResult]=await Promise.all([
        supabase.from('community_follows').select('followed_id').eq('follower_id',profileId),
        supabase.from('community_follows').select('follower_id').eq('followed_id',profileId)
      ]);
      if(followingRowsResult.error)throw followingRowsResult.error;
      if(followerRowsResult.error)throw followerRowsResult.error;
      const followingIds=(followingRowsResult.data||[]).map((row:any)=>row.followed_id);
      const followerIds=(followerRowsResult.data||[]).map((row:any)=>row.follower_id);
      const profileFields='id,username,display_name,avatar_url,is_verified';
      const [followingProfilesResult,followerProfilesResult]=await Promise.all([
        followingIds.length?supabase.from('profiles').select(profileFields).in('id',followingIds):Promise.resolve({data:[],error:null} as any),
        followerIds.length?supabase.from('profiles').select(profileFields).in('id',followerIds):Promise.resolve({data:[],error:null} as any)
      ]);
      if(followingProfilesResult.error)throw followingProfilesResult.error;
      if(followerProfilesResult.error)throw followerProfilesResult.error;
      // Only an explicit database boolean true qualifies for the verified-followers tab.
      // Shuffle each list after every fresh open so repeat visits don't preserve a fixed order.
      const followingProfiles=shuffleList((followingProfilesResult.data||[]).filter((person:any)=>person?.id&&person.id!==profileId));
      const followerProfiles=shuffleList((followerProfilesResult.data||[]).filter((person:any)=>person?.id&&person.id!==profileId));
      const verifiedFollowers=followerProfiles.filter((person:any)=>person.is_verified===true);
      setFollowList((current:any)=>current?.profile?.id===profileId?({...current,following:followingProfiles,followers:followerProfiles,verifiedFollowers,loading:false}):current);
    }catch(error:any){
      setFollowList((current:any)=>current?.profile?.id===profileId?({...current,loading:false}):current);
      setNotice(error?.message||'Could not load this member list.');
    }
  };
  const openPublicProfile = async (id:string, fallback:any=null, returnProfile:any=null) => {
    publicProfileReturnRef.current=returnProfile||null;
    if(!id){setNotice('This member profile is missing its account ID.');return;}
    setSelectedListing(null);setSelectedPost(null);setShowProfile(false);setShowListingForm(false);setShowPostForm(false);setShowCart(false);setShowSubscriptions(false);setShowPeople(false);setShowAdmin(false);setMemberPanel(null);setIsFollowingProfile(!!fallback?.is_following);
    setProfileContentTab('posts');setPublicProfile(fallback?({...fallback,posts:fallback.posts||[],listings:fallback.listings||[],loading:true}):{id,display_name:'Loading profile…',username:'',bio:'',listings:[],posts:[],loading:true});
    try{
      const r=await api.get('/api/profile/'+encodeURIComponent(id));const item=r.data?.item;const {data:profileRow}=await supabase.from('profiles').select('username,display_name,avatar_url,bio,city,location,is_verified,cover_url').eq('id',id).maybeSingle();if(item){item.username=item.username||profileRow?.username||fallback?.username||'';item.display_name=item.display_name||profileRow?.display_name||fallback?.display_name||'';item.avatar_url=item.avatar_url||profileRow?.avatar_url||fallback?.avatar_url||'';item.bio=item.bio||profileRow?.bio||fallback?.bio||'';item.city=item.city||profileRow?.city||fallback?.city||'';item.location=item.location||profileRow?.location||fallback?.location||'';item.is_verified=item.is_verified??profileRow?.is_verified??fallback?.is_verified??false;item.cover_url=item.cover_url||profileRow?.cover_url||fallback?.cover_url||'';}
      if(item){
        // Render the profile as soon as its main request completes; admin-only restriction data loads separately.
        setPublicProfile({...item,loading:false,restrictions:[]});
        setIsFollowingProfile(!!r.data?.is_following);
        if(isAdmin&&id!==(user?.userId||user?.id)){
          void refreshMemberRestrictions(id).then(restrictions=>{
            setPublicProfile((current:any)=>current?.id===id?({...current,restrictions}):current);
          }).catch(()=>{});
        }
      }else if(!fallback){setPublicProfile(null);setNotice('This member profile could not be found.');}
    }catch(e:any){
      if(!fallback){setPublicProfile(null);setNotice(e?.message||'Could not load this profile. Please try again.');}
      else{
        let restrictions:any[]=[];
        if(isAdmin&&id!==(user?.userId||user?.id)){try{restrictions=await refreshMemberRestrictions(id);}catch{}}
        setPublicProfile({...fallback,loading:false,restrictions});setNotice('Showing available member details. Some profile information could not be loaded.');
      }
    }
  };
  const openGroup = async (group:any) => { setActive('Groups');setSelectedGroup({...group,loading:true,load_error:''});try{const r=await api.get('/api/groups/'+group.id);const detail={...group,...(r.data?.item||{})};const {data:pollRows,error:pollError}=await supabase.from('community_group_polls').select('*').eq('group_id',group.id).order('created_at',{ascending:false}).limit(50);if(pollError)throw pollError;const pollIds=(pollRows||[]).map((p:any)=>p.id);const viewerId=user?.userId||user?.id;const voteResult:any=viewerId&&pollIds.length?await supabase.from('community_group_poll_votes').select('poll_id,user_id,option_index').in('poll_id',pollIds):{data:[],error:null};const {data:voteRows,error:voteError}=voteResult;if(voteError)throw voteError;const polls=(pollRows||[]).map((p:any)=>{const votes=(voteRows||[]).filter((v:any)=>v.poll_id===p.id);const counts=(Array.isArray(p.options)?p.options:[]).map((_:any,i:number)=>votes.filter((v:any)=>v.option_index===i).length);return {...p,vote_counts:counts,total_votes:votes.length,my_vote:votes.find((v:any)=>v.user_id===viewerId)?.option_index};});setSelectedGroup({...detail,polls,loading:false,load_error:''});}catch(e:any){const message=e?.message||'Could not load this group. Tap Retry to try again.';setSelectedGroup({...group,loading:false,load_error:message});setNotice(message);} };
  const joinGroup = async (group:any) => {if(!requireMember('Sign in to join a group.'))return;try{await api.post('/api/groups/'+group.id+'/join',{});await openGroup(group);setNotice('You joined '+group.name+'.');}catch(e:any){setNotice(e?.message||'Could not join this group.');}};
  const createGroupPost = async () => {if(busy||groupPostLock.current||!selectedGroup||!requireMember('Sign in to post in this group.'))return;if(!requireKycForPublishing('a group post'))return;if(!await canCreateContent('groups'))return;if(!groupPostText.trim()&&!groupPostImage){setNotice('Write something or add a photo before posting.');return;}groupPostLock.current=true;setBusy(true);try{const image_url=groupPostImage?await uploadImage(groupPostImage):null;await api.post('/api/groups/'+selectedGroup.id+'/posts',{text:groupPostText.trim(),image_url});setGroupPostText('');setGroupPostImage(null);setShowGroupComposer(false);setShowGroupActionMenu(false);await openGroup(selectedGroup);setNotice('Your group post is published.');}catch(e:any){setNotice(e?.message||'Could not publish in this group.');}finally{groupPostLock.current=false;setBusy(false);}};
  const createGroupPoll = async () => {if(pollBusy||!selectedGroup||!requireMember('Sign in to create a poll.'))return;if(!requireKycForPublishing('a group poll'))return;const question=pollQuestion.trim();const options=pollOptions.map(x=>x.trim()).filter(Boolean);if(question.length<3){setNotice('Add a poll question of at least 3 characters.');return;}if(options.length<2||new Set(options.map(x=>x.toLowerCase())).size!==options.length){setNotice('Add at least two different poll options.');return;}if(options.some(x=>x.length>120)){setNotice('Each poll option must be 120 characters or fewer.');return;}setPollBusy(true);try{const {error}=await supabase.from('community_group_polls').insert({group_id:selectedGroup.id,created_by:user?.userId||user?.id,question,options});if(error)throw error;setPollQuestion('');setPollOptions(['','']);setShowPollForm(false);setShowGroupActionMenu(false);await openGroup(selectedGroup);setNotice('Your poll has been published.');}catch(e:any){setNotice(e?.message||'Could not publish this poll.');}finally{setPollBusy(false);}};
  const voteGroupPoll = async (poll:any, optionIndex:number) => {if(!requireMember('Sign in to vote in a poll.'))return;try{const {error}=await supabase.from('community_group_poll_votes').upsert({poll_id:poll.id,user_id:user?.userId||user?.id,option_index:optionIndex},{onConflict:'poll_id,user_id'});if(error)throw error;await openGroup(selectedGroup);setNotice('Your vote has been saved.');}catch(e:any){setNotice(e?.message||'Could not save your vote.');}};
  const deleteGroupPost = async (post:any) => {if(!selectedGroup||!(await confirmAction({title:'Delete group post?',message:'This post will be permanently removed from the group.'})))return;try{await api.delete('/api/groups/'+selectedGroup.id+'/posts/'+post.id);await openGroup(selectedGroup);setNotice('Group post deleted.');}catch(e:any){setNotice(e?.message||'Could not delete this group post.');}};
  const removeGroupMember = async (member:any) => {if(!selectedGroup||!(await confirmAction({title:'Remove group member?',message:'This member will be removed from the group.',confirmLabel:'Remove',destructive:false})))return;try{await api.delete('/api/groups/'+selectedGroup.id+'/members/'+member.user_id);await openGroup(selectedGroup);setNotice('Member removed from the group.');}catch(e:any){setNotice(e?.message||'Could not remove this member.');}};
  const openPost = async (post:any, returnTo?:string) => {
    postReturnActiveRef.current = returnTo || active;
    setCommentDraft('');setSelectedPostComments([]);setSelectedPost(post);
    const viewerId = user?.userId || user?.id;
    if (viewerId && post?.id) {
      setViewedPostIds(previous => new Set(previous).add(post.id));
      void supabase.from('community_post_views').upsert({ viewer_id: viewerId, post_id: post.id, created_at: new Date().toISOString() }, { onConflict: 'viewer_id,post_id' });
    }
  };
  const openMentionProfile = async (username:string) => {
    const handle=username.replace(/^@/,'').toLowerCase();
    if(!handle)return;
    try{
      const result=await api.get('/api/people?q='+encodeURIComponent(handle));
      const person=(result.data?.items||[]).find((item:any)=>String(item.username||'').toLowerCase()===handle);
      if(person)await openPublicProfile(person.id,person);
      else setNotice('That FAPRESKI username could not be found.');
    }catch(error:any){setNotice(error?.message||'Could not open the tagged profile.');}
  };
  const renderPostText = (value:string) => String(value||'').split(/(@[a-zA-Z0-9_]+)/g).map((part,index)=>
    /^@[a-zA-Z0-9_]+$/.test(part)
      ? <button type="button" className="fap-mention-link" key={index} onClick={event=>{event.stopPropagation();void openMentionProfile(part);}}>{part}</button>
      : part
  );
  useEffect(() => {
    const rawHash = window.location.hash;
    const queryPostId = new URLSearchParams(window.location.search).get('post');
    let postId = queryPostId || (rawHash.startsWith('#community-post-') ? rawHash.slice('#community-post-'.length) : '');
    try { postId = decodeURIComponent(postId); } catch {}
    if (!postId || sharedPostHashHandledRef.current === postId) return;
    sharedPostHashHandledRef.current = postId;
    const loadAndOpenSharedPost = async () => {
      // Keep the community feed hidden until the exact linked post is ready.
      // This prevents the empty-feed message or a different feed post flashing first.
      setDirectPostLoading(true);
      setActive('Community');
      try {
        // Fetch the exact post independently of the latest-feed pagination.
        const { data: row, error: postError } = await supabase.from('community_posts').select('*').eq('id', postId).maybeSingle();
        if (postError) throw postError;
        if (!row) { setNotice('This post may have been removed or is no longer available.'); return; }

        const [{ data: authorProfile }, { count: likeCount }, { count: shareCount }, { count: commentCount }, { data: authData }] = await Promise.all([
          row.author_id ? supabase.from('profiles').select('id,username,display_name,avatar_url,is_verified,verified_until').eq('id', row.author_id).maybeSingle() : Promise.resolve({ data: null }),
          supabase.from('community_post_reactions').select('post_id', { count: 'exact', head: true }).eq('post_id', postId),
          supabase.from('community_post_shares').select('post_id', { count: 'exact', head: true }).eq('post_id', postId),
          supabase.from('community_comments').select('id', { count: 'exact', head: true }).eq('post_id', postId),
          supabase.auth.getUser()
        ]);
        const viewerId = authData?.user?.id;
        let likedByMe = false;
        if (viewerId) {
          const { data: reaction } = await supabase.from('community_post_reactions').select('post_id').eq('post_id', postId).eq('user_id', viewerId).maybeSingle();
          likedByMe = !!reaction;
        }
        const post = {
          id: row.id, text: row.text || '', image_url: row.image_url || null,
          author: authorProfile?.display_name || authorProfile?.username || 'FAPRESKI member',
          username: authorProfile?.username || '', author_id: row.author_id || '',
          avatar_url: authorProfile?.avatar_url || null,
          is_verified: !!authorProfile?.is_verified && (!authorProfile?.verified_until || new Date(authorProfile.verified_until).getTime() > Date.now()),
          category: row.category || 'Community', created_at: row.created_at,
          like_count: likeCount || 0, liked_by_me: likedByMe, share_count: shareCount || 0,
          comment_count: commentCount || 0, comments_enabled: !!row.comments_enabled,
          view_count: Number(row.view_count || 0), pinned_at: row.pinned_at || null
        };
        setPosts(current => [...current.filter((item:any) => String(item.id) !== postId), post] as Post[]);
        postReturnActiveRef.current = 'Community';
        setActive('Community');
        setCommentDraft('');
        setSelectedPostComments([]);
        setSelectedPost(post);
        if (viewerId) {
          setViewedPostIds(previous => new Set(previous).add(postId));
          void supabase.from('community_post_views').upsert({ viewer_id: viewerId, post_id: postId, created_at: new Date().toISOString() }, { onConflict: 'viewer_id,post_id' });
        }
        const cleanUrl = new URL(window.location.href);
        cleanUrl.searchParams.delete('post');
        if (cleanUrl.hash.startsWith('#community-post-')) cleanUrl.hash = '';
        window.history.replaceState({}, '', cleanUrl.pathname + cleanUrl.search + cleanUrl.hash);
      } catch (error:any) {
        setNotice(error?.message || 'Could not open the shared FAPRESKI post. Please try again.');
      } finally {
        setDirectPostLoading(false);
      }
    };
    void loadAndOpenSharedPost();
  }, []);
  const closeSelectedPost = () => {
    const returnTo = postReturnActiveRef.current || 'Community';
    setSelectedPost(null);
    if (active !== returnTo) setActive(returnTo);
  };
  const togglePostComments = async (post:any) => {
    if(!isAdmin){setNotice('Admin access required.');return;}
    const enabled=!post.comments_enabled;
    try{
      const result=await api.post('/api/posts/'+post.id+'/comments-enabled',{enabled});
      const updated={...post,comments_enabled:!!result.data?.item?.comments_enabled};
      setPosts(items=>items.map((item:any)=>item.id===post.id?({...item,comments_enabled:updated.comments_enabled}):item));
      if(selectedPost?.id===post.id)setSelectedPost((current:any)=>({...current,comments_enabled:updated.comments_enabled}));
      setNotice(updated.comments_enabled?'Comments are now open for this post.':'Comments are now closed for this post.');
    }catch(e:any){setNotice(e?.message||'Could not update comment settings.');}
  };
  const submitPostComment = async () => {
    if(!selectedPost?.id||!selectedPost.comments_enabled||!requireMember('Sign in to comment on this post.')||commentBusy)return;
    const textValue=commentDraft.trim();
    if(!textValue){setNotice('Write a comment first.');return;}
    if(textValue.length>1000){setNotice('Comments must be 1,000 characters or fewer.');return;}
    setCommentBusy(true);
    try{
      const result=await api.post('/api/posts/'+selectedPost.id+'/comments',{text:textValue});
      const item=result.data.item;
      setSelectedPostComments(items=>[...items,item]);
      setPosts(items=>items.map((p:any)=>p.id===selectedPost.id?({...p,comment_count:(p.comment_count||0)+1}):p));
      setSelectedPost((current:any)=>({...current,comment_count:(current.comment_count||0)+1}));
      setCommentDraft('');
      setNotice('Your comment has been added.');
    }catch(e:any){setNotice(e?.message||'Could not add your comment.');}
    finally{setCommentBusy(false);}
  };
  const deletePost = async (post:any) => {if(!(await confirmAction({title:'Delete post?',message:'This post will be permanently deleted. This action cannot be undone.'})))return;try{await api.delete('/api/posts/'+post.id);setPosts(v=>v.filter(p=>p.id!==post.id));if(selectedPost?.id===post.id)setSelectedPost(null);setNotice('Post deleted.');}catch(e:any){setNotice(e?.message||'Could not delete this post.');}};
  const deleteListing = async (id:string) => {
    if(!(await confirmAction({title:'Delete listing?',message:'This listing will be permanently removed from the marketplace. This action cannot be undone.'})))return;
    try{
      if(isAdmin){
        const {data,error}=await supabase.from('listings').delete().eq('id',id).select('id').maybeSingle();
        if(error)throw error;
        if(!data?.id)throw new Error('The listing was not removed. Refresh the marketplace list and try again.');
      }else{
        await api.delete('/api/listings/'+id);
      }
      setListings(v=>v.filter(item=>item.id!==id));
      setSelectedListing(null);
      setNotice('Listing removed from the marketplace.');
    }catch(e:any){setNotice(e?.message||'Could not delete this listing.');}
  };
  const markListingSold = async (item:Listing) => { if(!requireMember('manage your listing'))return; const next=item.sale_status==='sold'?'available':'sold'; const prompt=next==='sold'?'Mark this product as SOLD? It will remain visible until its availability expires.':'Mark this product as available again?'; if(!(await confirmAction({title:next==='sold'?'Mark listing as sold?':'Restore listing availability?',message:prompt,confirmLabel:next==='sold'?'Mark sold':'Make available',destructive:false})))return; try { await api.post('/api/listings/'+item.id+'/status',{sale_status:next}); setListings(prev=>prev.map(x=>x.id===item.id?({...x,sale_status:next}):x)); setSelectedListing(p=>p?.id===item.id?({...p,sale_status:next}):p); setNotice(next==='sold'?'Listing marked SOLD.':'Listing marked available again.'); } catch(e:any) { setNotice(e?.message||'Could not update listing status.'); } };
  const deleteGroup = async (group:any) => { if(!group?.id||(!isAdmin&&!group.is_owner))return; if(!(await confirmAction({title:'Delete group?',message:'This group and all its posts will be permanently deleted. This action cannot be undone.'})))return; try { await api.delete('/api/groups/'+group.id); setGroups(prev=>prev.filter(g=>g.id!==group.id)); setSelectedGroup(null); setNotice('Group and its posts have been deleted.'); } catch(e:any) { setNotice(e?.message||'Could not delete this group.'); } };
  const toggleGroupPostLike = async (post:any) => {if(!selectedGroup||!requireMember('Sign in to like group posts.'))return;try{await api.post('/api/groups/'+selectedGroup.id+'/posts/'+post.id+'/like',{});await openGroup(selectedGroup);}catch(e:any){setNotice(e?.message||'Could not update group post like.');}};
  const requestSubscription = (months:number,price:number) => {const name=user?.name||'Fapreski member';const message='Hello Fapreski Admin, my name is '+name+'. I would like to request the '+months+'-month verification subscription for ₦'+price.toLocaleString('en-NG')+'. Please share the next steps for payment and verification. Thank you.';window.open('https://wa.me/2349017751552?text='+encodeURIComponent(message),'_blank','noopener,noreferrer');setShowSubscriptions(false);};
  const toggleLike = async (post:any) => {if(!requireMember('Sign in to like posts.'))return;try{const r=await api.post('/api/posts/'+post.id+'/like',{});setPosts(v=>v.map(p=>p.id===post.id?{...p,liked_by_me:!!r.data?.liked,like_count:Math.max(0,(p.like_count||0)+(r.data?.liked?1:-1))}:p));if(selectedPost?.id===post.id)setSelectedPost((p:any)=>({...p,liked_by_me:!!r.data?.liked,like_count:Math.max(0,(p.like_count||0)+(r.data?.liked?1:-1))}));}catch(e:any){setNotice(e?.message||'Could not update like.');}};
  const toggleFollow = async (id:string) => { if(!requireMember('follow members'))return; try { const r=await api.post('/api/follows/toggle',{followed_id:id}); const following=!!r.data?.following; setIsFollowingProfile(following); setPublicProfile((p:any)=>p&&p.id===id?({...p,followers_count:Math.max(0,(p.followers_count||0)+(following?1:-1))}):p); setNotice(following?'You are now following this member.':'You unfollowed this member.'); } catch(e:any) { setNotice(e?.message||'Could not update follow status.'); } };
  const contactSeller = (listing:Listing) => { if(listing.sale_status==='sold'){setNotice('This item has been marked SOLD by the seller.');return;} if(!listing.vendor_owner_id){setNotice('We could not identify this seller. Please try again later.');return;} if(!listing.is_verified){setNotice('You can contact this seller after their account has been verified.');return;} setProductEnquiry(listing); if(!requireMember('Sign in to contact this seller.'))return; setSelectedListing(null); setActive('Chats'); setNotice('Opening your private conversation with the seller…'); };
  const createGroup = async () => { if(!requireMember('Sign in to create a group.'))return; if(groupName.trim().length<3){setNotice('Group name must be at least 3 characters.');return;} setBusy(true); try { const avatar_url=groupImage?await uploadImage(groupImage):null; const r=await api.post('/api/groups',{name:groupName,description:groupDescription,avatar_url}); setGroups(p=>[r.data.item,...p]); setShowGroupForm(false); setGroupName(''); setGroupDescription(''); setGroupImage(null); setNotice('Group created successfully.'); await openGroup(r.data.item); } catch(e:any) { setNotice(e?.message||'Could not create group.'); } finally {setBusy(false);} };
  const canCreateContent = async (restrictionType:'community'|'groups'|'marketplace') => {
    if(isAdmin)return true;
    try{
      const r=await api.get('/api/restrictions/mine');
      const match=(r.data?.items||[]).find((item:any)=>(item.restriction_type==='all'||item.restriction_type===restrictionType)&&(!item.expires_at||new Date(item.expires_at).getTime()>Date.now()));
      if(!match)return true;
      const area=restrictionType==='community'?'community posting':restrictionType==='groups'?'group posting':'marketplace listings';
      const expiry=match.expires_at?' Access returns on '+new Date(match.expires_at).toLocaleString()+'.':' This restriction has no expiry date.';
      setNotice('Your '+area+' is restricted. Reason: '+match.reason+'.'+expiry);
      return false;
    }catch{
      setNotice('We could not verify your posting permissions. Please try again before uploading or publishing.');
      return false;
    }
  };
  const openListingComposer = () => {
    const city = cityFromLocation(String(user?.city || user?.location || 'Calabar')) || 'Calabar';
    const state = String(user?.state || inferNigeriaState(user?.location || user?.city || '') || 'Cross River');
    setForm(current => ({...current, city, state, location:city+', '+state}));
    setShowListingForm(true);
  };
  const saveListing = async () => {
    if (busy) return;
    if (!requireMember('Sign in to publish a listing.')) return;
    if (!isAdmin && !kycApproved) { setShowListingForm(false); openKycGate('a marketplace listing'); return; }
    if (!await canCreateContent('marketplace')) return;
    if (!form.title.trim() || !form.description.trim()) {
      setNotice('Add a title and description first.');
      return;
    }
    setBusy(true);
    try {
      const imageUrls = listingImage.length ? await Promise.all(listingImage.map(file=>uploadImage(file))) : (form.image ? [form.image] : []);
      const result = await api.post('/api/listings', {
        ...form,
        image: imageUrls[0] || '',
        image_urls: imageUrls,
        available_until: null,
        availability_note: '',
        vendor: user.name || 'FAPRESKI member',
        kind: form.category,
        created_at: new Date().toISOString(),
      });
      const created = result.data?.item;
      if (created) setListings(prev => [created, ...prev]);
      else
        setListings(prev => [
          {
            ...form,
            id: 'local-' + Date.now(),
            vendor: user.name || 'FAPRESKI member',
            kind: form.category,
          } as Listing,
          ...prev,
        ]);
      setShowListingForm(false);
      setListingImage([]);
      setForm({
        title: '',
        category: 'Food & Restaurants',
        price: '',
        location: 'Calabar, Cross River',
        city: 'Calabar',
        state: 'Cross River',
        description: '',
        image: '',
        availability_note: '',
      });
      setNotice('Your listing is published.');
    } catch (e:any) {
      setNotice(e?.message || 'We could not publish this listing. Please try again.');
    } finally {
      setBusy(false);
    }
  };
  useEffect(() => {
    if (!postImage) { setPostImagePreview(''); return; }
    const previewUrl = URL.createObjectURL(postImage);
    setPostImagePreview(previewUrl);
    return () => URL.revokeObjectURL(previewUrl);
  }, [postImage]);
  const publishPost = async () => {
    if (busy || publishPostLock.current) return;
    if (!requireMember('Sign in to join the conversation.')) return;
    if (!requireKycForPublishing('a community post')) return;
    if (!await canCreateContent('community')) return;
    if (!postText.trim()) {
      setNotice('Write something before posting.');
      return;
    }
    publishPostLock.current = true;
    setBusy(true);
    try {
      const imageUrl = postImage ? await uploadImage(postImage) : null;
      const r = await api.post('/api/posts', {
        text: postText.trim(),
        image_url: imageUrl,
        author: user.name || user.email || 'FAPRESKI member',
        category: 'Community',
        created_at: new Date().toISOString(),
      });
      setPosts(prev => [r.data.item, ...prev.filter((item:any)=>item.id!==r.data.item.id)]);
      setPostText('');
      setPostImage(null);
      setShowPostForm(false);
      setNotice('Your community update is live.');
    } catch (e:any) {
      setNotice(e?.message || 'Could not publish your update. Please try again.');
    } finally {
      publishPostLock.current = false;
      setBusy(false);
    }
  };
  const markNotificationRead = async (item:any) => {
    if (!item?.id) return;
    try {
      if (!item.read) await api.post('/api/notifications/'+item.id+'/read', {});
      setMemberItems(items=>items.map((n:any)=>n.id===item.id?{...n,read:true}:n));
      if (!item.read) setUnreadNotifications(value=>Math.max(0,value-1));
    } catch { setNotice('Could not update this notification. Please try again.'); }
  };
  const markAllNotificationsRead = async () => {
    const unread = memberItems.filter((item:any) => item.id && !item.read);
    if (!unread.length) return;
    try {
      await Promise.all(unread.map((item:any) => api.post('/api/notifications/' + item.id + '/read', {})));
      const ids = new Set(unread.map((item:any) => item.id));
      setMemberItems(items => items.map((item:any) => ids.has(item.id) ? { ...item, read: true } : item));
      setUnreadNotifications(0);
      setNotice('All notifications marked as read.');
    } catch {
      setNotice('Some notifications could not be marked as read. Please try again.');
    }
  };
  const openNotification = async (item:any) => {
    await markNotificationRead(item);
    setMemberPanel(null);
    setMenuOpen(false);
    const target=String(item?.target_url||'');
    if (target.startsWith('chat://') || target.startsWith('messages://') || target.startsWith('conversation://')) { setActive('Chats'); return; }
    if (target.startsWith('kyc://')) { await loadKycStatus(); setActive('KYC'); setNotice('Your KYC status is shown here.'); return; }
    if (target.startsWith('admin-message://')) {
      const targetId=target.slice('admin-message://'.length);
      if((user?.email||'').toLowerCase()==='princewillobongha@gmail.com'){
        try { await loadAdminSupportThreads(); setShowAdmin(true); setAdminSection('messages'); await openAdminSupportThread({user_id:targetId}); }
        catch(e:any){setNotice(e?.message||'Could not open the support conversation.');}
      } else { await openUserSupportChat(); }
      return;
    }
    if (target.startsWith('announcement://')) { const parts=String(item?.body||'').split('\n');setSelectedAnnouncement({title:parts.shift()||item?.title||'Fapreski Update',message:parts.join('\n'),created_at:item?.created_at});return; }
    if (target.startsWith('profile://')) { await openPublicProfile(target.slice('profile://'.length)); return; }
    if (target.startsWith('listing://')) {
      const id=target.slice('listing://'.length);
      let listing=listings.find((x:any)=>x.id===id);
      if (!listing) { try { const r=await api.get('/api/listings'); const items=r.data?.items||[]; setListings(items); listing=items.find((x:any)=>x.id===id); } catch {} }
      if (!listing) { setNotice('This listing may have been removed.'); return; }
      setActive('Marketplace');
      window.setTimeout(()=>setSelectedListing(listing as Listing),40);
      return;
    }
    if (target.startsWith('post://')) {
      const id=target.slice('post://'.length);
      let post=posts.find((x:any)=>x.id===id);
      if (!post) { try { const r=await api.get('/api/posts'); const items=r.data?.items||[]; setPosts(items); post=items.find((x:any)=>x.id===id); } catch {} }
      if (!post) { setNotice('This post may have been removed.'); return; }
      setActive('Community');
      window.setTimeout((): void => { void openPost(post); },40);
      return;
    }
    if (target.startsWith('report://')) {
      const reportId=target.slice('report://'.length);
      try {
        const admin=(user?.email||'').toLowerCase()==='princewillobongha@gmail.com';
        const res=await api.get(admin?'/api/admin/reports':'/api/reports/mine');
        const report=(res.data?.items||[]).find((r:any)=>r.id===reportId);
        if(report){if(admin){setAdminReports(res.data.items||[]);setShowAdmin(true);}await openReportChat(report);return;}
        setNotice('This report conversation could not be found.');
      } catch(e:any){setNotice(e?.message||'Could not open the report conversation.');}
      return;
    }
    if (target.startsWith('group-post://')) {
      const [groupId,postId]=target.slice('group-post://'.length).split('/');
      try {
        const r=await api.get('/api/groups');
        let group=(r.data?.items||[]).find((g:any)=>g.id===groupId);
        if (!group) {
          try { const detail=await api.get('/api/groups/'+groupId); group=detail.data?.item; } catch {}
        }
        if (!group) { setNotice('This group may no longer be available.'); return; }
        await openGroup(group);
        window.setTimeout(()=>document.getElementById('group-post-'+postId)?.scrollIntoView({behavior:'smooth',block:'center'}),180);
      } catch { setNotice('Could not open this group post. Please try again.'); }
      return;
    }
    if (!target) {
      setNotice('This is an informational notification.');
    } else {
      // Unknown legacy links should fail gracefully instead of presenting a broken-link error.
      setActive('Chats');
      setNotice('This notification is saved. Open Chats or the related section to continue.');
    }
  };
  const openMemberPanel = async (kind: 'friends' | 'notifications') => {
    setMenuOpen(false);
    if (!requireMember('Sign in to use member tools.')) return;
    setShowAuth(false); setShowProfile(false); setShowListingForm(false); setShowPostForm(false);
    setShowGroupForm(false); setShowCart(false); setShowPeople(false); setShowAdmin(false);
    setShowSubscriptions(false); setShowUserSupportChat(false); setPublicProfile(null); setSelectedListing(null); setSelectedPost(null); setMyGroupsOpen(false);
    setMemberPanel(kind);
    setMemberItems([]);
    try {
      if (kind === 'friends') {
        const peopleResult = await api.get('/api/people');
        setPeople(shuffleList(peopleResult.data?.items || []));
      }
      const path = kind === 'friends' ? '/api/friends' : '/api/notifications';
      const result = await api.get(path);
      let panelItems=kind==='notifications'?(result.data?.items||[]).filter((n:any)=>n.kind!=='direct_message'):(result.data?.items||[]);
      if (kind === 'notifications') {
        const actorIds = [...new Set(panelItems.map((item:any) => item.actor_id).filter(Boolean))] as string[];
        if (actorIds.length) {
          const { data: actors } = await supabase.from('profiles').select('id,display_name,username,avatar_url').in('id', actorIds);
          const actorMap = new Map((actors || []).map((actor:any) => [actor.id, actor]));
          panelItems = panelItems.map((item:any) => ({ ...item, actor_profile: item.actor_id ? actorMap.get(item.actor_id) || null : null }));
        }
      }
      setMemberItems(panelItems);
      if(kind==='notifications')setUnreadNotifications(panelItems.filter((n:any)=>!n.read).length);
    } catch {
      setNotice('Could not load this area. Please try again.');
    }
  };
  const nav = ['Discover', 'Marketplace', 'Community', 'KYC'];
  const kycApproved = kycSubmission?.status === 'approved';
  const loadKycStatus = async () => {if(!user){setKycSubmission(null);return;}setKycLoading(true);try{const {data,error}=await supabase.from('kyc_submissions').select('*').eq('user_id',user.userId||user.id).maybeSingle();if(error)throw error;setKycSubmission(data||null);if(data?.status==='rejected')setKycForm((v:any)=>({...v,first_name:data.first_name||v.first_name,last_name:data.last_name||v.last_name,address:data.address||v.address,phone_number:data.phone_number||v.phone_number,date_of_birth:data.date_of_birth||v.date_of_birth,business_name:data.business_name||v.business_name,nin:data.nin||v.nin,location:data.location||v.location}));}catch(e:any){setNotice(e?.message||'Could not load your KYC status.');}finally{setKycLoading(false);}};
  const openKycGate = (action: string) => {
    setKycGateAction(action);
    setShowKycGate(true);
  };
  const requireKycForPublishing = (action: string) => {
    if (isAdmin || kycApproved) return true;
    setNotice('');
    setShowListingForm(false);
    setShowPostForm(false);
    setShowGroupComposer(false);
    setShowPollForm(false);
    openKycGate(action);
    return false;
  };
  const submitKyc = async () => {if(!requireMember('Sign in to submit KYC.'))return;if(kycBusy)return;const v=kycForm;if(!v.first_name.trim()||!v.last_name.trim()||!v.address.trim()||!v.phone_number.trim()||!v.date_of_birth||!v.business_name.trim()||!/^\d{11}$/.test(v.nin.trim())||!v.location.trim()){setNotice('Complete every field and enter a valid 11-digit NIN.');return;}if(!facePhotoFile){setNotice('Upload a clear face photo for identity review.');return;}for(const f of [facePhotoFile])if(!['image/jpeg','image/png','image/webp'].includes(f.type)||f.size>5*1024*1024){setNotice('Use JPG, PNG or WEBP images no larger than 5 MB each.');return;}setKycBusy(true);try{const uid=user.userId||user.id;const uploadPrivate=async(file:File,prefix:string)=>{const ext=(file.name.split('.').pop()||'jpg').replace(/[^a-z0-9]/gi,'').toLowerCase();const path=uid+'/'+prefix+'-'+crypto.randomUUID()+'.'+ext;const {error}=await supabase.storage.from('kyc-documents').upload(path,file,{upsert:false,contentType:file.type});if(error)throw error;return path;};const facePath=await uploadPrivate(facePhotoFile,'face-photo');const payload:any={user_id:uid,first_name:v.first_name.trim(),last_name:v.last_name.trim(),address:v.address.trim(),phone_number:v.phone_number.trim(),date_of_birth:v.date_of_birth,business_name:v.business_name.trim(),nin:v.nin.trim(),location:v.location.trim(),nin_card_path:null,face_photo_path:facePath,status:'pending',admin_note:null,reviewed_by:null,reviewed_at:null,updated_at:new Date().toISOString()};const result=kycSubmission?.status==='rejected'?await supabase.from('kyc_submissions').update(payload).eq('user_id',uid).eq('status','rejected').select('*').single():await supabase.from('kyc_submissions').insert(payload).select('*').single();if(result.error)throw result.error;setKycSubmission(result.data);setFacePhotoFile(null);setNotice('Your KYC has been submitted for admin review.');}catch(e:any){setNotice(e?.message||'Could not submit KYC. Please check your connection and try again.');}finally{setKycBusy(false);}};
  const loadAdminKyc = async () => {if(!isAdmin){setNotice('Admin access required.');return;}try{const {data,error}=await supabase.from('kyc_submissions').select('*').order('created_at',{ascending:false}).limit(200);if(error)throw error;setAdminKycItems(data||[]);setAdminSection('kyc');setSelectedAdminKyc(null);setAdminKycImageUrls({nin:'',face:''});}catch(e:any){setNotice(e?.message||'Could not load KYC submissions.');}};
  const openAdminKycDetail = async (item:any) => {setSelectedAdminKyc(item);setAdminKycNote(item.admin_note||'');try{const [n,f]=await Promise.all([item.nin_card_path?supabase.storage.from('kyc-documents').createSignedUrl(item.nin_card_path,300):Promise.resolve({data:null,error:null}),item.face_photo_path?supabase.storage.from('kyc-documents').createSignedUrl(item.face_photo_path,300):Promise.resolve({data:null,error:null})]);if(n.error)throw n.error;if(f.error)throw f.error;setAdminKycImageUrls({nin:n.data?.signedUrl||'',face:f.data?.signedUrl||''});}catch(e:any){setAdminKycImageUrls({nin:'',face:''});setNotice(e?.message||'Could not securely open the KYC photos.');}};
  const reviewKyc = async (decision:'approved'|'rejected') => {if(!isAdmin||!selectedAdminKyc||adminKycBusy)return;if(decision==='rejected'&&!adminKycNote.trim()){setNotice('Add a short reason before declining KYC.');return;}setAdminKycBusy(true);try{const uid=user.userId||user.id;const {data,error}=await supabase.from('kyc_submissions').update({status:decision,admin_note:adminKycNote.trim()||null,reviewed_by:uid,reviewed_at:new Date().toISOString(),updated_at:new Date().toISOString()}).eq('id',selectedAdminKyc.id).select('*').single();if(error)throw error;const title=decision==='approved'?'KYC approved — you can now list':'KYC needs an update';const body=decision==='approved'?'Your Fapreski KYC has been approved. You can now publish marketplace listings.':'Your KYC was not approved yet. Open KYC to review the admin note and resubmit.';const {error:ne}=await supabase.from('notifications').insert({user_id:selectedAdminKyc.user_id,actor_id:uid,kind:decision==='approved'?'kyc_approved':'kyc_rejected',title,body,target_url:'kyc://status'});if(ne)throw ne;setAdminKycItems(items=>items.map(x=>x.id===data.id?data:x));setSelectedAdminKyc(data);setNotice(decision==='approved'?'KYC approved and the member has been notified.':'KYC declined and the member has been notified.');}catch(e:any){setNotice(e?.message||'Could not update the KYC decision.');}finally{setAdminKycBusy(false);}};
  return (
    <div className={`app-shell ${active === 'Marketplace' ? 'marketplace-active' : ''}`}>
      {showOnboarding && user && <NewUserOnboarding onFinish={finishOnboarding} />}
      <header className="topbar">
        <a className="brand brand-logo-only" href="#home" aria-label="Fapreski home" onClick={() => {setActive('Discover');setSelectedGroup(null);}}><span className="brand-wordmark"><span className="brand-name">FAPRESKI</span></span></a>
  
        <div className="top-actions">
          <button className="icon-btn header-search" aria-label="Search members" onClick={()=>{setActive('Search');setSelectedGroup(null);setMemberPanel(null);setPeopleQuery('');void api.get('/api/people').then(r=>setPeople(shuffleList(r.data?.items||[]))).catch(()=>setNotice('Could not load members. Please try again.'));}}>
            <Search size={19}/>
          </button>
          <button
            className="icon-btn notification"
            aria-label="Notifications"
            onClick={() => void openMemberPanel('notifications')}
            title="Notifications"
          >
            <Bell size={19} /><span className="notification-label">Notifications</span>{unreadNotifications>0&&<span className="notification-count">{unreadNotifications>99?'99+':unreadNotifications}</span>}
          </button>
          {(user?.email||'').toLowerCase()==='princewillobongha@gmail.com' && <button className="icon-btn" aria-label="Admin verification" onClick={()=>void openAdmin()}><ShieldCheck size={19}/></button>}
          {user ? (
            <button className="profile-pill" onClick={() => void openPublicProfile(user?.userId||user?.id)}>
              {user.avatar_url ? <img className="avatar profile-avatar-img" src={user.avatar_url} alt="Profile" /> : <span className="avatar">{(user.name || user.email || 'M').slice(0, 1).toUpperCase()}</span>}
              <span>{user.name || 'My account'}</span>
            </button>
          ) : (
            <button className="sign-in" onClick={() => setShowAuth(true)}>
              <LogIn size={16} /> Sign in
            </button>
          )}
          <button
            className="icon-btn mobile-menu"
            aria-label="Open menu"
            onClick={() => setMenuOpen(!menuOpen)}
          >
            {menuOpen ? <X /> : <Menu />}
          </button>
        </div>
      </header>
      {menuOpen && (
        <div className="mobile-panel">
          <button onClick={() => {setMenuOpen(false);if(!user){setShowAuth(true);return;}void openPublicProfile(user?.userId||user?.id);}}><UserRound size={16}/> Profile</button>
          <button onClick={() => {setActive('KYC');setMenuOpen(false);}}>KYC<ChevronRight size={16}/></button><button className="careers-menu-link" onClick={() => {setActive('Careers');setMemberPanel(null);setMenuOpen(false);}}>Jobs & Opportunities<ChevronRight size={16}/></button>
          <button onClick={() => {setMenuOpen(false);if(!user){setShowAuth(true);return;}if(kycApproved)openListingComposer();else { setKycGateAction('a business or item'); setShowKycGate(true); }}}>List a business or item <Plus size={16}/></button>
          <button onClick={() => { setShowSubscriptions(true); setMenuOpen(false); }}>Verification subscription <BadgeCheck size={16}/></button>
          <button onClick={() => { setShowCart(true); setMenuOpen(false); }}>Shopping cart ({cart.length}) <ShoppingCart size={16}/></button>
          {user && (
            <button
              className="danger-link"
              onClick={async () => {
                setMenuOpen(false);
                if (!(await confirmAction({title:'Delete account permanently?',message:'Your account and associated activity will be permanently deleted. This action cannot be undone.'}))) return;
                const { data, error } = await supabase.functions.invoke("delete-account", { method: "POST" });
                if (error || data?.error) {
                  setNotice(data?.error || error?.message || "Could not delete account.");
                  return;
                }
                await auth.signOut();
                setUser(null);
                setPosts([]);
                setListings([]);
                setGroups([]);
                setCart([]);
                setNotice("Your account and associated likes and follows have been removed.");
              }}
            >
              Delete account
            </button>
          )}
          <button onClick={() => setDarkMode(v => !v)} aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}>{darkMode ? 'Switch to light mode' : 'Switch to dark mode'} {darkMode ? <Sun size={16}/> : <Moon size={16}/>}</button>
          {user&&<button className="sign-out-link" onClick={()=>{setMenuOpen(false);void signOut();}}>Logout <LogIn size={16}/></button>}
        </div>
      )}
      <div className="page-wrap">
        <aside className="sidebar">
          <div className="side-label">YOUR CITY</div>
          {nav.map((item, index) => {
            const Icon = [
              Sparkles,
              ShoppingBag,
              Heart,
              ShieldCheck,
            ][index] || Sparkles;
            return (
              <button
                key={item}
                className={`nav-item ${active === item ? 'active' : ''}`}
                onClick={() => {
                  if (item === 'Marketplace') { marketplaceReturnActiveRef.current = active; setCategory('All'); }
                  setActive(item);
                }}
              >
                <Icon size={18} />
                <span>{item}</span>
                {item === 'Community' ? <i>LIVE</i> : null}
              </button>
            );
          })}
          <button className={`nav-item ${active === 'Search' ? 'active' : ''}`} onClick={() => { setActive('Search'); setPeopleQuery(''); void api.get('/api/people').then(r=>setPeople(shuffleList(r.data?.items||[]))).catch(()=>setNotice('Could not load members. Please try again.')); }}>
            <Search size={18}/><span>Search</span>
          </button>
          <div className="side-divider" />
          <div className="sidebar-promo">
            <Sparkles size={19} />
            <b>Make local connections.</b>
            <p>
              Find your people, support local businesses, and grow together.
            </p>
            <button onClick={() => requireMember('join your community')}>
              Join the community <ChevronRight size={15} />
            </button>
          </div>
          <div className="side-foot">
            Built for your city. Connected across Nigeria.
            <br />© Fapreski
          </div>
        </aside>
        <main className="main-content">
          {confirmDialog}
          {memberPanel && (
            <section className={'member-panel '+(memberPanel==='notifications'?'notifications-fullscreen':'')}>
              <div className="page-title">
                <div>
                  <div className="eyebrow muted">YOUR ACCOUNT</div>
                  <h1>{memberPanel === 'friends' ? 'Connections' : 'Notifications'}</h1>
                  {memberPanel === 'friends' && <p>Review connection requests.</p>}
                </div>
                {memberPanel === 'friends' && <button className="ghost-btn" onClick={() => setMemberPanel(null)} aria-label="Close connections" title="Close">Close <X size={15}/></button>}
              </div>
              {memberPanel === 'friends' && (
                <form className="member-compose" onSubmit={async e => {
                  e.preventDefault();
                  if (!recipientId.trim()) return;
                  try {
                    await api.post('/api/friends/request', { to_id: recipientId.trim() });
                    setRecipientId('');
                    setNotice('Connection request sent.');
                    await openMemberPanel('friends');
                  } catch { setNotice('Could not send connection request.'); }
                }}>
                  <label>Find a member<input value={peopleQuery} onChange={e=>setPeopleQuery(e.target.value)} placeholder="Search by name or username" /></label>
                  <div className="member-picker">
                    {people.filter((person:any)=>person.id!==(user?.userId||user?.id)&&((person.display_name||person.full_name||person.username||'').toLowerCase().includes(peopleQuery.toLowerCase()))).slice(0,6).map((person:any)=><button type="button" key={person.id} className={'member-pick-option '+(recipientId===person.id?'selected':'')} onClick={()=>setRecipientId(person.id)}><span className="avatar">{(person.display_name||person.full_name||person.username||'M').slice(0,1).toUpperCase()}</span><span><b>{person.display_name||person.full_name||person.username||'Community member'}</b><small>@{person.username||'member'}</small></span><span>{recipientId===person.id?'Selected':'Choose'}</span></button>)}
                    {!people.length&&<small>Loading members or no members found yet.</small>}
                  </div>
                  <button className="primary-btn" disabled={!recipientId}>Send connection request <Users size={16} /></button>
                </form>
              )}
              <div className={'member-list '+(memberPanel==='notifications'?'notification-feed':'')}>
                {memberPanel==='notifications'&&memberItems.length>0&&<div className="notification-list-actions"><span>{memberItems.length} updates</span><button className="text-link" onClick={()=>void markAllNotificationsRead()}>Mark all as read</button></div>}
                {memberItems.length ? memberItems.map((item, i) => (
                  <article className={'member-item '+(memberPanel==='notifications'?'notification-feed-item ':'')+(memberPanel==='notifications'&&!item.read?'notification-unread':'')} key={item.id || i} role={memberPanel==='notifications'?'button':undefined} tabIndex={memberPanel==='notifications'?0:undefined} onKeyDown={e=>{if(memberPanel==='notifications'&&(e.key==='Enter'||e.key===' ')){e.preventDefault();void openNotification(item);}}} onClick={()=>{if(memberPanel==='notifications')void openNotification(item);}}>
                    {memberPanel==='notifications'&&<span className="notification-avatar">{item.actor_profile?.avatar_url?<img src={item.actor_profile.avatar_url} alt=""/>:item.actor_profile?(item.actor_profile.display_name||item.actor_profile.username||'M').slice(0,1).toUpperCase():<Bell size={20}/>}</span>}
                    <div className={memberPanel==='notifications'?'notification-copy':''}>
                      <b>{item.title || item.from_name || item.sender_name || item.kind || 'Community update'}</b>
                      <p>{item.body || item.text || (item.status ? 'Status: ' + item.status : '')}</p>
                      <small>{item.created_at ? new Date(item.created_at).toLocaleString() : ''}</small>
                    </div>
                    {memberPanel === 'friends' && item.status === 'pending' && item.to_id === user?.userId && (
                      <div className="member-actions">
                        <button className="primary-btn" onClick={async () => { await api.post('/api/friends/' + item.id + '/respond', { accept: true }); await openMemberPanel('friends'); }}>Accept</button>
                        <button className="ghost-btn" onClick={async () => { await api.post('/api/friends/' + item.id + '/respond', { accept: false }); await openMemberPanel('friends'); }}>Decline</button>
                      </div>
                    )}
                    {memberPanel === 'notifications' && !item.read && <span className="notification-unread-dot" aria-label="Unread notification"/>}
                  </article>
                )) : (
                  <div className="empty-state"><Bell size={26} /><h3>{memberPanel==='notifications'?'No notifications yet':'No connection requests yet'}</h3><p>{memberPanel==='notifications'?'You’re all caught up. New listings, community posts, group activity and new followers will appear here.':'Connection requests will appear here when members want to connect.'}</p></div>
                )}
              </div>
            </section>
          )}
          {!memberPanel && notice && (
            <div className="notice-inline" role="status">
              <span>{notice}</span>
              {confirmationEmail&&<button className="text-link" onClick={async()=>{try{await auth.resendConfirmation(confirmationEmail);setNotice('A new confirmation email has been sent to '+confirmationEmail+'. Check your inbox and spam folder.');setConfirmationEmail('');}catch(e:any){setNotice(e?.message||'Could not resend the confirmation email. Check Supabase Auth redirect URLs and email settings.');}}}>Resend confirmation email</button>}
            </div>
          )}
          {!memberPanel && active === 'Discover' && (
            <>
              <section className="hero">
                <div className="hero-copy">
                  <div className="eyebrow">
                    <span className="pulse" /> YOUR CITY. YOUR COMMUNITY.
                  </div>
                  <h1>
                    DISCOVER YOUR CITY.
                    <br />
                    <em>CONNECT ACROSS NIGERIA.</em>
                  </h1>
                  <p>
                    Meet the people behind local businesses, discover what's
                    happening in your city, and connect with communities
                    across Nigeria.
                  </p>
                  <div className="hero-buttons">
                    <button
                      className="primary-btn"
                      onClick={() => {
                        setActive('Marketplace');
                        setCategory('All');
                      }}
                    >
                      Explore marketplace <ArrowUpRight size={17} />
                    </button>
                    <button
                      className="ghost-btn"
                      onClick={() => {
                        setActive('Community');
                      }}
                    >
                      Join the conversation
                    </button>
                  </div>
                  <div className="hero-proof">
                    <div className="proof-avatars">
                      <span>U</span>
                      <span>F</span>
                      <span>C</span>
                      <span>+</span>
                    </div>
                    <span>
                      <b>Local first.</b> Community always.
                    </span>
                  </div>
                </div>
                <div className="hero-visual">
                  <div className="hero-image-main">
                    <img
                      src="https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=1100&q=90"
                      alt="Welcoming local restaurant atmosphere"
                    />
                    <div className="image-label">
                      <MapPin size={15} />
                      <span>
                        <b>Discover your city</b>
                        <small>Good things are closer than you think.</small>
                      </span>
                    </div>
                  </div>
                  <div className="floating-card">
                    <span className="float-icon">
                      <Store size={18} />
                    </span>
                    <button className="shop-local-link" onClick={()=>{setActive('Marketplace');setCategory('All');}}><b>Shop local</b><small>Browse products and services near you</small></button>
                    <span className="float-arrow"><ArrowUpRight size={15} /></span>
                  </div>
                  <div className="hero-sparkle">✳</div>
                </div>
              </section>
              <section className="section-block">
                <div className="section-heading">
                  <div>
                    <div className="eyebrow muted">
                      A LITTLE BIT OF EVERYTHING
                    </div>
                    <h2>What are you looking for?</h2>
                  </div>
                  <button
                    className="text-link"
                    onClick={() => {
                      setActive('Marketplace');
                      setCategory('All');
                    }}
                  >
                    View everything <ChevronRight size={16} />
                  </button>
                </div>
                <div className="category-grid">
                  {categories
                    .filter(c => c.name !== 'All')
                    .map(c => (
                      <button
                        className="category-card"
                        key={c.name}
                        onClick={() => {
                          setCategory(c.name);
                          setActive('Marketplace');
                        }}
                      >
                        <span className={'category-icon ' + c.color}>
                          <c.icon size={22} />
                        </span>
                        <b>{c.name}</b>
                        <span>
                          Explore {c.name.toLowerCase()}{' '}
                          <ArrowUpRight size={14} />
                        </span>
                      </button>
                    ))}
                </div>
              </section>
              <section className="section-block explore-city-section">
                <div className="section-heading">
                  <div>
                    <div className="eyebrow muted">MORE AROUND YOUR CITY</div>
                    <h2>Explore your city</h2>
                    <p className="section-subtitle">Find people, join conversations and discover local offers.</p>
                  </div>
                </div>
                <div className="category-grid explore-city-grid">
                  <button className="category-card" onClick={()=>{setPeopleQuery('');setActive('Search');void api.get('/api/people').then(r=>setPeople(shuffleList(r.data?.items||[]))).catch(()=>setNotice('Could not load members. Please try again.'));}}>
                    <span className="category-icon blue"><Users size={22}/></span><b>People</b><span>Follow members and add friends <ArrowUpRight size={14}/></span>
                  </button>
                  <button className="category-card" onClick={()=>setActive('Community')}>
                    <span className="category-icon rose"><MessageCircle size={22}/></span><b>Community board</b><span>See what people are saying <ArrowUpRight size={14}/></span>
                  </button>
                </div>
              </section>
              <section className="section-block">
                <div className="section-heading">
                  <div>
                    <div className="eyebrow muted">HANDPICKED FOR YOU</div>
                    <h2>Discover local favourites</h2>
                  </div>
                  <button
                    className="text-link"
                    onClick={() => setActive('Marketplace')}
                  >
                    Browse marketplace <ChevronRight size={16} />
                  </button>
                </div>
                <ListingGrid
                                    onMarkSold={markListingSold}
                  items={listings.slice(0, 4)}
                  onOpen={setSelectedListing}
                  onContact={contactSeller}
                  currentUserId={user?.userId||user?.id}
                  isAdmin={isAdmin}
                  onDelete={deleteListing}
                  onOpenSeller={id=>void openPublicProfile(id)}
                />
                <button className="text-link see-more-marketplace" onClick={()=>setActive('Marketplace')}>See more marketplace listings <ChevronRight size={16}/></button>
              </section>
            </>
          )}
          {!memberPanel && active === 'Search' && <section className="search-page"><div className="page-title"><div><h1>Fapreski</h1></div></div><form className="search-page-form" onSubmit={e=>{e.preventDefault();void searchPeople();}}><Search size={20}/><input value={peopleQuery} onChange={e=>setPeopleQuery(e.target.value)} placeholder="Search Fapreski"/></form><div className="search-results-list">{people.filter((person:any)=>person.id!==(user?.userId||user?.id)).map((person:any)=><article className="search-person-card" key={person.id}>{person.avatar_url?<img src={person.avatar_url} alt=""/>:<span className="avatar">{(person.display_name||person.username||'M').slice(0,1).toUpperCase()}</span>}<div><b>{person.display_name||person.full_name||person.username} {person.is_verified&&<BadgeCheck size={15} className={(person.id === PLATFORM_ADMIN_USER_ID ? 'admin-verified-badge' : 'verified-badge')}/>}</b><small>@{person.username||'member'}</small><p>{person.bio||person.city||'Fapreski member'}</p><div className="people-card-actions"><button className="primary-btn" onClick={()=>void openPublicProfile(person.id)}>View profile</button><button className="ghost-btn" onClick={()=>void togglePersonFollow(person)}>{person.is_following?'Following · Unfollow':'Follow'}</button></div></div></article>)}{people.length===0&&<div className="empty-state"><Search size={28}/><h3>{peopleQuery?'No members found':'No members yet'}</h3><p>{peopleQuery?'Try a different name or username.':'New members will appear here when they create accounts.'}</p></div>}</div></section>}
          {!memberPanel && active === 'Businesses' && (
            <section className="business-directory-page">
              <div className="page-title">
                <div><div className="eyebrow muted">DISCOVER YOUR CITY</div><h1>Local businesses & services</h1><p>Explore real businesses and vendors on Fapreski.</p></div>
                <button className="primary-btn" onClick={()=>{if(requireMember('list a business or item')){if(kycApproved)openListingComposer();else{setKycGateAction('a business listing');setShowKycGate(true);}}}}><Plus size={16}/> List your business</button>
              </div>
              {businesses.length>0?<div className="business-directory-grid">{businesses.map((business:any)=><article className="business-directory-card" key={business.id}>
                <div className="business-directory-image">{business.cover_image_url||business.latest_listing_image?<img src={business.cover_image_url||business.latest_listing_image} alt={business.business_name}/>:<span><Store size={28}/></span>}<small>{business.category||'Local business'}</small></div>
                <div className="business-directory-body"><div className="business-directory-title"><h3>{business.business_name||business.owner_name}</h3>{business.is_verified?<BadgeCheck size={17} className={(business.owner_id === PLATFORM_ADMIN_USER_ID ? 'admin-verified-badge' : 'verified-badge')} aria-label="Verified business"/>:<span className="not-verified-badge">Not Verified</span>}</div>
                  <p>{business.description||'A local business on Fapreski.'}</p><div className="business-directory-meta"><MapPin size={14}/>{business.area||business.address||'Location not provided'}</div><div className="business-directory-meta"><ShoppingBag size={14}/>{business.listing_count||0} active listings</div>
                  <div className="business-directory-actions"><button className="ghost-btn" onClick={()=>void openPublicProfile(business.owner_id)}>View profile</button><button className="primary-btn" onClick={()=>{setMarketplaceQuery(business.business_name||'');setCategory('All');setActive('Marketplace');}}>View listings</button></div>
                </div>
              </article>)}</div>:<div className="empty-state"><Store size={30}/><h3>Local businesses are joining</h3><p>As members create seller profiles, their real businesses will appear here. No demo businesses are shown.</p><button className="primary-btn" onClick={()=>{if(requireMember('list a business or item')){if(kycApproved)openListingComposer();else{setKycGateAction('a business listing');setShowKycGate(true);}}}}>List the first business</button></div>}
            </section>
          )}
          {!memberPanel && active === 'KYC' && (
            <section className="kyc-page"><div className="page-title"><div><div className="eyebrow muted">TRUST & SAFETY</div><h1>Identity verification (KYC)</h1><p>Verify your identity to publish marketplace listings, jobs, and opportunities on our platform.</p></div></div>{!user?<div className="empty-state"><ShieldCheck size={30}/><h3>Sign in to complete KYC</h3><p>Your identity documents are private and visible only to you and the admin reviewing your request.</p><button className="primary-btn" onClick={()=>setShowAuth(true)}>Sign in</button></div>:kycLoading?<div className="empty-state">Loading your KYC status…</div>:kycSubmission?.status==='approved'?<div className="kyc-status-card kyc-approved"><BadgeCheck size={32}/><h2>KYC passed</h2><p>Your identity has been approved. You can now publish marketplace listings.</p><small>Approved {kycSubmission.reviewed_at?new Date(kycSubmission.reviewed_at).toLocaleDateString():'successfully'}</small></div>:kycSubmission?.status==='pending'?<div className="kyc-status-card"><ShieldCheck size={30}/><h2>KYC submitted</h2><p>Your documents have been submitted and is awaiting review. You will receive a notification soon.</p><small>Submitted {new Date(kycSubmission.created_at).toLocaleString()}</small></div>:<div className="kyc-form-card"><div className="kyc-privacy-note"><ShieldCheck size={20}/><div><b>Your documents are private</b><p>Your NIN and photos are stored in a private bucket and are not shown on your public profile.</p></div></div>{kycSubmission?.status==='rejected'&&<div className="kyc-rejected-note"><b>KYC needs an update</b><p>{kycSubmission.admin_note||'Please review your details and submit again.'}</p></div>}<div className="kyc-form-grid">{([['first_name','First name'],['last_name','Last name'],['phone_number','Phone number'],['business_name','Business name'],['address','Residential/business address'],['location','Location in Nigeria']] as any[]).map(([key,label])=><label key={key}>{label}<input value={(kycForm as any)[key]} onChange={e=>setKycForm(v=>({...v,[key]:e.target.value}))} required placeholder={key==='location'?'e.g. Ikeja, Lagos State':''}/></label>)}<label>Date of birth<input type="date" value={kycForm.date_of_birth} onChange={e=>setKycForm(v=>({...v,date_of_birth:e.target.value}))} required max={new Date().toISOString().slice(0,10)}/></label><label>NIN (11 digits)<input inputMode="numeric" autoComplete="off" maxLength={11} value={kycForm.nin} onChange={e=>setKycForm(v=>({...v,nin:e.target.value.replace(/\D/g,'').slice(0,11)}))} required placeholder="Enter your 11-digit NIN"/></label><label>Face photo (for identity review)<input type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>setFacePhotoFile(e.target.files?.[0]||null)}/><small>Use a well-lit, clear photo of your face · JPG/PNG/WEBP, max 5 MB.</small>{facePhotoFile&&<small>{facePhotoFile.name}</small>}</label></div><button className="primary-btn full-btn" disabled={kycBusy} onClick={()=>void submitKyc()}>{kycBusy?'Submitting securely…':'Submit KYC for review'} <ArrowUpRight size={16}/></button></div>}</section>
          )}
          {!memberPanel && active === 'Marketplace' && (
            <section className="marketplace-fullscreen">
              <header className="marketplace-fullscreen-header">
                <button className="primary-btn marketplace-create-button" onClick={() => {
                  if (!requireMember('publish a listing')) return;
                  if (kycApproved) openListingComposer();
                  else { setKycGateAction('a marketplace listing'); setShowKycGate(true); }
                }}><Plus size={17}/> Create Listing</button>
              </header>
              <div className="marketplace-location-panel">
                <div className="marketplace-location-current">
                  <MapPin size={18}/>
                  <div><small>{marketplaceLocationMode==='nationwide'?'Browsing across':'Showing listings near'}</small><strong>{marketplaceLocationMode==='nationwide'?'All Nigeria':marketplaceLocationMode==='custom'?[marketplaceCity,marketplaceState].filter(Boolean).join(', '):[cityFromLocation(String(user?.city||user?.location||'Calabar'))||'Calabar',String(user?.state||inferNigeriaState(user?.location||user?.city||'')||'Cross River')].join(', ')}</strong></div>
                </div>
                <div className="marketplace-location-actions">
                  {marketplaceLocationMode==='custom' ? <button type="button" className="ghost-btn" onClick={()=>{setMarketplaceLocationMode('local');setShowMarketplaceLocationEditor(false);}}>Use my location</button> : <button type="button" className="ghost-btn" onClick={()=>setShowMarketplaceLocationEditor(value=>!value)}>{showMarketplaceLocationEditor?'Close location selector':'Change location'}</button>}
                  {marketplaceLocationMode!=='nationwide' ? <button type="button" className="marketplace-nationwide-link" onClick={()=>{setMarketplaceLocationMode('nationwide');setShowMarketplaceLocationEditor(false);}}>All Nigeria <ArrowUpRight size={15}/></button> : <button type="button" className="marketplace-nationwide-link" onClick={()=>setMarketplaceLocationMode('local')}>Back to my location</button>}
                </div>
                {showMarketplaceLocationEditor&&<div className="marketplace-location-editor">
                  <label>State<select value={marketplaceState} onChange={e=>setMarketplaceState(e.target.value)}>{NIGERIAN_STATES.map(state=><option key={state} value={state}>{state==='FCT'?'Abuja (FCT)':state}</option>)}</select></label>
                  <label>City / LGA / Area<input value={marketplaceCity} onChange={e=>setMarketplaceCity(e.target.value)} placeholder="e.g. Calabar, Ikeja, Wuse"/></label>
                  <button className="primary-btn" onClick={()=>{setMarketplaceLocationMode('custom');setShowMarketplaceLocationEditor(false);}}>Apply location</button>
                </div>}
              </div>
              
              <form className="marketplace-search-form" onSubmit={e=>{e.preventDefault();void searchMarketplace();}}>
                <Search size={19}/><input value={marketplaceQuery} onChange={e=>{setMarketplaceQuery(e.target.value);if(!e.target.value.trim())setMarketplacePeople([]);}} placeholder="Search products, pets, food, services or sellers…" aria-label="Search marketplace products and vendors"/>
              </form>
              {marketplacePeople.length>0 && marketplaceQuery.trim() && <section className="marketplace-seller-results"><div><h3>Matching people & business profiles</h3><p>Open a seller profile to see their available listings.</p></div><div className="marketplace-seller-list">{marketplacePeople.filter((person:any)=>((person.display_name||'')+' '+(person.full_name||'')+' '+(person.username||'')).toLowerCase().includes(marketplaceQuery.trim().toLowerCase())).slice(0,8).map((person:any)=><button className="marketplace-seller-result" key={person.id} onClick={()=>void openPublicProfile(person.id,person)}>{person.avatar_url?<img src={person.avatar_url} alt=""/>:<span className="avatar">{(person.display_name||person.username||'M').slice(0,1).toUpperCase()}</span>}<span><b>{person.display_name||person.full_name||person.username||'Marketplace seller'}</b><small>@{person.username||'member'} · View profile</small></span><ChevronRight size={16}/></button>)}</div></section>}
              <div className="filter-row marketplace-category-row">
                {categories.map(c => <button key={c.name} className={'filter-chip '+(category===c.name?'chosen':'')} onClick={()=>setCategory(c.name)}>{c.name}</button>)}
                
              </div>
              {filteredMarketplace.length ? <ListingGrid discovery onMarkSold={markListingSold} items={filteredMarketplace} onOpen={setSelectedListing} onContact={contactSeller} currentUserId={user?.userId||user?.id} isAdmin={isAdmin} onDelete={deleteListing} onOpenSeller={id=>void openPublicProfile(id)}/> : (
                <div className="empty-state marketplace-empty-state">
                  <MapPin size={30}/>
                  <h3>{marketplaceLocationMode==='nationwide'?'No matching listings yet':'No matches yet in your location'}</h3>
                  <p>{marketplaceLocationMode==='nationwide'?'There are no listings matching this search across Nigeria yet. Try another search or category.':'We could not find a matching listing in this location. You can check listings from other locations across Nigeria.'}</p>
                  {marketplaceLocationMode!=='nationwide'&&<button className="primary-btn" onClick={()=>setMarketplaceLocationMode('nationwide')}>Switch to available locations <ArrowUpRight size={16}/></button>}
                  <button className="ghost-btn" onClick={()=>{setMarketplaceQuery('');setCategory('All');}}>Clear search and filters</button>
                </div>
              )}
            </section>
          )}
          {!memberPanel && active === 'Groups' && (
            <>
              {!selectedGroup && <div className="page-title">
                <div>
                  <div className="eyebrow muted">FIND YOUR PEOPLE</div>
                  <h1>Community groups</h1>
                  <p>
                    Shared interests. Local knowledge. Stronger connections.
                  </p>
                </div>
                <button
                  className="primary-btn"
                  onClick={() => { if(requireMember('Sign in to create a group.')) setShowGroupForm(true); }}
                >
                  <Plus size={17} /> Create a group
                </button>
              </div>}
              {!selectedGroup && <label className="group-search-field"><Search size={18}/><input value={groupSearchQuery} onChange={e=>setGroupSearchQuery(e.target.value)} placeholder="Search groups by name or topic…" aria-label="Search groups"/></label>}
              {!selectedGroup && (groups.filter((g:any)=>((g.name||'')+' '+(g.description||'')+' '+(g.category||'')).toLowerCase().includes(groupSearchQuery.toLowerCase())).length===0 ? <div className="empty-state"><Users size={28}/><h3>{groupSearchQuery?'No matching groups':'No groups yet'}</h3><p>{groupSearchQuery?'Try another group name or topic.':'Create the first community group.'}</p><button className="primary-btn" onClick={()=>{if(requireMember('Sign in to create a group.'))setShowGroupForm(true);}}>Create a group</button></div> : <div className="group-grid">
                {groups.filter((g:any)=>((g.name||'')+' '+(g.description||'')+' '+(g.category||'')).toLowerCase().includes(groupSearchQuery.toLowerCase())).map((g, i) => (
                  <article className="group-card" key={g.id} onClick={()=>void openGroup(g)} role="button" tabIndex={0} onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();void openGroup(g);}}}>
                    <div className={'group-art art-' + i}>
                      {g.avatar_url ? <img className="group-card-avatar" src={g.avatar_url} alt={g.name}/> : <Users size={28}/>}
                      <span>{g.category}</span>
                    </div>
                    <div className="group-card-body">
                      <h3>{g.name}</h3>
                      <p>{g.description}</p>
                      <div className="group-card-foot">
                        <span>
                          <Users size={15} />
                          {Number(g.members || 0).toLocaleString()} members
                        </span>
                        <button onClick={e => {e.stopPropagation();void openGroup(g);}}>
                          Open group <ChevronRight size={15} />
                        </button>
                      </div>
                    </div>
                  </article>
                ))}
              </div>)}
              {selectedGroup && <section className="group-detail-page">
                <button className="ghost-btn" onClick={()=>setSelectedGroup(null)}>← All groups</button>
                {selectedGroup.loading&&<div className="group-load-state">Opening {selectedGroup.name}…</div>}
                {selectedGroup.load_error&&<div className="group-load-error"><p>{selectedGroup.load_error}</p><button className="primary-btn" onClick={()=>void openGroup(selectedGroup)}>Retry opening group</button></div>}
                <div className="group-profile-hero">{selectedGroup.avatar_url?<img src={selectedGroup.avatar_url} alt="Group"/>:<div className="group-avatar-fallback"><Users size={34}/></div>}<div><h1>{selectedGroup.name}</h1><p>{selectedGroup.description||'A community space for local members.'}</p><small>{selectedGroup.members||0} members</small></div>{selectedGroup.is_owner&&<label className="group-avatar-change">Change group photo<input type="file" accept="image/*" onChange={async e=>{const f=e.target.files?.[0];if(f)try{const avatar_url=await uploadImage(f);await api.post('/api/groups/'+selectedGroup.id+'/update',{avatar_url,description:selectedGroup.description});await openGroup(selectedGroup);setNotice('Group photo updated.');}catch(err:any){setNotice(err?.message||'Could not update group photo.');}}}/></label>}</div>
                {(selectedGroup.is_owner||isAdmin)&&<button className="danger-outline-btn group-delete-button" onClick={()=>void deleteGroup(selectedGroup)}>Delete group</button>}
                {!selectedGroup.is_member&&!selectedGroup.is_owner&&<button className="primary-btn" onClick={()=>void joinGroup(selectedGroup)}>Join group</button>}
                {!(selectedGroup.is_member||selectedGroup.is_owner)&&<p className="muted">Join this group to publish posts, photos and polls.</p>}
                {(selectedGroup.polls||[]).length>0&&<section className="group-polls-list"><h3>Group polls</h3>{(selectedGroup.polls||[]).map((poll:any)=><article className="group-poll-card" key={poll.id}><span className="eyebrow muted">POLL · {poll.total_votes||0} vote(s)</span><h3>{poll.question}</h3><div className="group-poll-options">{(poll.options||[]).map((option:string,index:number)=>{const count=Number(poll.vote_counts?.[index]||0);const total=Number(poll.total_votes||0);const percent=total?Math.round(count*100/total):0;return <button key={index} className={'group-poll-option '+(poll.my_vote===index?'selected':'')} onClick={()=>void voteGroupPoll(poll,index)}><span>{option}</span><span>{count} · {percent}%</span><i style={{width:percent+'%'}}/></button>;})}</div><small>{poll.my_vote===undefined?'Tap an option to vote':`You voted: ${(poll.options||[])[poll.my_vote]||''}`}</small></article>)}</section>}
                <div className="group-post-list">{[...(selectedGroup.posts||[])].sort((a:any,b:any)=>Number(!!b.pinned_at)-Number(!!a.pinned_at)).map((gp:any)=><article id={'group-post-'+gp.id} className={'feed-card group-post-card '+(gp.pinned_at?'feed-card-pinned':'')} key={gp.id}>{gp.pinned_at&&<span className="post-pin-indicator" aria-label="Pinned post" title="Pinned post"><Pin size={17}/></span>}<button className="feed-avatar feed-avatar-button" onClick={()=>void openPublicProfile(gp.author_id)}>{gp.avatar_url?<img src={gp.avatar_url} alt=""/>:(gp.author||'M').slice(0,1)}</button><div><button className="post-author-link" onClick={()=>void openPublicProfile(gp.author_id)}>{gp.author} {gp.is_verified&&<BadgeCheck size={15} className={(gp.author_id === PLATFORM_ADMIN_USER_ID ? 'admin-verified-badge' : 'verified-badge')}/>}</button><small>{new Date(gp.created_at).toLocaleString()}</small><p>{gp.text}</p>{gp.image_url&&<img className="post-photo" src={gp.image_url} alt="Group post"/>}<div className="post-actions"><button className={'text-link '+(gp.liked_by_me?'liked-action':'')} onClick={()=>void toggleGroupPostLike(gp)}><Heart size={16} fill={gp.liked_by_me?'currentColor':'none'}/> {gp.liked_by_me?'Liked':'Like'} <span>{gp.like_count||0}</span></button><button className="text-link" onClick={()=>{setReportTarget({type:'group_post',id:gp.id,label:'group post'});setReportText('');}}>Report</button>{(user?.email||'').toLowerCase()==='princewillobongha@gmail.com'&&<button className="text-link" onClick={async()=>{try{const z=await api.post('/api/groups/'+selectedGroup.id+'/posts/'+gp.id+'/pin',{});await openGroup(selectedGroup);setNotice(z.data?.pinned?'Group post pinned.':'Group post unpinned.');}catch(e:any){setNotice(e?.message||'Could not pin group post.');}}}>{gp.pinned_at?'Unpin':'Pin post'}</button>}{(((user?.email||'').toLowerCase()==='princewillobongha@gmail.com')||selectedGroup.is_owner||gp.author_id===user?.userId||gp.author_id===user?.id)&&<button className="text-link danger-link" onClick={()=>void deleteGroupPost(gp)}>Delete post</button>}</div></div></article>)}{!(selectedGroup.posts||[]).length&&<div className="empty-state"><Users size={25}/><h3>No posts yet</h3><p>Be the first to post in this group.</p></div>}</div>
                {showGroupActionMenu&&(selectedGroup.is_member||selectedGroup.is_owner)&&<div className="group-action-menu" role="menu" aria-label="Choose what to share"><button role="menuitem" onClick={()=>{setShowGroupActionMenu(false);setGroupPostText('');setGroupPostImage(null);setShowGroupComposer(true);}}>Post <MessageCircle size={17}/></button><button role="menuitem" onClick={()=>{setShowGroupActionMenu(false);setPollQuestion('');setPollOptions(['','']);setShowPollForm(true);}}>Poll <Users size={17}/></button><button role="menuitem" onClick={()=>{setShowGroupActionMenu(false);setGroupPostText('');setGroupPostImage(null);setShowGroupComposer(true);}}>Photo <Plus size={17}/></button></div>}
                {(selectedGroup.is_member||selectedGroup.is_owner)&&<button className="group-floating-plus" aria-label="Create a post, poll or photo" onClick={()=>setShowGroupActionMenu(v=>!v)}><Plus size={25}/></button>}
                {selectedGroup.is_owner&&<div className="group-members-panel"><h3>Manage members</h3>{(selectedGroup.member_list||[]).map((m:any)=><div className="group-member-row" key={m.user_id}><button className="post-author-link" onClick={()=>void openPublicProfile(m.user_id)}>{m.profile?.display_name||m.profile?.username||'Member'} {m.role==='owner'?'· Admin':''}</button>{m.user_id!==user?.userId&&m.user_id!==user?.id&&<button className="text-link danger-link" onClick={()=>void removeGroupMember(m)}>Remove</button>}</div>)}</div>}
              </section>}
            </>
          )}
          {!memberPanel && active === 'Community' && (directPostLoading ? (
            <section className="community-x-feed" aria-live="polite" aria-busy="true">
              <div className="empty-state"><p>Opening shared post…</p></div>
            </section>
          ) : (
            <section className="community-x-feed" onTouchStart={e=>{communityTouchStartX.current=e.touches[0]?.clientX??null;}} onTouchEnd={e=>{const x=communityTouchStartX.current;communityTouchStartX.current=null;if(x===null)return;const dx=e.changedTouches[0].clientX-x;if(Math.abs(dx)<65)return;if(dx>0&&communityFeedTab==='following')setCommunityFeedTab('for-you');if(dx<0&&communityFeedTab==='for-you')setCommunityFeedTab('following');}}>
              <header className="community-x-header">
                <div className="community-x-tabs" role="tablist" aria-label="Community feed">
                  <button role="tab" aria-selected={communityFeedTab==='for-you'} className={communityFeedTab==='for-you'?'active':''} onClick={()=>setCommunityFeedTab('for-you')}>For you</button>
                  <button role="tab" aria-selected={communityFeedTab==='following'} className={communityFeedTab==='following'?'active':''} onClick={()=>setCommunityFeedTab('following')}>Following</button>
                </div>
              </header>
              <div className="feed-list community-x-feed-list">
                {(communityFeedTab==='for-you'?rankedCommunityPosts:followingCommunityPosts).length ? (communityFeedTab==='for-you'?rankedCommunityPosts:followingCommunityPosts).map(p => (
                  <article className={'feed-card community-x-post '+(p.pinned_at?'feed-card-pinned':'')} key={p.id} onClick={e=>{if(!(e.target as HTMLElement).closest('button,input,form,a'))void openPost(p);}} tabIndex={0}>
                    <button className="feed-avatar feed-avatar-button" aria-label={'View '+(p.author||'member')+' profile'} onClick={()=>p.author_id&&void openPublicProfile(p.author_id)}>{p.avatar_url?<img src={p.avatar_url} alt=""/>:(p.author||'C').slice(0,1).toUpperCase()}</button>
                    <div className="community-x-post-content">
                      <div className="community-x-post-meta"><button className="post-author-link" onClick={()=>p.author_id&&void openPublicProfile(p.author_id)}>{p.author||'Community member'} {p.is_verified&&<BadgeCheck size={16} className={(p.author_id===PLATFORM_ADMIN_USER_ID?'admin-verified-badge':'verified-badge')}/>}</button><small>@{p.username||'member'} · {p.created_at?new Date(p.created_at).toLocaleDateString():'Just now'}</small></div>
                      <p className="post-open-text" onClick={()=>void openPost(p)}>{renderPostText(p.text)}</p>
                      {p.image_url&&<img className="post-photo post-open-image" onClick={e=>{e.stopPropagation();setImagePreview({src:p.image_url,alt:"Community post photo"});}} src={p.image_url} alt="Community post"/>}
                      <div className="post-actions"><button className={'text-link '+(p.liked_by_me?'liked-action':'')} onClick={()=>void toggleLike(p)}><Heart size={16} fill={p.liked_by_me?'currentColor':'none'}/> {p.like_count||0}</button>{p.comments_enabled&&<button className="text-link" onClick={()=>void openPost(p)}><MessageCircle size={15}/> {p.comment_count||0}</button>}<button type="button" className="text-link post-share-action" onClick={()=>void shareCommunityPost(p)} aria-label="Share post" title="Share post"><Share2 size={16}/> Share</button><button className="text-link" onClick={()=>{if(requireMember('report posts')){setReportTarget({type:'community_post',id:p.id,label:'community post'});setReportText('');}}}><ShieldCheck size={15}/></button>{(user?.email||'').toLowerCase()==='princewillobongha@gmail.com'&&<button className="text-link" onClick={async()=>{try{const z=await api.post('/api/posts/'+p.id+'/pin',{});setPosts(v=>v.map(x=>x.id===p.id?({...x,pinned_at:z.data?.pinned?new Date().toISOString():null}):x));}catch(e:any){setNotice(e?.message||'Could not pin post.');}}}>{p.pinned_at?'Unpin':'Pin'}</button>}{(p.author_id===user?.userId||p.author_id===user?.id||isAdmin)&&<button className="text-link danger-link" onClick={()=>void deletePost(p)}>Delete</button>}</div>
                    </div>
                  </article>
                )) : <div className="empty-state community-x-empty"><MessageCircle size={28}/><h3>{communityFeedTab==='following'?'Your Following feed is empty':'No posts yet'}</h3><p>{communityFeedTab==='following'?'Posts from people you follow will appear here. Follow members to see their updates.':'Be the first to share something with the FAPRESKI community.'}</p>{communityFeedTab==='for-you'&&<button className="primary-btn" onClick={()=>{if(requireMember('post to the community'))setShowPostForm(true);}}>Write a post</button>}</div>}
              </div>
              <button className={'community-post-fab '+(showCommunityPostButton?'is-visible':'is-hidden')} aria-label="Create a post" onClick={()=>{if(requireMember('post to the community'))setShowPostForm(true);}}><Plus size={25}/></button>
            </section>
          ))}
          {!memberPanel && active === 'Chats' && <Chats userId={user?.userId||user?.id} productEnquiry={productEnquiry} openConversationId={openConversationId} onConversationOpened={() => setOpenConversationId('')} onProductEnquiryHandled={() => setProductEnquiry(null)} onNotice={setNotice} onSignIn={() => setShowAuth(true)} onOpenProfile={id => void openPublicProfile(id)} onUnreadChats={setUnreadChats} />}
          {!memberPanel && active === 'Enquiries' && <VendorEnquiries userId={user?.userId||user?.id} onNotice={setNotice} onOpenConversation={id => {setOpenConversationId(id);setActive('Chats');}} />}
          {!memberPanel && active === 'Careers' && <Careers userId={user?.userId||user?.id} isAdmin={isAdmin} kycStatus={kycSubmission?.status} onSignIn={()=>setShowAuth(true)} onOpenKyc={()=>{setActive('KYC');setMenuOpen(false);}} onContact={post=>{setProductEnquiry({id:'career-'+post.id,title:post.title,price:post.post_type==='job'?'Job opportunity':'Career opportunity',vendor_owner_id:post.publisher_id,contextType:post.post_type} as any);setActive('Chats');}} />}
        </main>
        <aside className="rightbar">
          <div className="welcome-card">
            <div className="welcome-top">
              <span className="welcome-sun">✳</span>
              <span className="eyebrow">WELCOME TO THE CITY</span>
            </div>
            <h3>
              Your city is stronger
              <br />
              when we're connected.
            </h3>
            <p>Discover people, places and opportunities right around you.</p>
            <button
              onClick={() => {
                if (!user) setShowAuth(true);
                else setActive('Community');
              }}
            >
              {user ? 'Explore your community' : 'Join the community'}{' '}
              <ArrowUpRight size={15} />
            </button>
          </div>
          <div className="right-section">
            <div className="right-heading">
              <h3>Community pulse</h3>
              <span className="live-dot">LIVE</span>
            </div>
            <div className="pulse-row">
              <span className="pulse-mark pm-green">
                <Store size={16} />
              </span>
              <span>
                <b>Support local businesses</b>
                <small>Discover independent sellers</small>
              </span>
            </div>
            <div className="pulse-row">
              <span className="pulse-mark pm-orange">
                <BriefcaseBusiness size={16} />
              </span>
              <span>
                <b>Stay opportunity-ready</b>
                <small>Explore jobs and local services</small>
              </span>
            </div>
          </div>
          <div className="safety-card">
            <ShieldCheck size={20} />
            <div>
              <b>Connect thoughtfully</b>
              <p>
                Meet in public places, verify sellers, and never share passwords
                or payment codes.
              </p>
              <button
                onClick={() =>
                  setNotice(
                    'Safety tip: verify listings, meet safely, and never send passwords or one-time codes.'
                  )
                }
              >
                Safety tips <ChevronRight size={14} />
              </button>
            </div>
          </div>
        </aside>
      </div>
      <nav className="mobile-bottom">
        {[
          { n: 'Discover', label: 'Home', i: Sparkles },
          { n: 'Community', label: 'Community', i: UsersRound },
          { n: 'Marketplace', label: 'Market', i: ShoppingBag },
          { n: 'Notifications', label: 'Notifications', i: Bell },
          { n: 'Chats', label: 'Chats', i: Send },
        ].map(({ n, label, i: Icon }) => (
          <button
            key={n}
            className={active === n ? 'selected' : ''}
            onClick={() => { if(n==='Notifications'){void openMemberPanel('notifications');return;} setActive(n); }}
          >
            <Icon size={20} />
            <span>{label}</span>
          </button>
        ))}
      </nav>
      {showAbout && (
        <main className="about-fullscreen" aria-label="About Fapreski">
          <header className="about-fullscreen-header">
            <button type="button" className="about-back-button" onClick={() => setShowAbout(false)}><X size={18}/><span>Back to platform</span></button>
            <span className="about-brand">FAPRESKI</span>
          </header>
          <section className="about-hero">
            <div className="about-hero-copy">
              <span className="about-kicker">ABOUT US <i /></span>
              <h1>Connecting people.<br/><em>Empowering communities.</em><br/>Growing businesses.</h1>
              <p>One platform for discovering what matters in your city and connecting with opportunities across Nigeria.</p>
            </div>
            <div className="about-hero-art" aria-hidden="true">
              <div className="about-orbit about-orbit-one"/><div className="about-orbit about-orbit-two"/>
              <div className="about-art-center"><Users size={48}/><span>CONNECTED</span></div>
              <span className="about-art-tag about-art-tag-one"><Store size={15}/> Local businesses</span>
              <span className="about-art-tag about-art-tag-two"><Users size={15}/> Communities</span>
              <span className="about-art-tag about-art-tag-three"><BriefcaseBusiness size={15}/> Opportunities</span>
            </div>
          </section>
          <section className="about-intro-section">
            <div><span className="about-section-label">WHO WE ARE</span><h2>A place to discover, connect and grow.</h2></div>
            <div className="about-intro-copy"><p>Fapreski is a community and marketplace platform that brings individuals, businesses, entrepreneurs and service providers together.</p><p>Discover products and services near you, explore jobs and opportunities, meet people in your city, and take part in conversations with communities across Nigeria.</p></div>
          </section>
          <section className="about-pillars-section">
            <div className="about-section-heading"><span className="about-section-label">WHAT YOU CAN DO HERE</span><h2>More ways to move forward.</h2></div>
            <div className="about-pillar-grid">
              <article className="about-pillar-card"><span className="about-pillar-icon"><ShoppingBag size={22}/></span><h3>Discover products & services</h3><p>Explore marketplace listings from people and businesses near you or anywhere in Nigeria.</p></article>
              <article className="about-pillar-card"><span className="about-pillar-icon"><Users size={22}/></span><h3>Connect with people</h3><p>Meet people in your city, follow conversations and take part in community groups.</p></article>
              <article className="about-pillar-card"><span className="about-pillar-icon"><BriefcaseBusiness size={22}/></span><h3>Find opportunities</h3><p>Explore jobs and opportunities and connect with the people sharing them.</p></article>
              <article className="about-pillar-card"><span className="about-pillar-icon"><Store size={22}/></span><h3>Grow local visibility</h3><p>Give businesses and service providers a place to showcase what they offer.</p></article>
            </div>
          </section>
          <section className="about-mission-section"><span className="about-section-label">OUR MISSION</span><h2>Make everyday discovery, commerce and community connections easier and more accessible.</h2><p>Built around your city. Connected across Nigeria.</p><button type="button" className="about-explore-button" onClick={() => setShowAbout(false)}>Explore the platform <ArrowUpRight size={17}/></button></section>
          <footer className="about-page-footer"><span>© 2026 Fapreski</span><span>Built for local discovery across Nigeria.</span></footer>
        </main>
      )}
      {showTerms && <TermsOfService onBack={() => setShowTerms(false)} />}
      {showAuth && (
        <div className="modal-backdrop" onClick={() => setShowAuth(false)}>
          <div className="modal auth-modal" onClick={e => e.stopPropagation()}>
            <button className="modal-close" onClick={() => setShowAuth(false)}>
              <X size={18} />
            </button>
            <div className="modal-wordmark" aria-label="Fapreski">Fapreski</div>
            <span className="eyebrow muted">WELCOME TO YOUR CITY</span>
            <h2>Come on in.</h2>
            <p>
              Sign in to save favourites, publish listings, join groups and
              connect with the community.
            </p>
            {authFeedback && <div className="auth-feedback" role="alert" aria-live="assertive">{authFeedback}</div>}
            <form className="auth-form" onSubmit={e => { e.preventDefault(); void signIn(); }}>
              <label>Email address<input type="email" autoComplete="email" required value={authEmail} onChange={e=>{setAuthEmail(e.target.value);setAuthFeedback('');}} placeholder="you@example.com" /></label>
              <label>Password<div className="password-input-wrap"><input type={authPasswordVisible?'text':'password'} autoComplete={authMode==='signup'?'new-password':'current-password'} minLength={6} required value={authPassword} onChange={e=>setAuthPassword(e.target.value)} placeholder="At least 6 characters" /><button type="button" className="password-visibility-toggle" onClick={()=>setAuthPasswordVisible(v=>!v)} aria-label={authPasswordVisible?'Hide password':'Show password'} title={authPasswordVisible?'Hide password':'Show password'}>{authPasswordVisible?<EyeOff size={18}/>:<Eye size={18}/>}</button></div></label>
              {authMode==='signup'&&<label>Confirm password<div className="password-input-wrap"><input type={authConfirmVisible?'text':'password'} autoComplete="new-password" minLength={6} required value={authConfirmPassword} onChange={e=>setAuthConfirmPassword(e.target.value)} placeholder="Enter the same password again" /><button type="button" className="password-visibility-toggle" onClick={()=>setAuthConfirmVisible(v=>!v)} aria-label={authConfirmVisible?'Hide confirmation password':'Show confirmation password'} title={authConfirmVisible?'Hide password':'Show password'}>{authConfirmVisible?<EyeOff size={18}/>:<Eye size={18}/>}</button></div></label>}
              {authMode==='signup'&&<div className="signup-terms-consent">
                <label className="signup-terms-check"><input type="checkbox" checked={signupTermsAccepted} onChange={e=>setSignupTermsAccepted(e.target.checked)} /> <span>I have read and agree to the <button type="button" className="inline-policy-link" onClick={()=>setShowTerms(true)}>Terms of Service</button>.</span></label>
              </div>}
              <button className="primary-btn full-btn" type="submit" disabled={busy || (authMode==='signup' && !signupTermsAccepted)}><LogIn size={17} /> {busy ? 'Please wait…' : authMode==='signup'?'Create account':'Sign in securely'}</button>
            </form>
            <small className="fine-print">{authMode==='signup'?'Create your free Fapreski account.':'Sign in to save favourites, publish listings and connect.'}</small>
            <button type="button" className="text-link auth-switch" onClick={()=>{setAuthMode(m=>m==='signin'?'signup':'signin');setSignupTermsAccepted(false);setAuthFeedback('');setAuthConfirmPassword('');setAuthPasswordVisible(false);setAuthConfirmVisible(false);}}>{authMode==='signup'?'Already have an account? Sign in':'New here? Create an account'}</button>
          </div>
        </div>
      )}
      {showPeople && createPortal(<div className="modal-backdrop people-search-backdrop" onClick={()=>setShowPeople(false)}><div className="modal form-modal people-search-panel" onClick={e=>e.stopPropagation()}><button className="modal-close" onClick={()=>setShowPeople(false)}><X size={18}/></button><h2>Find people</h2><form onSubmit={e=>{e.preventDefault();void searchPeople();}}><label>Search by username<input value={peopleQuery} onChange={e=>setPeopleQuery(e.target.value)} placeholder="Enter a username" required/></label><button className="primary-btn full-btn" type="submit">Search members</button></form><div className="member-list">{people.map((person:any)=><article className="member-item" key={person.id}>{person.avatar_url&&<button className="people-result-avatar-button" aria-label={'Open '+(person.display_name||person.username||'member')+' profile'} onClick={()=>{setShowPeople(false);void openPublicProfile(person.id,person);}}><img className="profile-preview" src={person.avatar_url} alt=""/></button>}<b>{person.display_name||person.username} {person.is_verified&&<BadgeCheck size={16} className={(person.id === PLATFORM_ADMIN_USER_ID ? 'admin-verified-badge' : 'verified-badge')}/>}</b><p>@{person.username}</p><button className="primary-btn" onClick={()=>{setShowPeople(false);void openPublicProfile(person.id,person);}}>View profile</button></article>)}</div></div></div>, document.body)}
      {showAdmin && <div className="modal-backdrop" onClick={()=>setShowAdmin(false)}><div className={"modal form-modal admin-dashboard-modal " + (adminSection !== 'home' ? 'admin-workspace-open' : '')} onClick={e=>e.stopPropagation()}><button className="modal-close" aria-label={adminSection==='home'?'Close admin dashboard':'Back to admin dashboard'} onClick={()=>{if(adminSection!=='home'){setAdminSection('home');setSelectedSupportUserId('');setAdminSupportMessages([]);}else setShowAdmin(false);}}><X size={18}/></button><div className="admin-dashboard-heading"><div><h2>{adminSection==='home'?'Admin dashboard':adminSection==='members'?'Membership management & verification':adminSection==='safety'?'Safety & moderation':adminSection==='marketplace'?'Marketplace insights':adminSection==='messages'?'Chats':adminSection==='kyc'?'KYC verification':adminSection==='careers'?'Careers management':'Announcements & community posts'}</h2>{adminSection!=='home'&&<p>Manage this area here without scrolling through the whole dashboard.</p>}</div></div>{adminSection!=='home'&&<button className="admin-page-back" onClick={()=>setAdminSection('home')}><ChevronRight size={16} style={{transform:'rotate(180deg)'}}/> Back to admin dashboard</button>}{adminSection==='home'&&<><div className="admin-stats-grid"><div className="admin-stat-card"><span>Members</span><strong>{adminStats.members}</strong><small>Registered accounts</small></div><div className="admin-stat-card"><span>Community posts</span><strong>{adminStats.communityPosts}</strong><small>Public feed</small></div><div className="admin-stat-card"><span>Group posts</span><strong>{adminStats.groupPosts}</strong><small>Group activity</small></div><div className="admin-stat-card"><span>Marketplace</span><strong>{adminStats.listings}</strong><small>Listings</small></div><div className="admin-stat-card"><span>Reports</span><strong>{adminReports.length}</strong><small>Active reports</small></div></div><section className="admin-capacity-panel"><div><span className="eyebrow muted">PLATFORM HEALTH</span><h3>Community size & capacity</h3><p>There is no single fixed member limit. Capacity depends on hosting, database and storage quotas, traffic, and query efficiency. Monitor provider usage before major growth.</p></div><div className="admin-capacity-metrics"><span><b>{adminStats.members}</b><small>Registered members</small></span><span><b>{adminStats.listings}</b><small>Marketplace listings</small></span><span><b>{adminReports.length}</b><small>Active reports</small></span></div></section><div className="admin-section-picker"><button className="admin-section-card" onClick={()=>setAdminSection('members')}><span className="admin-section-card-icon"><Users size={20}/></span><span><b>Membership management</b><small>Find members, apply posting restrictions, manage verification and blue badges.</small></span><ChevronRight size={17}/></button><button className="admin-section-card" onClick={()=>setAdminSection('safety')}><span className="admin-section-card-icon"><ShieldCheck size={20}/></span><span><b>Safety & moderation</b><small>Review reports, identify the reported person, and permanently delete reports.</small></span><ChevronRight size={17}/></button><button className="admin-section-card" onClick={()=>setAdminSection('marketplace')}><span className="admin-section-card-icon"><Store size={20}/></span><span><b>Marketplace insights</b><small>Review listings, seller names, categories and reported or suspicious items.</small></span><ChevronRight size={17}/></button><button className="admin-section-card" onClick={()=>setAdminSection('announcements')}><span className="admin-section-card-icon"><Send size={20}/></span><span><b>Announcements & posts</b><small>Send a message to everyone or publish a community post as admin.</small></span><ChevronRight size={17}/></button><button className="admin-section-card" onClick={async()=>{setAdminSection('messages');try{await loadAdminSupportThreads();}catch(e:any){setNotice(e?.message||'Could not load support conversations.');}}}><span className="admin-section-card-icon"><MessageCircle size={20}/></span><span><b>Chats</b><small>Private, one-to-one support conversations with members.</small></span><ChevronRight size={17}/></button><button className="admin-section-card" onClick={()=>void loadAdminKyc()}><span className="admin-section-card-icon"><ShieldCheck size={20}/></span><span><b>KYC review</b><small>Review identity details and private document photos, then approve or decline requests.</small></span><ChevronRight size={17}/></button><button className="admin-section-card" onClick={()=>setAdminSection('careers')}><span className="admin-section-card-icon"><BriefcaseBusiness size={20}/></span><span><b>Careers management</b><small>Review and approve every job and opportunity before public release.</small></span><ChevronRight size={17}/></button></div></>}{adminSection==='careers'&&<Careers userId={user?.userId||user?.id} isAdmin={isAdmin} kycStatus={kycSubmission?.status} onSignIn={()=>setShowAuth(true)} onOpenKyc={()=>{setShowAdmin(false);setActive('KYC');}} onContact={post=>{setShowAdmin(false);setProductEnquiry({id:'career-'+post.id,title:post.title,price:post.post_type==='job'?'Job opportunity':'Career opportunity',vendor_owner_id:post.publisher_id,contextType:post.post_type} as any);setActive('Chats');}} adminMode />}{adminSection==='announcements'&&<><section className="admin-announcements"><div className="admin-page-title"><div><h3>Send announcement to everyone</h3><p>Broadcast an update to registered members.</p></div></div><label>Announcement title<input value={announcementTitle} onChange={e=>setAnnouncementTitle(e.target.value)} maxLength={100} placeholder="e.g. New community update"/></label><label>Message for all members<textarea value={announcementMessage} onChange={e=>setAnnouncementMessage(e.target.value)} maxLength={2000} rows={4} placeholder="Write the update you want everyone to see."/></label><button className="primary-btn" disabled={announcementBusy||!announcementTitle.trim()||!announcementMessage.trim()} onClick={()=>void publishAnnouncement()}>{announcementBusy?'Sending…':'Send to everyone'} <Send size={16}/></button>{announcementHistory.length>0&&<div className="announcement-history"><b>Recent announcements</b>{announcementHistory.map((a:any)=><article className="member-item" key={a.id}><b>{a.title}</b><p>{a.message}</p><small>{a.created_at?new Date(a.created_at).toLocaleString():''}</small></article>)}</div>}</section><section className="admin-management-section"><h3>Publish a community post</h3><p>Post an update to the public Community feed using the admin account. You can tag a member with @username.</p><textarea data-mention-target="adminPost" rows={5} value={adminCommunityPostText} onChange={e=>{setAdminCommunityPostText(e.target.value);void updateMentionSuggestions(e.target.value,e.target.selectionStart,'adminPost');}} placeholder="Write a community update… type @ to find a member." />{mentionTarget==='adminPost'&&mentionSuggestions.length>0&&<div className="admin-mention-suggestions">{mentionSuggestions.map((p:any)=><button type="button" key={p.id} onClick={()=>chooseMention(p)}>{p.avatar_url?<img src={p.avatar_url} alt=""/>:<span className="admin-mention-avatar">{(p.display_name||p.username||'M').slice(0,1).toUpperCase()}</span>}<span><b>{p.display_name||p.username||'Member'}</b><small>@{p.username||'member'}</small></span></button>)}</div>}<label>Attach a photo (optional)<input type="file" accept="image/*" onChange={e=>setAdminCommunityPostImage(e.target.files?.[0]||null)}/></label>{adminCommunityPostImage&&<small>{adminCommunityPostImage.name}</small>}<button className="primary-btn full-btn" disabled={announcementBusy||!adminCommunityPostText.trim()} onClick={()=>void publishAdminCommunityPost()}>{announcementBusy?'Publishing…':'Publish community post'} <ArrowUpRight size={16}/></button></section><section className="admin-management-section"><h3>Comment controls for your community posts</h3><p>Open comments when you want feedback. Each member can add one comment per post. Closing comments prevents further comments and hides the comment section from members.</p>{posts.filter((p:any)=>p.author_id===(user?.userId||user?.id)).length===0?<p className="muted">Your admin community posts will appear here after you publish them.</p>:posts.filter((p:any)=>p.author_id===(user?.userId||user?.id)).map((p:any)=><article className="admin-comment-control-row" key={p.id}><div><b>{p.text.slice(0,110)}{p.text.length>110?'…':''}</b><small>{p.comments_enabled?'Comments open':'Comments closed'} · {p.comment_count||0} comments</small></div><button className={p.comments_enabled?'danger-outline-btn':'primary-btn'} onClick={()=>void togglePostComments(p)}>{p.comments_enabled?'Close comments':'Open comments'}</button></article>)}</section></>}{adminSection==='messages'&&<section className="admin-management-section admin-support-page"><Chats userId={user?.userId||user?.id} isAdmin={true} onExit={()=>{setAdminSection("home");setSelectedSupportUserId("");setAdminSupportMessages([]);}} onNotice={setNotice} onSignIn={()=>setShowAuth(true)} onOpenProfile={id=>void openPublicProfile(id)} onUnreadChats={()=>{}} /></section>}{adminSection==='marketplace'&&<><div className="admin-stats-grid"><div className="admin-stat-card"><span>Listings</span><strong>{adminStats.listings}</strong><small>Marketplace inventory</small></div><div className="admin-stat-card"><span>Members</span><strong>{adminStats.members}</strong><small>Potential sellers</small></div><div className="admin-stat-card"><span>Reports</span><strong>{adminReports.length}</strong><small>Active cases</small></div></div><section className="admin-management-section"><div className="admin-section-heading"><div><h3>Marketplace oversight</h3><p>Review current listings and remove suspicious or prohibited items.</p></div><span>{listings.length} loaded</span></div><label>Search listings<input value={adminListingSearch} onChange={e=>setAdminListingSearch(e.target.value)} placeholder="Search by product or seller name"/></label><div className="admin-listing-management">{listings.filter((item:any)=>((item.title||'')+' '+(item.vendor||'')+' '+(item.category||'')).toLowerCase().includes(adminListingSearch.toLowerCase())).slice(0,100).map((item:any)=><article className="admin-listing-row" key={item.id}>{item.image&&<img src={item.image} alt=""/>}<div><b>{item.title}</b><p>{item.vendor} · {item.category}</p><small>{item.price} · {item.sale_status==='sold'?'Sold':'Available'}</small></div><div className="admin-listing-actions"><button className="ghost-btn" onClick={()=>{setShowAdmin(false);setSelectedListing(item);}}>View</button><button className="danger-link" onClick={()=>void deleteListing(item.id)}>Remove</button></div></article>)}{!listings.length&&<p className="muted">No marketplace listings are currently loaded.</p>}</div></section></>}{adminSection==='members'&&<><section className="admin-management-section"><div className="admin-section-heading"><div><h3>Posting restrictions</h3><p>Choose a member here to manage restrictions. These controls no longer take up space on member profiles.</p></div></div><label>Select member<select value={adminRestrictionTargetId} onChange={async e=>{const id=e.target.value;setAdminRestrictionTargetId(id);if(!id){setAdminRestrictionItems([]);return;}try{setAdminRestrictionItems(await refreshMemberRestrictions(id));}catch(err:any){setNotice(err?.message||'Could not load restrictions for this member.');}}}><option value="">Choose a member…</option>{adminProfiles.map((p:any)=><option key={p.id} value={p.id}>{p.display_name||p.username||'Member'} (@{p.username||'no username'})</option>)}</select></label>{adminRestrictionTargetId&&<><div className="admin-restriction-actions"><button className="ghost-btn" onClick={()=>void applyMemberRestriction(adminRestrictionTargetId,'community')}>Restrict community posting</button><button className="ghost-btn" onClick={()=>void applyMemberRestriction(adminRestrictionTargetId,'groups')}>Restrict group posting</button><button className="ghost-btn" onClick={()=>void applyMemberRestriction(adminRestrictionTargetId,'marketplace')}>Restrict marketplace listings</button><button className="danger-link" onClick={()=>void applyMemberRestriction(adminRestrictionTargetId,'all')}>Restrict all posting</button></div><h4>Active restrictions</h4>{adminRestrictionItems.length===0?<p>No active posting restrictions for this member.</p>:adminRestrictionItems.map((restriction:any)=><div className="admin-restriction-active" key={restriction.id}><div><b>{({community:'Community posting',groups:'Group posting',marketplace:'Marketplace listings',all:'All posting'} as Record<string,string>)[restriction.restriction_type]||restriction.restriction_type}</b><p>{restriction.reason}</p><small>{restriction.expires_at?'Expires '+new Date(restriction.expires_at).toLocaleString():'No expiry date'}</small></div><button className="danger-link" onClick={()=>void removeMemberRestriction(adminRestrictionTargetId,restriction)}>Remove</button></div>)}</>}</section><section className="admin-management-section"><div className="admin-section-heading"><div><h3>Member management & verification</h3><p>Find members and manage their verification status.</p></div><span>{adminProfiles.length} profiles</span></div><label>Search members<input value={verificationSearch} onChange={e=>setVerificationSearch(e.target.value)} placeholder="Search by display name or username"/></label>{adminProfiles.filter((person:any)=>((person.display_name||'')+' '+(person.username||'')).toLowerCase().includes(verificationSearch.toLowerCase())).map((person:any)=><article className="member-item" key={person.id}><b>{person.display_name||person.username||'Member'} {person.is_verified&&<BadgeCheck size={16} className={person.id === PLATFORM_ADMIN_USER_ID ? "admin-verified-badge" : "verified-badge"}/>}</b><p>@{person.username||'no username'}</p><button className="ghost-btn" onClick={()=>{setAdminRestrictionTargetId(person.id);void refreshMemberRestrictions(person.id).then(setAdminRestrictionItems);}}>Manage restrictions</button><button className="ghost-btn" onClick={()=>{setShowAdmin(false);void openPublicProfile(person.id,person);}}>View profile</button>{person.is_verified&&person.verified_until&&<small>Verification remaining: {Math.max(0,Math.ceil((new Date(person.verified_until).getTime()-Date.now())/86400000))} day(s)</small>}<button className="primary-btn" onClick={async()=>{try{let days=30;if(!person.is_verified){const raw=window.prompt('How many days should verification last? (1–3650)',String(person.verified_days||30));if(raw===null)return;days=Number(raw);if(!Number.isInteger(days)||days<1||days>3650){setNotice('Enter a whole number between 1 and 3650 days.');return;}}await api.post('/api/admin/verify',{user_id:person.id,verified:!person.is_verified,days});setAdminProfiles(p=>p.map(x=>x.id===person.id?{...x,is_verified:!person.is_verified,verified_days:!person.is_verified?days:null,verified_until:!person.is_verified?new Date(Date.now()+days*86400000).toISOString():null}:x));setNotice('Verification status updated.');}catch(e:any){setNotice(e?.message||'Could not update verification.');}}}>{person.is_verified?'Remove verification':'Verify member'}</button></article>)}</section></>}{adminSection==='kyc'&&<section className="admin-management-section admin-kyc-page"><div className="admin-section-heading"><div><h3>KYC submissions</h3><p>Identity records are private. Only the admin can inspect submitted NIN and face photos.</p></div><button className="ghost-btn" onClick={()=>void loadAdminKyc()}>Refresh</button></div><div className="admin-kyc-filters" role="tablist" aria-label="Filter KYC submissions">{(['pending','approved','rejected','all'] as const).map(status=><button key={status} role="tab" aria-selected={adminKycFilter===status} className={adminKycFilter===status?'active':''} onClick={()=>{setAdminKycFilter(status);setSelectedAdminKyc(null);setAdminKycImageUrls({nin:'',face:''});}}>{status==='all'?'All':status[0].toUpperCase()+status.slice(1)} <span>{status==='all'?adminKycItems.length:adminKycItems.filter((x:any)=>x.status===status).length}</span></button>)}</div>{adminKycItems.filter((item:any)=>adminKycFilter==='all'||item.status===adminKycFilter).length===0?<p>{adminKycItems.length===0?'No KYC requests have been submitted yet.':'No '+adminKycFilter+' KYC submissions.'}</p>:<div className="admin-kyc-layout"><div className="admin-kyc-list">{adminKycItems.filter((item:any)=>adminKycFilter==='all'||item.status===adminKycFilter).map((item:any)=><button key={item.id} className={'admin-kyc-item '+(selectedAdminKyc?.id===item.id?'active':'')} onClick={()=>void openAdminKycDetail(item)}><b>{item.first_name} {item.last_name}</b><small>{item.business_name}</small><span className={'kyc-status-badge '+item.status}>{item.status}</span><time>{new Date(item.created_at).toLocaleDateString()}</time></button>)}</div>{selectedAdminKyc&&<div className="admin-kyc-detail"><h3>{selectedAdminKyc.first_name} {selectedAdminKyc.last_name}</h3><span className={'kyc-status-badge '+selectedAdminKyc.status}>{selectedAdminKyc.status}</span><dl>{[['Phone',selectedAdminKyc.phone_number],['Date of birth',selectedAdminKyc.date_of_birth],['Address',selectedAdminKyc.address],['Location',selectedAdminKyc.location],['Business name',selectedAdminKyc.business_name],['NIN',selectedAdminKyc.nin],['Submitted',new Date(selectedAdminKyc.created_at).toLocaleString()]].map(([label,value]:any)=><div key={label}><dt>{label}</dt><dd>{value||'—'}</dd></div>)}</dl><div className="admin-kyc-photos"><figure><figcaption>Face photo</figcaption>{adminKycImageUrls.face?<img src={adminKycImageUrls.face} alt="Submitted face photo"/>:<p>No face photo available.</p>}</figure>{adminKycImageUrls.nin&&<figure><figcaption>Previously submitted NIN card</figcaption><img src={adminKycImageUrls.nin} alt="Previously submitted NIN card"/></figure>}</div><label>Admin note / reason<textarea rows={3} value={adminKycNote} onChange={e=>setAdminKycNote(e.target.value)} placeholder="Required if declining; optional if approving."/></label><div className="admin-kyc-actions"><button className="primary-btn" disabled={adminKycBusy||selectedAdminKyc.status==='approved'} onClick={()=>void reviewKyc('approved')}>{adminKycBusy?'Saving…':'Approve KYC'}</button><button className="danger-outline-btn" disabled={adminKycBusy||selectedAdminKyc.status==='rejected'} onClick={()=>void reviewKyc('rejected')}>{adminKycBusy?'Saving…':'Decline KYC'}</button></div></div>}</div>}</section>}{adminSection==='safety'&&<section className="admin-management-section admin-safety-fullscreen"><div className="admin-section-heading admin-safety-heading"><div><h3>Safety & moderation</h3><p>Reports are arranged by reported member or content. Select a case to review it.</p></div><span>{adminReports.filter((r:any)=>r.status==='open'||r.status==='pending').length} open</span></div>{selectedAdminReport?<div className="admin-safety-detail"><button type="button" className="admin-safety-back" onClick={()=>setSelectedAdminReport(null)}><ArrowLeft size={18}/> All reports</button><div className="admin-safety-detail-title"><span className="admin-safety-detail-avatar">{(selectedAdminReport.reported_user_name||selectedAdminReport.reporter_name||'M').slice(0,1).toUpperCase()}</span><div><h3>{selectedAdminReport.reported_user_name||selectedAdminReport.target_title||'Reported member or content'}</h3><small>{selectedAdminReport.reported_user?.username?'@'+selectedAdminReport.reported_user.username+' · ':''}{selectedAdminReport.target_type?.replace(/_/g,' ')||'Report'} · {selectedAdminReport.status||'open'}</small></div></div><div className="admin-safety-detail-grid"><div><span>Reported by</span><b>{selectedAdminReport.reporter_name||selectedAdminReport.reporter?.display_name||'Unknown member'}</b><small>{selectedAdminReport.reporter?.username?'@'+selectedAdminReport.reporter.username:''}</small></div><div><span>Reason</span><b>{selectedAdminReport.reason||'Not specified'}</b></div><div><span>Date submitted</span><b>{selectedAdminReport.created_at?new Date(selectedAdminReport.created_at).toLocaleString():'Unknown'}</b></div><div><span>Status</span><b className={'admin-safety-status '+(selectedAdminReport.status==='resolved'?'resolved':'')}>{selectedAdminReport.status||'Open'}</b></div></div>{selectedAdminReport.target_title&&<div className="admin-safety-detail-block"><span>Reported item</span><b>{selectedAdminReport.target_title}</b></div>}{selectedAdminReport.target_content&&<div className="admin-safety-detail-block"><span>Reported content</span><p className="report-content-preview">{String(selectedAdminReport.target_content).slice(0,1500)}</p></div>}<div className="admin-safety-detail-block"><span>Additional information</span><p>{selectedAdminReport.details||'No additional explanation was provided.'}</p></div><div className="admin-safety-actions">{selectedAdminReport.reported_user_id&&<button className="ghost-btn" onClick={()=>{setShowAdmin(false);void openPublicProfile(selectedAdminReport.reported_user_id,selectedAdminReport.reported_user||null);}}>View reported profile</button>}<button className="ghost-btn" onClick={()=>void openReportChat(selectedAdminReport)}>Open private conversation</button>{['community_post','group_post','marketplace_listing'].includes(selectedAdminReport.target_type)&&<button className="danger-outline-btn" onClick={async()=>{if(!(await confirmAction({title:'Remove reported content?',message:'The reported content will be permanently removed. This action cannot be undone.'})))return;try{await api.post('/api/admin/reports/'+selectedAdminReport.id+'/remove-content',{});setAdminReports(rs=>rs.filter(x=>x.id!==selectedAdminReport.id));setSelectedAdminReport(null);if(selectedAdminReport.target_type==='community_post')setPosts(items=>items.filter((p:any)=>p.id!==selectedAdminReport.target_id));if(selectedAdminReport.target_type==='marketplace_listing')setListings(items=>items.filter((p:any)=>p.id!==selectedAdminReport.target_id));if(selectedAdminReport.target_type==='group_post')setSelectedGroup((g:any)=>g?({...g,posts:(g.posts||[]).filter((p:any)=>p.id!==selectedAdminReport.target_id)}):g);setNotice('Reported content removed and report deleted.');}catch(e:any){setNotice(e?.message||'Could not remove reported content.');}}}>Remove reported content</button>}{(selectedAdminReport.status==='open'||selectedAdminReport.status==='pending')&&<button className="primary-btn" onClick={async()=>{try{await api.post('/api/admin/reports/'+selectedAdminReport.id+'/resolve',{});setAdminReports(rs=>rs.map(x=>x.id===selectedAdminReport.id?{...x,status:'resolved'}:x));setSelectedAdminReport((r:any)=>r?({...r,status:'resolved'}):r);setNotice('Report marked as reviewed.');}catch(e:any){setNotice(e?.message||'Could not update report.');}}}>Mark reviewed</button>}<button className="danger-outline-btn" onClick={async()=>{if(!(await confirmAction({title:'Delete report permanently?',message:'This report cannot be restored once deleted.'})))return;try{await api.post('/api/admin/reports/'+selectedAdminReport.id+'/delete',{});setAdminReports(rs=>rs.filter(x=>x.id!==selectedAdminReport.id));setSelectedAdminReport(null);setAdminStats((v:any)=>({...v,reports:Math.max(0,v.reports-1)}));setNotice('Report permanently deleted.');}catch(e:any){setNotice(e?.message||'Could not permanently delete this report.');}}}>Delete report permanently</button></div></div>:<div className="admin-safety-report-list">{adminReports.length===0?<div className="admin-safety-empty"><ShieldCheck size={30}/><b>No reports to review</b><p>New community reports will appear here.</p></div>:adminReports.map((report:any)=><button type="button" className="admin-safety-report-row" key={report.id} onClick={()=>setSelectedAdminReport(report)}><span className="admin-safety-person-avatar">{(report.reported_user_name||report.reporter_name||report.reported_user?.display_name||'M').slice(0,1).toUpperCase()}</span><span className="admin-safety-report-copy"><b>{report.reported_user_name||report.target_title||'Reported member or content'}</b><small>{report.reported_user?.username?'@'+report.reported_user.username+' · ':''}{report.target_type?.replace(/_/g,' ')||'Report'}</small><span>{report.reason||'No reason supplied'} · Reported by {report.reporter_name||report.reporter?.display_name||'Unknown member'}</span></span><span className={'admin-safety-status '+(report.status==='resolved'?'resolved':'')}>{report.status||'Open'}</span><ChevronRight size={18}/></button>)}</div>}</section>}</div></div>}
       {showUserSupportChat&&<div className="modal-backdrop" onClick={()=>setShowUserSupportChat(false)}><div className="modal form-modal user-support-modal" onClick={e=>e.stopPropagation()}><button className="modal-close" onClick={()=>setShowUserSupportChat(false)} aria-label="Close admin message"><X size={18}/></button><div className="eyebrow muted">FAPRESKI SUPPORT</div><h2>Message from the admin</h2><p className="support-intro">This is your private conversation with the Fapreski admin.</p><div className="support-message-list user-support-message-list">{userSupportMessages.map((m:any)=><div key={m.id} className={'support-bubble '+(m.sender_role==='admin'?'support-bubble-admin':'support-bubble-member')}><small>{m.sender_role==='admin'?'Fapreski · Admin':'You'}</small><p>{m.message}</p><time>{new Date(m.created_at).toLocaleString()}</time></div>)}</div>{userSupportMessages.length>0&&userSupportMessages[userSupportMessages.length-1].sender_role==='admin'?<div className="support-compose"><textarea value={userSupportDraft} onChange={e=>setUserSupportDraft(e.target.value)} rows={3} maxLength={4000} placeholder="Reply to the admin…"/><button className="primary-btn" disabled={userSupportBusy||!userSupportDraft.trim()} onClick={()=>void sendUserSupportReply()}>{userSupportBusy?'Sending…':'Send reply'} <Send size={16}/></button></div>:<div className="support-waiting-note"><MessageCircle size={18}/><span>Your message has been sent. A Fapreski admin will be with you shortly. You can reply again after the admin responds.</span></div>}</div></div>}
       {imagePreview && <div className="image-preview-backdrop" onClick={()=>setImagePreview(null)} role="presentation"><button type="button" className="image-preview-close" onClick={()=>setImagePreview(null)} aria-label="Close photo preview"><X size={22}/></button><img className="image-preview-full" src={imagePreview.src} alt={imagePreview.alt} onClick={e=>e.stopPropagation()}/></div>}
        {selectedAnnouncement && <div className="modal-backdrop announcement-modal-backdrop" onClick={()=>setSelectedAnnouncement(null)}><div className="modal form-modal announcement-modal" onClick={e=>e.stopPropagation()}><button className="modal-close" onClick={()=>setSelectedAnnouncement(null)}><X size={18}/></button><div className="eyebrow muted">FAPRESKI UPDATE</div><h2>{selectedAnnouncement.title}</h2><p className="announcement-message">{selectedAnnouncement.message}</p><small>{selectedAnnouncement.created_at?new Date(selectedAnnouncement.created_at).toLocaleString():''}</small><button className="primary-btn full-btn" onClick={()=>setSelectedAnnouncement(null)}>Got it</button></div></div>}
      {reportTarget && <div className="modal-backdrop report-compose-backdrop" onClick={()=>setReportTarget(null)}><div className="modal form-modal report-compose-modal" onClick={e=>e.stopPropagation()}><button className="modal-close" onClick={()=>setReportTarget(null)} aria-label="Close report form"><X size={18}/></button><h2>Report {reportTarget.label||'content'}</h2><p>Your report is private. We’ll review it and notify you when there’s an update.</p>{reportTarget.listingTitle&&<div className="report-target-summary"><small>LISTING BEING REPORTED</small><b>{reportTarget.listingTitle}</b></div>}<form className="report-compose" onSubmit={e=>{e.preventDefault();void sendReport();}}><label className="report-form-field">Your name<input type="text" value={reportName} onChange={e=>setReportName(e.target.value)} placeholder="Enter your name" maxLength={100} autoComplete="name" required/></label><label className="report-form-field">Reason for report<select value={reportReason} onChange={e=>setReportReason(e.target.value)} required><option value="">Choose a reason</option>{reportTarget.type === 'community_post' ? <><option value="Harassment or bullying">Harassment or bullying</option><option value="Hate or abusive content">Hate or abusive content</option><option value="Spam or misleading content">Spam or misleading content</option><option value="False information">False information</option><option value="Violence or dangerous content">Violence or dangerous content</option><option value="Nudity or sexual content">Nudity or sexual content</option><option value="Other community guideline violation">Other community guideline violation</option></> : <><option value="Scam or fraud">Scam or fraud</option><option value="Fake or misleading listing">Fake or misleading listing</option><option value="Prohibited or restricted item">Prohibited or restricted item</option><option value="Incorrect price or information">Incorrect price or information</option><option value="Duplicate or spam listing">Duplicate or spam listing</option><option value="Other">Other</option></>}</select></label><label className="report-form-field report-details-field">Tell us more <span>(optional)</span><textarea value={reportText} onChange={e=>setReportText(e.target.value)} placeholder="Describe the issue and add any details that may help us review it…" rows={4}/></label><button className="primary-btn report-send-button" type="submit" disabled={reportBusy||!reportName.trim()||!reportReason} aria-label="Send report"><Send size={18}/>{reportBusy?' Sending…':' Submit report'}</button></form></div></div>}
      {showMyReports && <div className="modal-backdrop private-reports-fullscreen-backdrop" onClick={()=>setShowMyReports(false)}><section className="modal form-modal private-reports-fullscreen" role="dialog" aria-modal="true" aria-label="My private reports" onClick={e=>e.stopPropagation()}><header className="private-report-header"><button type="button" className="private-report-back" aria-label="Back" onClick={()=>setShowMyReports(false)}><ArrowLeft size={21}/></button><div><h2>My reports</h2><p>Private conversations with FAPRESKI Support</p></div></header><div className="private-report-list">{myReports.length?myReports.map((report:any)=><button type="button" className="private-report-row" key={report.id} onClick={()=>{setShowMyReports(false);void openReportChat(report);}}><span className="private-report-icon"><ShieldCheck size={20}/></span><span className="private-report-row-copy"><b>{report.target_title||report.target_type?.replace(/_/g,' ')||'Your report'}</b><small>{report.reason||'Report submitted'} · {report.created_at?new Date(report.created_at).toLocaleDateString():''}</small></span><span className={'private-report-status '+(report.status==='resolved'?'resolved':'')}>{report.status||'Submitted'}</span><ChevronRight size={17}/></button>):<div className="private-report-empty"><ShieldCheck size={28}/><b>No reports yet</b><p>Reports you submit will appear here, along with any private replies from the admin team.</p></div>}</div></section></div>}
      {reportChat && <div className="modal-backdrop private-report-chat-backdrop" onClick={()=>setReportChat(null)}><section className="modal form-modal private-report-chat-fullscreen" role="dialog" aria-modal="true" aria-label="Private report conversation" onClick={e=>e.stopPropagation()}><header className="private-report-header"><button type="button" className="private-report-back" aria-label="Back to reports" onClick={()=>setReportChat(null)}><ArrowLeft size={21}/></button><div><h2>Private report conversation</h2><p>Visible only to you and the FAPRESKI admin team</p></div></header><div className="report-chat-messages">{reportChatMessages.map((m:any)=><article className={'private-report-message '+((m.sender_id===user?.userId||m.sender_id===user?.id)?'mine':'')} key={m.id}><b>{m.sender_id===user?.userId||m.sender_id===user?.id?'You':(user?.email||'').toLowerCase()==='princewillobongha@gmail.com'?'Reporting member':'FAPRESKI Support'}</b><p>{m.message}</p><small>{new Date(m.created_at).toLocaleString()}</small></article>)}</div><form className="private-report-compose" onSubmit={e=>{e.preventDefault();void sendReportReply();}}><textarea value={reportChatText} onChange={e=>setReportChatText(e.target.value)} placeholder="Reply to this report…" required/><button className="primary-btn" type="submit"><Send size={17}/> Send</button></form></section></div>}
      {followList && <div className="modal-backdrop follow-list-fullscreen-backdrop" onClick={()=>{const previous=followList.profile;setFollowList(null);if(previous)setPublicProfile(previous);}}><section className="modal follow-list-fullscreen-modal" role="dialog" aria-modal="true" aria-label="Member connections" onClick={e=>e.stopPropagation()}><button className="modal-close" onClick={()=>{const previous=followList.profile;setFollowList(null);if(previous)setPublicProfile(previous);}} aria-label="Back to profile"><ArrowLeft size={18}/></button><div className="follow-list-heading"><h2>{followList.profile?.display_name||followList.profile?.username||'Member connections'}</h2><p>@{followList.profile?.username||'member'}</p></div><div className="community-x-tabs follow-list-tabs" role="tablist" aria-label="Member connections"><button role="tab" aria-selected={followList.activeTab==='following'} className={followList.activeTab==='following'?'active':''} onClick={()=>setFollowList((current:any)=>({...current,activeTab:'following'}))}>Following</button><button role="tab" aria-selected={followList.activeTab==='followers'} className={followList.activeTab==='followers'?'active':''} onClick={()=>setFollowList((current:any)=>({...current,activeTab:'followers'}))}>Followers</button><button role="tab" aria-selected={followList.activeTab==='verified-followers'} className={followList.activeTab==='verified-followers'?'active':''} onClick={()=>setFollowList((current:any)=>({...current,activeTab:'verified-followers'}))}>Verified followers</button></div><div className="follow-list-items">{followList.loading?<div className="follow-list-state">Loading members…</div>:(followList.activeTab==='following'?followList.following:followList.activeTab==='followers'?followList.followers:followList.verifiedFollowers||[]).map((person:any)=><button type="button" className="follow-list-member" key={person.id} onClick={()=>{const previous=followList.profile;setFollowList(null);void openPublicProfile(person.id,person,previous);}}>{person.avatar_url?<img className="follow-list-avatar" src={person.avatar_url} alt=""/>:<span className="follow-list-avatar follow-list-avatar-fallback">{(person.display_name||person.username||'M').slice(0,1).toUpperCase()}</span>}<span className="follow-list-member-copy"><b>{person.display_name||person.username||'Member'} {person.is_verified&&<BadgeCheck size={15} className={person.id===PLATFORM_ADMIN_USER_ID?'admin-verified-badge':'verified-badge'}/>}</b><small>@{person.username||'member'}</small></span><ChevronRight size={17}/></button>)}{!followList.loading&&!(followList.activeTab==='following'?followList.following:followList.activeTab==='followers'?followList.followers:(followList.verifiedFollowers||[])).length&&<div className="follow-list-state">{followList.activeTab==='verified-followers'?'No verified followers yet.':'No members in this list yet.'}</div>}</div></section></div>}
      {showSubscriptions && <div className="modal-backdrop" onClick={()=>setShowSubscriptions(false)}><div className="modal form-modal subscription-modal" onClick={e=>e.stopPropagation()}><button className="modal-close" onClick={()=>setShowSubscriptions(false)}><X size={18}/></button><h2>Verification subscription</h2> <div className="subscription-plans"><button className="subscription-plan" onClick={()=>requestSubscription(2,3500)}><b>2 months</b><strong>₦3,500</strong><span>Request verification</span></button><button className="subscription-plan" onClick={()=>requestSubscription(6,8500)}><b>6 months</b><strong>₦8,500</strong><span>Request verification</span></button><button className="subscription-plan" onClick={()=>requestSubscription(12,22500)}><b>12 months · Yearly</b><strong>₦22,500</strong><span>Request verification</span></button></div></div></div>}
      {showCart && <div className="modal-backdrop cart-fullscreen-backdrop" onClick={()=>setShowCart(false)}><div className="modal form-modal cart-fullscreen-modal" onClick={e=>e.stopPropagation()}><button className="modal-close" onClick={()=>setShowCart(false)}><X size={18}/></button><h2>Your cart</h2>{cart.length===0?<div className="empty-state"><ShoppingCart size={26}/><h3>Your cart is empty</h3><p>Open a marketplace item and add it to your cart.</p></div>:<><div className="cart-fullscreen-items">{cart.map((item,i)=><div className="cart-row cart-row-clickable" key={item.id+'-'+i}><button type="button" className="cart-item-open" onClick={()=>{setShowCart(false);setSelectedListing(item);}}>{item.image&&<img src={item.image} alt={item.title}/>}<span><b>{item.title}</b><small>{item.price}</small><small>Tap to view this marketplace listing</small></span></button><button className="text-link" onClick={()=>void removeFromCart(item.id)}>Remove</button></div>)}</div><button className="primary-btn full-btn" onClick={()=>{setShowCart(false);setActive('Marketplace');setSelectedListing(null);}}>Continue shopping</button></>}</div></div>}
      {selectedPost && <div className="modal-backdrop community-post-detail-backdrop" onClick={closeSelectedPost}><section className="modal post-detail-modal community-post-detail-modal" role="dialog" aria-modal="true" aria-label="Community post" onClick={e=>e.stopPropagation()}><button type="button" className="modal-close community-post-detail-close" onPointerDown={e=>{e.stopPropagation();}} onClick={e=>{e.preventDefault();e.stopPropagation();closeSelectedPost();}} aria-label="Close post" title="Close post"><X size={20}/></button><div className="post-detail-author">{selectedPost.pinned_at&&<span className="post-pin-indicator detail-pin-indicator" aria-label="Pinned post" title="Pinned post"><Pin size={17}/></span>}<button className="post-detail-avatar-button" onClick={()=>selectedPost.author_id&&void openPublicProfile(selectedPost.author_id)}>{selectedPost.avatar_url?<img src={selectedPost.avatar_url} alt=""/>:<span className="avatar">{(selectedPost.author||'M').slice(0,1).toUpperCase()}</span>}</button><div><button className="post-author-link" onClick={()=>selectedPost.author_id&&void openPublicProfile(selectedPost.author_id)}>{selectedPost.author||'Community member'} {selectedPost.is_verified&&<BadgeCheck size={16} className={selectedPost.author_id === PLATFORM_ADMIN_USER_ID ? "admin-verified-badge" : "verified-badge"}/>}</button><small>{selectedPost.created_at?new Date(selectedPost.created_at).toLocaleString():'Just now'}</small></div></div><p className="post-detail-text">{renderPostText(selectedPost.text)}</p>{selectedPost.image_url&&<button type="button" className="post-detail-image-button" onClick={()=>setImagePreview({src:selectedPost.image_url,alt:"Community post photo"})} aria-label="Open post photo full screen"><img className="post-detail-image" src={selectedPost.image_url} alt="Post"/></button>}<div className="post-actions post-detail-actions"><button className={'text-link '+(selectedPost.liked_by_me?'liked-action':'')} onClick={()=>void toggleLike(selectedPost)}><Heart size={17} fill={selectedPost.liked_by_me?'currentColor':'none'}/> {selectedPost.liked_by_me?'Liked':'Like'} {selectedPost.like_count||0}</button><button className="text-link" onClick={()=>void shareCommunityPost(selectedPost)} aria-label="Share post" title="Share post"><Share2 size={17}/> Share</button><button className="text-link" onClick={()=>{setReportTarget({type:'community_post',id:selectedPost.id,label:'community post'});setSelectedPost(null);}}>Report</button>{(user?.email||'').toLowerCase()==='princewillobongha@gmail.com'&&<button className="text-link" onClick={async()=>{try{const z=await api.post('/api/posts/'+selectedPost.id+'/pin',{});const pinnedAt=z.data?.pinned?new Date().toISOString():null;setSelectedPost((p:any)=>({...p,pinned_at:pinnedAt}));setPosts(items=>items.map((p:any)=>p.id===selectedPost.id?({...p,pinned_at:pinnedAt}):p));setNotice(z.data?.pinned?'Post pinned.':'Post unpinned.');}catch(e:any){setNotice(e?.message||'Could not pin post.');}}}>{selectedPost.pinned_at?'Unpin':'Pin post'}</button>}{(((user?.email||'').toLowerCase()==='princewillobongha@gmail.com')||selectedPost.author_id===user?.userId||selectedPost.author_id===user?.id)&&<button className="text-link danger-link" onClick={()=>void deletePost(selectedPost)}>Delete post</button>}</div>{selectedPost.comments_enabled?<section className="post-comments-section"><div className="post-comments-heading"><h3>Comments <span>{selectedPostComments.length}</span></h3><p>One comment per member. Replies to comments are disabled.</p></div><div className="post-comments-list">{selectedPostComments.map((c:any)=><article className="post-comment" key={c.id}>{c.author_profile?.avatar_url?<img src={c.author_profile.avatar_url} alt=""/>:<span className="post-comment-avatar">{(c.author_profile?.display_name||c.author_profile?.username||'M').slice(0,1).toUpperCase()}</span>}<div><b>{c.author_profile?.display_name||c.author_profile?.username||'Community member'} {c.author_profile?.is_verified&&<BadgeCheck size={14} className={(c.author_profile?.id === PLATFORM_ADMIN_USER_ID ? 'admin-verified-badge' : 'verified-badge')}/>}</b>{c.author_profile?.username&&<small>@{c.author_profile.username}</small>}<p>{c.text}</p><time>{new Date(c.created_at).toLocaleString()}</time></div></article>)}{!selectedPostComments.length&&<p className="muted">Be the first to comment.</p>}</div>{user&&selectedPostComments.some((c:any)=>c.author_id===(user?.userId||user?.id))?<p className="comment-once-note">You have already commented on this post.</p>:<div className="post-comment-compose"><textarea value={commentDraft} onChange={e=>setCommentDraft(e.target.value)} rows={3} maxLength={1000} placeholder="Write one comment…"/><button className="primary-btn" disabled={commentBusy||!commentDraft.trim()} onClick={()=>void submitPostComment()}>{commentBusy?'Posting…':'Comment'} <Send size={15}/></button></div>}</section>:isAdmin?<p className="muted">Comments are closed. You can open them from Announcements & posts in the admin dashboard.</p>:null}</section></div>}
      {myGroupsOpen && <div className="modal-backdrop" onClick={()=>setMyGroupsOpen(false)}><div className="modal form-modal" onClick={e=>e.stopPropagation()}><button className="modal-close" onClick={()=>setMyGroupsOpen(false)}><X size={18}/></button><h2>My groups</h2><p>Choose a group you have joined to open its community.</p>{memberItems.map((g:any)=><button className="my-group-choice" key={g.id} onClick={()=>{setMyGroupsOpen(false);void openGroup(g);}}>{g.avatar_url?<img src={g.avatar_url} alt=""/>:<span className="avatar"><Users size={16}/></span>}<span><b>{g.name}</b><small>{g.description||'Community group'}</small></span><ChevronRight size={16}/></button>)}{!memberItems.length&&<p>You have not joined any groups yet.</p>}</div></div>}
      {showProfile && <div className="modal-backdrop profile-editor-backdrop" onClick={()=>setShowProfile(false)}><div className="modal form-modal profile-editor-modal" onClick={e=>e.stopPropagation()}><button className="modal-close" onClick={()=>setShowProfile(false)} aria-label="Back to profile"><ArrowLeft size={18}/></button><div className="profile-editor-cover"><img src={profile.cover_url||''} alt="" className={profile.cover_url?'has-image':''}/><label className="profile-editor-camera profile-cover-camera" aria-label="Add or change cover photo"><ImagePlus size={25}/><input type="file" accept="image/*" onChange={async e=>{const f=e.target.files?.[0];if(f)try{const coverUrl=await uploadImage(f);setProfile((p:any)=>({...p,cover_url:coverUrl}));}catch(err:any){setNotice(err?.message||'Cover photo upload failed.');}}}/></label><div className="profile-editor-avatar"><img src={profile.avatar_url||''} alt="" className={profile.avatar_url?'has-image':''}/><label className="profile-editor-camera profile-avatar-camera" aria-label="Add or change profile photo"><ImagePlus size={23}/><input type="file" accept="image/*" onChange={async e=>{const f=e.target.files?.[0];if(f)try{const avatarUrl=await uploadImage(f);setProfile((p:any)=>({...p,avatar_url:avatarUrl}));}catch(err:any){setNotice(err?.message||'Profile photo upload failed.');}}}/></label></div></div><label>Username<input value={profile.username||''} onChange={e=>{setProfile((p:any)=>({...p,username:e.target.value.toLowerCase().replace(/\s+/g,'_')}));setUsernameStatus('');setUsernameSuggestions([]);}} onBlur={()=>void checkUsernameAvailability()} minLength={3} maxLength={20} autoCapitalize="none" autoCorrect="off" spellCheck={false} aria-describedby="username-help" required/><small id="username-help" className={'username-validation '+(usernameStatus.includes('taken')||usernameStatus.includes('Use ')||usernameStatus.includes('correct')?'username-invalid':'')}>{usernameStatus||'3–20 characters. Use lowercase letters, numbers and underscores.'}</small>{usernameSuggestions.length>0&&<div className="username-suggestions"><span>Try one of these:</span>{usernameSuggestions.map(suggestion=><button type="button" key={suggestion} onClick={()=>{setProfile((p:any)=>({...p,username:suggestion}));setUsernameStatus('');setUsernameSuggestions([]);}}>{suggestion}</button>)}</div>}</label><label>Display name<input value={profile.display_name||''} onChange={e=>setProfile((p:any)=>({...p,display_name:e.target.value}))} required/></label><label>Bio<textarea value={profile.bio||''} onChange={e=>setProfile((p:any)=>({...p,bio:e.target.value}))}/></label><div className="form-row"><label>State<select value={profile.state||'Cross River'} onChange={e=>setProfile((p:any)=>({...p,state:e.target.value}))}>{NIGERIAN_STATES.map(state=><option key={state} value={state}>{state==='FCT'?'Abuja (FCT)':state}</option>)}</select></label><label>City / LGA<input value={profile.city||''} onChange={e=>setProfile((p:any)=>({...p,city:e.target.value,location:e.target.value+', '+(p.state||'Cross River')}))} placeholder="e.g. Calabar, Ikeja, Wuse"/></label></div><button className="primary-btn full-btn" onClick={()=>void saveProfile()}>Save profile</button></div></div>}
      {publicProfile && <div className="modal-backdrop public-profile-backdrop" onClick={closePublicProfile}><div className="modal public-profile-modal" onClick={e=>e.stopPropagation()}><button className="modal-close public-profile-back" onClick={closePublicProfile} aria-label="Back to previous page"><ArrowLeft size={18}/></button><div className="public-profile-cover">{publicProfile.cover_url&&<button type="button" className="public-profile-cover-button" onClick={()=>setImagePreview({src:publicProfile.cover_url,alt:(publicProfile.display_name||publicProfile.username||"Member")+" cover photo"})} aria-label="Open cover photo"><img src={publicProfile.cover_url} alt="Cover photo"/></button>}</div>{publicProfile.avatar_url&&<button type="button" className="public-profile-avatar-button" onClick={()=>setImagePreview({src:publicProfile.avatar_url,alt:(publicProfile.display_name||publicProfile.username||'Member')+' profile photo'})} aria-label="Open profile photo"><img src={publicProfile.avatar_url} className="public-profile-avatar" alt="Profile"/></button>}<h2>{publicProfile.display_name||publicProfile.username||'Community member'} {publicProfile.is_verified&&<BadgeCheck size={20} className={(publicProfile.id === PLATFORM_ADMIN_USER_ID ? 'admin-verified-badge' : 'verified-badge')}/>}</h2><p className="profile-handle">@{publicProfile.username||'member'}</p><p>{publicProfile.bio||'No bio added yet.'}</p><p className="profile-location"><MapPin size={15}/>{publicProfile.city||'Calabar, Cross River'}</p><div className="profile-follow-counts"><button onClick={()=>void openFollowList('followers',publicProfile)}><b>{publicProfile.followers_count||0}</b> Followers</button><button onClick={()=>void openFollowList('following',publicProfile)}><b>{publicProfile.following_count||0}</b> Following</button><span><b>{publicProfile.order_count||0}</b> Enquiries</span></div>{(publicProfile.id===user?.userId||publicProfile.id===user?.id)&&<button className="ghost-btn full-btn" onClick={async()=>{try{const r=await api.get('/api/profile');const saved=r.data?.item||publicProfile;const {data:coverRow}=await supabase.from('profiles').select('cover_url').eq('id',user?.userId||user?.id).maybeSingle();setProfile({...saved,cover_url:coverRow?.cover_url||'',city:cityFromLocation(saved.city||saved.location||'Calabar')||'Calabar',state:saved.state||inferNigeriaState(saved.location||saved.city||'')||'Cross River'});}catch{setProfile(publicProfile);}setShowProfile(true);}}>Edit profile</button>}{publicProfile.id!==user?.userId&&publicProfile.id!==user?.id&&<button className="primary-btn full-btn" onClick={()=>void toggleFollow(publicProfile.id)}>{isFollowingProfile?'Following · Unfollow':'Follow member'}</button>}{publicProfile.id!==user?.userId&&publicProfile.id!==user?.id&&<button className="ghost-btn full-btn" onClick={()=>{setReportTarget({type:'profile',id:publicProfile.id,label:'member profile'});setReportText('');setPublicProfile(null);}}>Report this profile <ShieldCheck size={16}/></button>}<div className="profile-content-tabs-wrap" onTouchStart={e=>{communityTouchStartX.current=e.touches[0]?.clientX??null;}} onTouchEnd={e=>{const x=communityTouchStartX.current;communityTouchStartX.current=null;if(x===null)return;const dx=e.changedTouches[0].clientX-x;if(Math.abs(dx)<65)return;if(dx>0)setProfileContentTab('posts');else setProfileContentTab('listings');}}><div className="community-x-tabs profile-content-tabs" role="tablist" aria-label="Profile content"><button role="tab" aria-selected={profileContentTab==='posts'} className={profileContentTab==='posts'?'active':''} onClick={()=>setProfileContentTab('posts')}>Posts</button><button role="tab" aria-selected={profileContentTab==='listings'} className={profileContentTab==='listings'?'active':''} onClick={()=>setProfileContentTab('listings')}>Marketplace listings</button></div>{profileContentTab==='posts'?<div className="profile-tab-content">{(publicProfile.posts||[]).map((post:any)=><article className="member-item profile-post-item" key={post.id} onClick={()=>{setPublicProfile(null);void openPost({...post,author:publicProfile.display_name||publicProfile.username,username:publicProfile.username,author_id:publicProfile.id,avatar_url:publicProfile.avatar_url,is_verified:publicProfile.is_verified});}}><div className="profile-post-author"><button type="button" className="feed-avatar feed-avatar-button" aria-label="View profile photo" onClick={e=>{e.stopPropagation();if(publicProfile.avatar_url)setImagePreview({src:publicProfile.avatar_url,alt:(publicProfile.display_name||publicProfile.username||'Member')+' profile photo'});}}>{publicProfile.avatar_url?<img src={publicProfile.avatar_url} alt=""/>:(publicProfile.display_name||publicProfile.username||'M').slice(0,1).toUpperCase()}</button><div><b>{publicProfile.display_name||publicProfile.username||'Community member'} {publicProfile.is_verified&&<BadgeCheck size={14} className={(publicProfile.id===PLATFORM_ADMIN_USER_ID?'admin-verified-badge':'verified-badge')}/>}</b><small>@{publicProfile.username||'username'} · {post.created_at?new Date(post.created_at).toLocaleDateString():'Recently'}</small></div></div><p>{renderPostText(post.text)}</p>{post.image_url&&<img className="post-photo" src={post.image_url} alt="Post" onClick={e=>{e.stopPropagation();setImagePreview({src:post.image_url,alt:"Community post photo"});}}/>}<div className="profile-post-actions" onClick={e=>e.stopPropagation()}><button type="button" className={"profile-post-action "+(post.liked_by_me?"is-liked":"")} aria-label="Like post" onClick={()=>void toggleLike({...post,author:publicProfile.display_name||publicProfile.username,username:publicProfile.username,author_id:publicProfile.id,avatar_url:publicProfile.avatar_url,is_verified:publicProfile.is_verified})}><Heart size={18} fill={post.liked_by_me?"currentColor":"none"}/><span>{post.like_count||0}</span></button><button type="button" className="profile-post-action" aria-label="Report post" onClick={()=>{setReportTarget({type:"community_post",id:post.id,label:"community post"});setReportText("");setPublicProfile(null);}}><ShieldCheck size={18}/><span>Report</span></button>{((user?.email||"").toLowerCase()==="princewillobongha@gmail.com"||post.author_id===user?.userId||post.author_id===user?.id)&&<button type="button" className="profile-post-action profile-post-delete" aria-label="Delete post" onClick={()=>void deletePost({...post,author:publicProfile.display_name||publicProfile.username,username:publicProfile.username,author_id:publicProfile.id,avatar_url:publicProfile.avatar_url,is_verified:publicProfile.is_verified})}><span>Delete</span></button>}<button type="button" className="profile-post-action profile-post-share" aria-label="Share post" title="Share post" onClick={()=>void shareCommunityPost({...post,author:publicProfile.display_name||publicProfile.username,username:publicProfile.username,author_id:publicProfile.id,avatar_url:publicProfile.avatar_url,is_verified:publicProfile.is_verified})}><Share2 size={18}/><span>Share</span></button></div></article>)}{!(publicProfile.posts||[]).length&&<p className="profile-tab-empty">No public posts yet.</p>}</div>:<div className="profile-tab-content">{(publicProfile.listings||[]).map((listing:any)=><article className="profile-listing-item" key={listing.id} onClick={()=>{profileListingReturnRef.current=publicProfile;setPublicProfile(null);setSelectedListing(listings.find((x:any)=>x.id===listing.id)||listing);}}>{listing.image&&<img src={listing.image} alt={listing.title}/>}<div><h4>{listing.title}</h4><b>{money(listing.price)}</b><p>{listing.description}</p><small>{listing.location}</small></div></article>)}{!(publicProfile.listings||[]).length&&<p className="profile-tab-empty">No marketplace listings yet.</p>}</div>}</div></div></div>}
      {showKycGate && <div className="modal-backdrop kyc-gate-backdrop" role="presentation" onClick={()=>setShowKycGate(false)}><section className="modal form-modal kyc-gate-modal" role="dialog" aria-modal="true" aria-labelledby="kyc-gate-title" onClick={e=>e.stopPropagation()}><div className="kyc-gate-icon"><ShieldCheck size={28}/></div><span className="eyebrow muted">TRUST & SAFETY</span><h2 id="kyc-gate-title">KYC approval is required to publish</h2><p>You tried to publish {kycGateAction}. To help keep Fapreski safe and trustworthy, verify your identity once before publishing marketplace listings, jobs, or opportunities. If your KYC is already approved, you do not need to submit it again.</p>{kycSubmission?.status==='pending'?<div className="kyc-gate-status"><b>Your KYC is awaiting review.</b><p>You can publish once your identity verification is approved. We’ll notify you when a decision is made.</p></div>:kycSubmission?.status==='rejected'?<div className="kyc-gate-status"><b>Your KYC needs an update.</b><p>{kycSubmission.admin_note||'Open KYC to review your details and submit an update.'}</p></div>:<div className="kyc-gate-status"><b>You haven’t completed KYC yet.</b><p>Open the KYC page, complete the required details, and upload your NIN card photo and face photo for verification.</p></div>}<div className="kyc-gate-actions"><button className="ghost-btn" onClick={()=>setShowKycGate(false)}>Not now</button><button className="primary-btn" onClick={()=>{setShowKycGate(false);setMenuOpen(false);setActive('KYC');}}>{kycSubmission?.status==='pending'?'View KYC status':kycSubmission?.status==='rejected'?'Update KYC details':'Enter KYC'} <ChevronRight size={16}/></button></div></section></div>}
      {showGroupComposer && selectedGroup && <div className="modal-backdrop" onClick={()=>setShowGroupComposer(false)}><div className="modal form-modal group-composer-modal" onClick={e=>e.stopPropagation()}><button className="modal-close" onClick={()=>setShowGroupComposer(false)}><X size={18}/></button><span className="eyebrow muted">{selectedGroup.name}</span><h2>Share with the group</h2><textarea rows={5} data-mention-target="group" value={groupPostText} onChange={e=>{setGroupPostText(e.target.value);void updateMentionSuggestions(e.target.value,e.target.selectionStart,'group');}} placeholder="What's happening in this group? Type @ to mention a member."/>{mentionTarget==='group'&&mentionSuggestions.length>0&&<div className="admin-mention-suggestions">{mentionSuggestions.map((p:any)=><button type="button" key={p.id} onClick={()=>chooseMention(p)}>{p.avatar_url?<img src={p.avatar_url} alt=""/>:<span className="admin-mention-avatar">{(p.display_name||p.username||'M').slice(0,1).toUpperCase()}</span>}<span><b>{p.display_name||p.username||'Member'}</b><small>@{p.username||'member'}</small></span></button>)}</div>}<label className="ghost-btn group-photo-picker">Add photo<input type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>setGroupPostImage(e.target.files?.[0]||null)}/></label>{groupPostImage&&<small>{groupPostImage.name}</small>}<button className="primary-btn full-btn" disabled={busy||(!groupPostText.trim()&&!groupPostImage)} onClick={()=>void createGroupPost()}>{busy?'Publishing…':'Publish to group'}</button></div></div>}
      {showPollForm && selectedGroup && <div className="modal-backdrop" onClick={()=>setShowPollForm(false)}><div className="modal form-modal group-poll-modal" onClick={e=>e.stopPropagation()}><button className="modal-close" onClick={()=>setShowPollForm(false)}><X size={18}/></button><span className="eyebrow muted">{selectedGroup.name}</span><h2>Create a poll</h2><label>Poll question<input value={pollQuestion} onChange={e=>setPollQuestion(e.target.value)} maxLength={500} placeholder="What should the group decide?" required/></label><div className="poll-option-editor"><b>Answer options</b>{pollOptions.map((option,index)=><div className="poll-option-input" key={index}><input value={option} maxLength={120} onChange={e=>setPollOptions(items=>items.map((v,i)=>i===index?e.target.value:v))} placeholder={'Option '+(index+1)} required/><button type="button" className="text-link danger-link" disabled={pollOptions.length<=2} onClick={()=>setPollOptions(items=>items.filter((_,i)=>i!==index))} aria-label="Remove option"><X size={16}/></button></div>)}{pollOptions.length<6&&<button type="button" className="ghost-btn" onClick={()=>setPollOptions(items=>[...items,''])}><Plus size={16}/> Add option</button>}</div><button className="primary-btn full-btn" disabled={pollBusy||!pollQuestion.trim()||pollOptions.filter(x=>x.trim()).length<2} onClick={()=>void createGroupPoll()}>{pollBusy?'Publishing poll…':'Publish poll'}</button></div></div>}
      {showGroupForm && <div className="modal-backdrop" onClick={()=>setShowGroupForm(false)}><div className="modal form-modal" onClick={e=>e.stopPropagation()}><button className="modal-close" onClick={()=>setShowGroupForm(false)}><X size={18}/></button><h2>Create a group</h2><label>Group name<input value={groupName} onChange={e=>setGroupName(e.target.value)} required/></label><label>Description<textarea value={groupDescription} onChange={e=>setGroupDescription(e.target.value)}/></label><label>Group profile picture<input type="file" accept="image/*" onChange={e=>setGroupImage(e.target.files?.[0]||null)}/></label>{groupImage&&<small>{groupImage.name}</small>}<button className="primary-btn full-btn" disabled={busy} onClick={()=>void createGroup()}>{busy?'Creating…':'Create group'}</button></div></div>}
      {showListingForm && (
        <div
          className="modal-backdrop listing-create-backdrop"
          onClick={() => setShowListingForm(false)}
        >
          <div className="modal form-modal listing-create-fullscreen" role="dialog" aria-modal="true" aria-label="Create marketplace listing" onClick={e => e.stopPropagation()}>
            <button
              className="modal-close"
              onClick={() => setShowListingForm(false)}
            >
              <X size={18} />
            </button>
            <span className="eyebrow muted">NIGERIA MARKETPLACE</span>
            <h2>Create a listing</h2>
            <p>Reach buyers in your city and across Nigeria.</p>
            <form
              onSubmit={e => {
                e.preventDefault();
                saveListing();
              }}
            >
              <label>
                Listing title
                <input
                  required
                  value={form.title}
                  onChange={e => setForm({ ...form, title: e.target.value })}
                  placeholder="What are you offering?"
                />
              </label>
              <div className="form-row">
                <label>
                  Category
                  <select
                    value={form.category}
                    onChange={e =>
                      setForm({ ...form, category: e.target.value })
                    }
                  >
                                        <option>Food & Restaurants</option>
                    <option>Fashion & Clothing</option>
                    <option>Electronics & Gadgets</option>
                    <option>Beauty & Personal Care</option>
                    <option>Repairs & Professional Services</option>
                                                          </select>
                </label>
                <label>
                  Price
                  <input
                    value={form.price}
                    onChange={e => setForm({ ...form, price: e.target.value })}
                    placeholder="e.g. ₦15,000"
                  />
                </label>
              </div>
              <div className="form-row">
                <label>State in Nigeria
                  <select value={form.state} onChange={e=>setForm({...form,state:e.target.value,location:form.city+', '+e.target.value})} required>
                    {NIGERIAN_STATES.map(state=><option key={state} value={state}>{state==='FCT'?'Abuja (FCT)':state}</option>)}
                  </select>
                </label>
                <label>City / LGA / Area
                  <input value={form.city} onChange={e=>setForm({...form,city:e.target.value,location:e.target.value+', '+form.state})} placeholder="e.g. Calabar, Ikeja, Wuse" required/>
                </label>
              </div>
              <label>
                Listing photos (select multiple)
                <input type="file" accept="image/*" multiple onChange={e=>setListingImage(Array.from(e.target.files||[]))} />
                {listingImage.length>0&&<small>{listingImage.length} photo(s) selected</small>}
              </label>
              <label>
                Description
                <textarea
                  required
                  rows={3}
                  value={form.description}
                  onChange={e =>
                    setForm({ ...form, description: e.target.value })
                  }
                  placeholder="Tell people a little more..."
                />
              </label>
              <p className="fine-print">Your listing stays available until you mark it sold or remove it. Contact seller is enabled only for verified sellers.</p>
              <button className="primary-btn full-btn" disabled={busy}>
                {busy ? 'Publishing…' : 'Publish listing'}{' '}
                <ArrowUpRight size={16} />
              </button>
            </form>
          </div>
        </div>
      )}
      {showPostForm && (
        <div className="modal-backdrop community-post-compose-backdrop" onClick={() => setShowPostForm(false)}>
          <section className="community-post-compose-modal" role="dialog" aria-modal="true" aria-label="Create community post" onClick={e => e.stopPropagation()}>
            <form
              className="community-post-x-form"
              onSubmit={e => {
                e.preventDefault();
                publishPost();
              }}
            >
              <header className="community-post-compose-header">
                <button type="button" className="community-post-compose-close" onClick={() => {setShowPostForm(false);setPostImage(null);}} aria-label="Close post composer">
                  <X size={24} />
                </button>
                <span className="community-post-compose-spacer" />
                <button type="submit" className="community-post-submit" disabled={busy || !postText.trim()}>
                  {busy ? 'Posting…' : 'Post'}
                </button>
              </header>
              <div className="community-post-compose-body">
                <div className="community-post-compose-editor">
                  <textarea
                    rows={5}
                    required
                    value={postText}
                    data-mention-target="community"
                    onChange={e => {setPostText(e.target.value);void updateMentionSuggestions(e.target.value,e.target.selectionStart,'community');}}
                    placeholder="What's happening?"
                    aria-label="What's happening?"
                  />
                  {mentionTarget==='community'&&mentionSuggestions.length>0&&<div className="admin-mention-suggestions">{mentionSuggestions.map((p:any)=><button type="button" key={p.id} onClick={()=>chooseMention(p)}>{p.avatar_url?<img src={p.avatar_url} alt=""/>:<span className="admin-mention-avatar">{(p.display_name||p.username||'M').slice(0,1).toUpperCase()}</span>}<span><b>{p.display_name||p.username||'Member'}</b><small>@{p.username||'member'}</small></span></button>)}</div>}
                  {postImagePreview && (
                    <div className="community-post-image-preview">
                      <img src={postImagePreview} alt="Selected post attachment" />
                      <button type="button" onClick={() => setPostImage(null)} aria-label="Remove attached image"><X size={18}/></button>
                    </div>
                  )}
                </div>
              </div>
              <footer className="community-post-compose-footer">
                <label className="community-post-image-picker" aria-label="Add image to post" title="Add image">
                  <ImagePlus size={23}/>
                  <input type="file" accept="image/*" onChange={e=>setPostImage(e.target.files?.[0]||null)} />
                </label>
                <span className="community-post-compose-hint">Add a photo to your update</span>
              </footer>
            </form>
          </section>
        </div>
      )}
      {selectedListing && (
        <div
          className="modal-backdrop listing-detail-fullscreen-backdrop"
          onClick={() => {setSelectedListing(null);if(profileListingReturnRef.current){setPublicProfile(profileListingReturnRef.current);profileListingReturnRef.current=null;}}}
        >
          <div
            className="modal detail-modal listing-detail-fullscreen-modal"
            onClick={e => e.stopPropagation()}
          >
            <button
              className="modal-close"
              onClick={() => {setSelectedListing(null);if(profileListingReturnRef.current){setPublicProfile(profileListingReturnRef.current);profileListingReturnRef.current=null;}}}
            >
              <ArrowLeft size={18} />
            </button>
            {(selectedListing.images?.length || selectedListing.image) ? <div className="detail-gallery-strip" aria-label="Listing photos">{(selectedListing.images?.length ? selectedListing.images : [selectedListing.image]).map((imageUrl,i)=><button type="button" key={imageUrl+i} className="detail-gallery-slide" onClick={()=>setImagePreview({src:imageUrl,alt:selectedListing.title+' photo '+(i+1)})} aria-label={'View '+selectedListing.title+' photo '+(i+1)}><img className="detail-image" src={imageUrl} alt={selectedListing.title+' photo '+(i+1)}/><span>{i+1} / {selectedListing.images?.length || 1}</span></button>)}</div> : <div className="detail-image listing-no-image">No product photo uploaded</div>}
            <span className="eyebrow muted">
              {selectedListing.category} · LOCAL LISTING
            </span>
            <h2>{selectedListing.title}</h2>
            {selectedListing.sale_status==='sold'&&<span className="sold-status-inline">SOLD</span>}
            <div className="detail-price">{money(selectedListing.price)}</div>
            {selectedListing.vendor_owner_id===(user?.userId||user?.id)&&<button className="listing-status-button" onClick={()=>void markListingSold(selectedListing)}>{selectedListing.sale_status==='sold'?'Mark available again':'Mark as SOLD'}</button>}
            <p>{selectedListing.description}</p>
            <div className="detail-meta">
              <MapPin size={16} />
              {selectedListing.location || 'Location not provided'}
            </div>
            <div className="detail-meta listing-detail-vendor"><Store size={16}/><button className="vendor-name-link" onClick={()=>selectedListing.vendor_owner_id&&void openPublicProfile(selectedListing.vendor_owner_id)}>{selectedListing.vendor||'Local vendor'}</button>{selectedListing.is_verified&&<BadgeCheck size={17} className={(selectedListing.vendor_owner_id === PLATFORM_ADMIN_USER_ID ? 'admin-verified-badge' : 'verified-badge')} aria-label="Verified seller"/>}</div>

            <button className="ghost-btn full-btn" disabled={selectedListing.sale_status==='sold'} onClick={() => void addToCart(selectedListing)}>{selectedListing.sale_status==='sold'?'Sold · unavailable':'Add to cart'} <ShoppingCart size={16}/></button>
            <button
              className="primary-btn full-btn"
              disabled={selectedListing.sale_status==='sold'}
              onClick={() => void contactSeller(selectedListing)}
            >
              <MessageCircle size={17} /> {selectedListing.sale_status==='sold'?'Item sold':'Contact seller'}
            </button>
            <button className="ghost-btn full-btn" onClick={()=>{setReportTarget({type:'marketplace_listing',id:selectedListing.id,label:'marketplace listing',listingTitle:selectedListing.title});setReportText('');setSelectedListing(null);}}>Report listing <ShieldCheck size={16}/></button>
            <small className="fine-print">
              Always verify details with the seller before making payment.
            </small>
          </div>
        </div>
      )}
      {sharingPost && <PostShareSheet post={sharingPost} userId={user?.userId||user?.id} onClose={()=>setSharingPost(null)} onNotice={message=>setNotice(message)}/>}
      <nav className="bottom-nav" aria-label="Primary navigation">
        <button type="button" aria-label="Home" title="Home" className={active==='Discover'?'active':''} onClick={()=>{setActive('Discover');setSelectedGroup(null);setMemberPanel(null);}}><House size={23}/></button>
        <button type="button" aria-label="Community" title="Community" className={active==='Community'?'active':''} onClick={()=>{setActive('Community');setSelectedGroup(null);setMemberPanel(null);}}><UsersRound size={23}/></button>
        <button type="button" aria-label="Marketplace" title="Marketplace" className={active==='Marketplace'?'active':''} onClick={()=>{setActive('Marketplace');setSelectedGroup(null);setMemberPanel(null);}}><ShoppingBag size={23}/></button>
        <button type="button" aria-label="Notifications" title="Notifications" className={memberPanel==='notifications'?'active':''} onClick={()=>void openMemberPanel('notifications')}><Bell size={23}/>{unreadNotifications>0&&<i className="bottom-notification-count" aria-label={unreadNotifications+' unread notifications'}>{unreadNotifications>99?'99+':unreadNotifications}</i>}</button>
        <button type="button" aria-label="Chats" title="Chats" className={active==='Chats'?'active':''} onClick={()=>{setMemberPanel(null);setActive('Chats');}}><MessageCircle size={23}/>{unreadChats>0&&<i className="bottom-chat-count" aria-label={unreadChats+' unread chats'}>{unreadChats>99?'99+':unreadChats}</i>}</button>
      </nav>
      <footer className="site-footer">
        <div className="site-footer-copy"><span>© 2026 Fapreski</span><span>Built for local discovery across Nigeria.</span></div>
        <nav className="site-footer-links" aria-label="Platform information and contact">
          <button type="button" onClick={() => setShowAbout(true)}>About</button>
          <button type="button" onClick={() => setShowTerms(true)}>Terms of Service</button>
          <a href="mailto:Princewillobongha@gmail.com">Contact</a>
          <button type="button" onClick={() => setNotice('Safety first: report suspicious listings and never share your passwords or one-time codes.')}>Safety & trust</button>
        </nav>
      </footer>
    </div>
  );
}
function ListingGrid({
  items,
  onOpen,
  onContact,
  onOpenSeller,
  onMarkSold,
  onDelete,
  currentUserId,
  isAdmin = false,
  discovery = false,
}: {
  items: Listing[];
  onOpen: (l: Listing) => void;
  onContact: (item: Listing) => void;
  onOpenSeller: (id: string) => void;
  onMarkSold: (item:Listing) => void;
  onRate?: (item: Listing, rating: number) => void;
  currentUserId?: string;
  isAdmin?: boolean;
  discovery?: boolean;
  onDelete: (id:string) => void;
}) {
  return (
    <div className={'listing-grid' + (discovery ? ' listing-grid-discovery' : '')}>
      {items.map((item, _i) => (
        <article className="listing-card" key={item.id}>
          <button
            className="listing-image"
            onClick={() => onOpen(item)}
            aria-label={'View ' + item.title}
          >
            {item.image ? <img src={item.image} alt={item.title} loading="lazy" decoding="async"/> : <span className="listing-no-image">No photo uploaded</span>}
            <span className="listing-tag">{item.category}</span>
            {item.sale_status==='sold'&&<span className="listing-sold-badge">SOLD</span>}
          </button>
          <div className="listing-body">
            <div className="listing-vendor">
              <button className="vendor-avatar vendor-profile-button" onClick={()=>item.vendor_owner_id&&onOpenSeller(item.vendor_owner_id)} aria-label={'View '+item.vendor+' profile'}>{item.vendor_avatar_url?<img src={item.vendor_avatar_url} alt="" loading="lazy"/>:item.vendor.slice(0,1)}</button>
              <button className="vendor-name-link" onClick={()=>item.vendor_owner_id&&onOpenSeller(item.vendor_owner_id)}>{item.vendor}</button>{item.is_verified?<BadgeCheck size={15} className={(item.vendor_owner_id === PLATFORM_ADMIN_USER_ID ? 'admin-verified-badge' : 'verified-badge')} aria-label="Verified seller"/>:<span className="not-verified-badge">Not Verified</span>}
            </div>
            <button className="listing-title" onClick={() => onOpen(item)}>
              {item.title}
            </button>
            <p>{item.description}</p>
            <div className="listing-location">
              <MapPin size={14} />
              {item.location}
            </div>
            {item.availability_note&&<p className="listing-availability">{item.availability_note}</p>}
            {item.available_until&&<small className="listing-availability">Available until {new Date(item.available_until).toLocaleString()}</small>}
            <small className="listing-order-count">{item.order_count||0} enquiries</small>
            <div className="listing-bottom">
              <b>{money(item.price)}</b>
              <div className="listing-actions"><button className="listing-contact-button" disabled={item.sale_status==='sold'} onClick={() => onContact(item)} aria-label="Contact seller">{item.sale_status==='sold'?'Sold':<MessageCircle size={16}/>}</button>{(item.vendor_owner_id===currentUserId||isAdmin)&&<>{item.vendor_owner_id===currentUserId&&<button className="listing-status-button" onClick={()=>void onMarkSold(item)} aria-label={item.sale_status==='sold'?'Mark available':'Mark sold'}>{item.sale_status==='sold'?'Mark available':'Mark sold'}</button>}<button className="listing-delete-button" onClick={()=>onDelete(item.id)} aria-label={isAdmin?'Admin delete listing':'Delete my listing'} title={isAdmin?'Admin delete listing':'Delete listing'}>Delete</button></>}</div>
            </div>
          </div>
        </article>
      ))}
    </div>
  );
}