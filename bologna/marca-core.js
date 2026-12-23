/* MARCA directory: pure filtering and local meeting-record validation. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.FamBamMarcaCore=api;})(typeof window==='undefined'?this:window,function(){
  'use strict';
  const norm=value=>String(value||'').normalize('NFKD').replace(/[\u0300-\u036f\u064b-\u065f\u0670]/g,'').replace(/[أإآ]/g,'ا').toLowerCase();
  const validId=id=>typeof id==='string'&&/^[a-z0-9][a-z0-9-]{0,99}$/.test(id);
  const safeURL=value=>{try{const u=new URL(value);return u.protocol==='https:'?u.href:'';}catch(_){return '';}};
  function record(value){
    if(!value||typeof value!=='object'||Array.isArray(value))return null;
    const status=['new','visited','followup'].includes(value.status)?value.status:'new';
    const day=['2027-01-13','2027-01-14'].includes(value.day)?value.day:'';
    return {saved:value.saved===true,status,day,notes:typeof value.notes==='string'?value.notes.slice(0,6000):'',contact:typeof value.contact==='string'?value.contact.slice(0,500):'',next:typeof value.next==='string'?value.next.slice(0,1500):'',updatedAt:Number.isFinite(value.updatedAt)&&value.updatedAt>=0?value.updatedAt:0};
  }
  function safeRecords(value){
    const out=Object.create(null);if(!value||typeof value!=='object'||Array.isArray(value))return out;
    for(const [id,item] of Object.entries(value).slice(0,2000)){if(!validId(id))continue;const clean=record(item);if(clean)out[id]=clean;}
    return out;
  }
  function mergeRecords(current,incoming){
    const out=safeRecords(current);
    if(!incoming||typeof incoming!=='object'||Array.isArray(incoming))return out;
    for(const [id,raw]of Object.entries(incoming).slice(0,2000)){
      if(!validId(id))continue;const item=record(raw);if(!item)continue;
      if(!out[id]){out[id]=item;continue;}
      if(item.updatedAt<=out[id].updatedAt)continue;
      const patch={updatedAt:item.updatedAt};
      if(typeof raw.saved==='boolean')patch.saved=item.saved;
      if(['new','visited','followup'].includes(raw.status))patch.status=item.status;
      if(['','2027-01-13','2027-01-14'].includes(raw.day))patch.day=item.day;
      for(const key of ['notes','contact','next'])if(typeof raw[key]==='string')patch[key]=item[key];
      out[id]={...out[id],...patch};
    }
    return out;
  }
  // Company replies (names, offers, prices) are private. They never ship with the site: the owner opens
  // a file on the phone and only this device keeps the cleaned copy. Anything unexpected is dropped.
  const REPLY_STATES=['replied','dropped','away'],PRICE_STATES=['quoted','pending','none'];
  const HALAL_STATES=['certified','claimed','expired','mentioned','unconfirmed'];
  const line=(value,max)=>typeof value==='string'?value.trim().slice(0,max):'';
  const lines=(value,count,max)=>(Array.isArray(value)?value:[]).map(item=>line(item,max)).filter(Boolean).slice(0,count);
  function halal(value){
    if(!value||typeof value!=='object'||!HALAL_STATES.includes(value.status))return null;
    return {status:value.status,text:line(value.text,900)};
  }
  function safeReplies(value){
    if(!value||typeof value!=='object'||Array.isArray(value)||value.type!=='fambam-marca-replies'||value.version!==1||!Array.isArray(value.companies))return null;
    const companies=[],seen=new Set();
    for(const raw of value.companies.slice(0,300)){
      if(!raw||typeof raw!=='object'||!validId(raw.key)||seen.has(raw.key)||!line(raw.name,160))continue;
      seen.add(raw.key);
      const price=raw.price&&typeof raw.price==='object'?raw.price:{};
      companies.push({
        key:raw.key,name:line(raw.name,160),place:line(raw.place,160),state:REPLY_STATES.includes(raw.state)?raw.state:'replied',
        contacts:(Array.isArray(raw.contacts)?raw.contacts:[]).filter(c=>c&&typeof c==='object'&&line(c.name,160)).slice(0,6).map(c=>({name:line(c.name,160),role:line(c.role,200),date:line(c.date,60)})),
        offer:lines(raw.offer,20,600),price:{status:PRICE_STATES.includes(price.status)?price.status:'none',lines:lines(price.lines,30,400)},
        minimum:line(raw.minimum,600),halal:line(raw.halal,900),ask:lines(raw.ask,12,500),note:line(raw.note,900)
      });
    }
    if(!companies.length)return null;
    const meetings=(Array.isArray(value.meetings)?value.meetings:[]).filter(m=>m&&typeof m==='object'&&['2027-01-13','2027-01-14'].includes(m.date)&&/^([01]\d|2[0-3]):[0-5]\d$/.test(m.time)&&line(m.company,160)).slice(0,40)
      .map(m=>({date:m.date,time:m.time,company:line(m.company,160),key:validId(m.key)?m.key:'',place:line(m.place,160),with:line(m.with,160)}))
      .sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time));
    return {type:'fambam-marca-replies',version:1,updated:/^\d{4}-\d{2}-\d{2}$/.test(value.updated)?value.updated:'',notes:lines(value.notes,12,500),meetings,companies};
  }
  function filterCompanies(companies,filters={},records={}){
    const q=norm(filters.query).trim();
    const result=companies.filter(c=>{
      const r=records[c.id]||{};
      if(filters.business&&filters.business!=='all'&&!(c.businesses||[]).includes(filters.business))return false;
      if(filters.category&&filters.category!=='all'&&!(c.categories||[]).includes(filters.category))return false;
      if(filters.priority&&filters.priority!=='all'&&c.priority!==filters.priority)return false;
      if(filters.scope==='selected'&&!c.curated)return false;
      if(filters.scope==='saved'&&!r.saved)return false;
      if(filters.scope==='visited'&&r.status!=='visited')return false;
      if(filters.scope==='followup'&&r.status!=='followup')return false;
      if(filters.day&&filters.day!=='all'&&r.day!==filters.day)return false;
      if(q&&!norm([c.name,...(c.aliases||[]),...(c.categories||[]),...(c.keywords||[]),c.fit?.ar,c.fit?.en,c.products?.ar,c.products?.en,c.catalogue?.hall,c.catalogue?.stand].filter(Boolean).join(' ')).includes(q))return false;
      return true;
    });
    return result.sort((a,b)=>{
      if(filters.sort==='hall'){
        const ah=Number(a.catalogue?.hall)||Infinity,bh=Number(b.catalogue?.hall)||Infinity;
        if(ah!==bh)return ah-bh;
      }
      if(filters.sort!=='name'){const d=({A:1,B:2,C:3}[a.priority]||3)-({A:1,B:2,C:3}[b.priority]||3);if(d)return d;if((a.rank||999)!==(b.rank||999))return(a.rank||999)-(b.rank||999);}
      return a.name.localeCompare(b.name,'en');
    });
  }
  return {norm,validId,safeURL,record,safeRecords,mergeRecords,halal,safeReplies,filterCompanies};
});
