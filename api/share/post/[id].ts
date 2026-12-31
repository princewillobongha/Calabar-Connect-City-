type Row = { id:string; text?:string|null; image_url?:string|null; author_id?:string|null; display_name?:string|null; username?:string|null; avatar_url?:string|null };
const escapeHtml=(value:string)=>value.replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]||char));

export default async function handler(req:any,res:any){
  const id=String(req.query?.id||'').trim();
  if(!id){res.status(400).send('Missing post id');return;}

  const forwardedHost=String(req.headers?.['x-forwarded-host']||req.headers?.host||'').split(',')[0].trim();
  const host=forwardedHost.replace(/:\d+$/,'').toLowerCase();
  const allowedPreviewHost=/^calabar-connect-city-[a-z0-9-]+-cdp-esport\.vercel\.app$/.test(host);
  const base=host==='calabar-connect-city.vercel.app'||allowedPreviewHost?'https://'+host:'https://calabar-connect-city.vercel.app';
  const supabaseUrl=process.env.VITE_SUPABASE_URL||'https://moejannssmjupdvkcofw.supabase.co';
  const publishableKey=process.env.VITE_SUPABASE_PUBLISHABLE_KEY||process.env.SUPABASE_ANON_KEY||'sb_publishable_60YiAMNciYl-5UjEj0jYFA_LajRkki3';

  let post:Row|null=null,profile:Row|null=null;
  try{
    const headers={apikey:publishableKey};
    const postResponse=await fetch(supabaseUrl+'/rest/v1/community_posts?id=eq.'+encodeURIComponent(id)+'&select=id,text,image_url,author_id&limit=1',{headers});
    if(postResponse.ok){const rows=await postResponse.json();post=rows?.[0]||null;}
    if(post?.author_id){
      const profileResponse=await fetch(supabaseUrl+'/rest/v1/profiles?id=eq.'+encodeURIComponent(post.author_id)+'&select=display_name,username,avatar_url&limit=1',{headers});
      if(profileResponse.ok){const rows=await profileResponse.json();profile=rows?.[0]||null;}
    }
  }catch{}

  const author=String(profile?.display_name||profile?.username||'FAPRESKI member');
  const username=profile?.username?'@'+profile.username:'';
  const postText=String(post?.text||'See this community post on FAPRESKI').replace(/\s+/g,' ').trim();
  const description=(username+' '+postText).trim().slice(0,260);
  const image=base+'/api/share/post-image/'+encodeURIComponent(id);
  const title=(author+(username?' ('+username+')':'')+' on FAPRESKI').slice(0,180);
  const shareUrl=base+'/share/post/'+encodeURIComponent(id);
  const target=base+'/?post='+encodeURIComponent(id);
  const html='<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="index,follow,max-image-preview:large"><title>'+escapeHtml(title)+'</title><meta name="description" content="'+escapeHtml(description)+'"><link rel="canonical" href="'+escapeHtml(shareUrl)+'"><meta property="og:type" content="article"><meta property="og:site_name" content="FAPRESKI"><meta property="og:title" content="'+escapeHtml(title)+'"><meta property="og:description" content="'+escapeHtml(description)+'"><meta property="og:url" content="'+escapeHtml(shareUrl)+'"><meta property="og:image" content="'+escapeHtml(image)+'"><meta property="og:image:secure_url" content="'+escapeHtml(image)+'"><meta property="og:image:type" content="image/png"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="Post by '+escapeHtml(author)+' on FAPRESKI"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="'+escapeHtml(title)+'"><meta name="twitter:description" content="'+escapeHtml(description)+'"><meta name="twitter:image" content="'+escapeHtml(image)+'"><meta http-equiv="refresh" content="0;url='+escapeHtml(target)+'"></head><body><p>Opening this post on <a href="'+escapeHtml(target)+'">FAPRESKI</a>…</p><script>window.location.replace('+JSON.stringify(target)+')</script></body></html>';
  res.setHeader('Content-Type','text/html; charset=utf-8');
  res.setHeader('Cache-Control','public, s-maxage=300, stale-while-revalidate=600');
  res.status(200).send(html);
}
