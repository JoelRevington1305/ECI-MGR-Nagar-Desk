import { useState } from "react";
import { Pencil, Plus, Trash2, Globe2 } from "lucide-react";
import { websiteMinistries } from "./websiteMinistries";
import { slots, galleryCategories, videoCategories } from "./websitePlacementPolicy";
import { availableDestinations, destinations, getPublications, publicationDraft, publicationLabel, publicationRequest } from "./mediaUiModel";
import { Modal, Field, Alert, INPUT, PRIMARY, SECONDARY, ICON_BUTTON, DANGER } from "./mediaUi";

export default function WebsitePlacementControls({row,active,busy,error,onClose,onSubmit,assetTarget=""}) {
  const entries=getPublications(row).filter(p=>!assetTarget||(p.surface==="asset"&&p.target===assetTarget));
  const [draft,setDraft]=useState(()=>active ? publicationDraft(row,null,assetTarget) : null);
  const [remove,setRemove]=useState(null);
  const [validation,setValidation]=useState("");
  const choices=availableDestinations(row);
  const canAdd=choices.some(s=>s==="asset"?Object.keys(slots).some(k=>!entries.some(p=>p.surface==="asset"&&p.target===k)):!entries.some(p=>p.surface===s));
  const set=(key,value)=>{setValidation("");setDraft(d=>({...d,[key]:value}));};
  function choose(surface) {
    const existing=entries.find(e=>e.surface===surface&&surface!=="asset");
    setValidation("");
    setDraft(existing?publicationDraft(row,existing):{surface,target:surface==="asset"?"":"archive",slug:"",category:"",caption:"",consent:false,editing:false});
  }
  function submit(e) {
    e.preventDefault();
    try { const req=publicationRequest(row,draft);setValidation("");onSubmit(req); }
    catch(err){setValidation(err.message);}
  }
  function removePublication() {
    try {const req=publicationRequest(row,remove,false);setValidation("");onSubmit(req);}
    catch(err){setValidation(err.message);}
  }
  return <Modal title="Website publication" description={row.title} busy={busy} onClose={onClose}>
    {entries.length>0 && <section className="space-y-2">
      <h3 className="text-xs font-bold text-[var(--text-secondary)]">Current publications</h3>
      <div className="divide-y divide-[var(--border-soft)] overflow-hidden rounded-xl border border-[var(--border)]">
        {entries.map(p=><div key={p.surface+":"+p.target} className="flex items-center gap-1 px-3 py-2">
          <Globe2 size={15} className="shrink-0 text-[var(--text-muted)]"/>
          <div className="min-w-0 flex-1 pl-1"><p className="break-words text-xs font-semibold">{publicationLabel(p)}</p><p className="break-words text-xs text-[var(--text-muted)]">{p.caption}</p></div>
          {active&&<button type="button" title="Edit publication" aria-label={"Edit "+publicationLabel(p)} className={ICON_BUTTON} disabled={busy} onClick={()=>{setDraft(publicationDraft(row,p));setRemove(null);setValidation("");}}><Pencil size={15}/></button>}
          <button type="button" title="Remove publication" aria-label={"Remove "+publicationLabel(p)} className={ICON_BUTTON+" hover:text-rose-600"} disabled={busy} onClick={()=>{setRemove(p);setValidation("");}}><Trash2 size={15}/></button>
        </div>)}
      </div>
    </section>}
    {!active&&<p className="rounded-xl bg-[var(--surface-subtle)] p-3 text-xs text-[var(--text-secondary)]">This source ministry is inactive. You can remove existing publications but cannot create or edit one.</p>}
    {remove ? <div className="space-y-3 rounded-xl border border-rose-500/20 p-3">
      <p className="text-sm">Remove <strong>{publicationLabel(remove)}</strong>? The original file and other publications will remain.</p>
      {(error||validation)&&<Alert>{validation||error}</Alert>}
      <div className="flex flex-wrap justify-end gap-2"><button type="button" className={SECONDARY} disabled={busy} onClick={()=>setRemove(null)}>Cancel</button><button type="button" className={DANGER} disabled={busy} onClick={removePublication}>{busy?"Removing...":"Remove"}</button></div>
    </div> : active && draft ? <form onSubmit={submit} className="space-y-3">
      {entries.length>0&&<div className="flex items-center justify-between gap-2"><h3 className="text-xs font-bold text-[var(--text-secondary)]">{draft.editing?"Edit publication":"Add publication"}</h3>{draft.editing&&!assetTarget&&canAdd&&<button type="button" className="flex items-center gap-1 text-xs font-semibold underline" disabled={busy} onClick={()=>{setDraft(publicationDraft(row));setValidation("");}}><Plus size={13}/>New publication</button>}</div>}
      <Field label="Destination"><select className={INPUT} value={draft.surface} disabled={busy||draft.editing||!!assetTarget} onChange={e=>choose(e.target.value)}>{choices.map(v=><option key={v} value={v}>{destinations[v]}</option>)}</select></Field>
      {draft.surface==="asset" ? <>
        <Field label="Website position"><select required className={INPUT} value={draft.target} disabled={busy||draft.editing||!!assetTarget} onChange={e=>{const existing=entries.find(p=>p.surface==="asset"&&p.target===e.target.value);if(existing)setDraft(publicationDraft(row,existing));else set("target",e.target.value);}}><option value="">Choose position</option>{Object.entries(slots).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></Field>
        <p className="text-xs text-[var(--text-muted)]">Publishing replaces the image in this position, if one is already assigned.</p>
      </>:<>
        <Field label="Website ministry"><select required className={INPUT} value={draft.slug} disabled={busy} onChange={e=>set("slug",e.target.value)}><option value="">Choose ministry</option>{draft.surface!=="ministry"&&<option value="church">Church-wide</option>}{websiteMinistries.map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></Field>
        {(draft.surface==="album"||draft.surface==="video")&&<Field label="Category"><select required className={INPUT} value={draft.category||""} disabled={busy} onChange={e=>set("category",e.target.value)}><option value="">Choose category</option>{(draft.surface==="album"?galleryCategories:videoCategories).map(v=><option key={v}>{v}</option>)}</select></Field>}
      </>}
      {draft.surface==="album"&&<p className="text-xs text-[var(--text-muted)]">Photos with the same ministry, category and month/year form one album.</p>}
      <Field label={draft.surface==="video"?"Public title":"Public caption"}><input required className={INPUT} maxLength={200} disabled={busy} value={draft.caption} onChange={e=>set("caption",e.target.value)}/></Field>
      <label className="flex gap-2 text-xs leading-relaxed text-[var(--text-secondary)]"><input type="checkbox" checked={draft.consent} required disabled={busy} onChange={e=>set("consent",e.target.checked)} className="mt-0.5 shrink-0 accent-[var(--accent)]"/>I have permission to share this media and its caption publicly.</label>
      {(error||validation)&&<Alert>{validation||error}</Alert>}
      <div className="flex flex-wrap justify-end gap-2 pt-1"><button type="button" className={SECONDARY} disabled={busy} onClick={onClose}>Cancel</button><button className={PRIMARY} disabled={busy||!draft.consent}>{busy?"Saving...":draft.editing?"Save changes":"Publish"}</button></div>
    </form>:null}
  </Modal>;
}
