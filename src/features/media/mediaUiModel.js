import { websiteMinistries } from "./websiteMinistries.js";
import { slots, galleryCategories, videoCategories } from "./websitePlacementPolicy.js";

export const destinations = { ministry:"Ministry page", asset:"Website image", album:"Photo album", video:"Video archive" };
export const mediaKind = row => row.mime_type?.startsWith("image/") ? "image" : row.mime_type?.startsWith("video/") ? "video" : "unknown";
export const ministryLabel = slug => slug === "church" ? "Church-wide" : websiteMinistries.find(([key]) => key===slug)?.[1] || slug;
export const isValidPeriod = (id,month,year) => !!id && Number.isInteger(month) && month>=1 && month<=12 && /^\d{4}$/.test(String(year)) && +year>=1900 && +year<=2100;
export function getPublications(row) {
  const p=Array.isArray(row.media_website_publications)?row.media_website_publications[0]:row.media_website_publications;
  const ministry=p?[{surface:"ministry",target:"ministry",slug:p.ministry_slug,caption:p.caption}]:[];
  return [...ministry,...(Array.isArray(row.website_media_placements)?row.website_media_placements:[]).map(v=>({surface:v.surface,target:v.target_key,slug:v.ministry_slug,category:v.category,caption:v.caption}))];
}
export const publicationLabel = p => p.surface==="asset" ? slots[p.target] || p.target :
  [destinations[p.surface],ministryLabel(p.slug),p.category].filter(Boolean).join(" · ");
export function availableDestinations(row) {
  const kind=mediaKind(row);
  return kind==="image"?["ministry","asset","album"]:kind==="video"?["ministry","video"]:[];
}
export function publicationDraft(row,entry=null,assetTarget="") {
  if(entry) return {...entry,consent:false,editing:true};
  const entries=getPublications(row);
  const surface=assetTarget?"asset":availableDestinations(row).find(s=>s==="asset"?Object.keys(slots).some(k=>!entries.some(p=>p.surface==="asset"&&p.target===k)):!entries.some(p=>p.surface===s));
  const existing=assetTarget?entries.find(p=>p.surface==="asset"&&p.target===assetTarget):!surface?entries[0]:null;
  return existing?{...existing,consent:false,editing:true}:{surface,target:assetTarget||(surface==="asset"?"":"archive"),slug:"",category:"",caption:"",consent:false,editing:false};
}
export function publicationRequest(row,draft,published=true) {
  const surface=draft.surface;
  if(!availableDestinations(row).includes(surface)) throw new Error("This media type is not supported for that destination.");
  const path=surface==="ministry"?`/${row.id}/publication`:`/${row.id}/placement`;
  if(surface==="asset"&&!Object.hasOwn(slots,draft.target)) throw new Error("Choose a website position.");
  const target=surface==="asset"?draft.target:"archive";
  if(!published) return {path,body:surface==="ministry"?{published:false}:{published:false,surface,target}};
  if(!draft.consent || typeof draft.caption!=="string" || !draft.caption.trim() || draft.caption.trim().length>200) throw new Error("Enter a public caption and confirm permission to share.");
  const slug=draft.slug;
  if(surface!=="asset" && !(websiteMinistries.some(([key])=>key===slug)||(surface!=="ministry"&&slug==="church"))) throw new Error("Choose the website ministry.");
  if(surface==="album"&&!galleryCategories.includes(draft.category)||surface==="video"&&!videoCategories.includes(draft.category)) throw new Error("Choose a category.");
  const base={published:true,ministryId:String(row.ministry_id),caption:draft.caption.trim()};
  return {path,body:surface==="ministry"?{...base,ministrySlug:slug}:{...base,surface,target,ministrySlug:surface==="asset"?null:slug,category:surface==="asset"?null:draft.category}};
}
export function sizeLabel(bytes) {
  const n=Number(bytes);
  if(!Number.isFinite(n)||n<0) return "Size unavailable";
  return n<1024**2?`${Math.max(1,Math.round(n/1024))} KB`:`${(n/1024**2).toFixed(1)} MB`;
}
