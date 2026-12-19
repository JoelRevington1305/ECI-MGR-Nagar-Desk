import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ChevronLeft, ChevronRight, Eye, Film, Globe2, ImageIcon, Images, MoreHorizontal, Pencil, Plus, RefreshCw, Trash2 } from "lucide-react";
import { useAuth } from "../auth/AuthContext";
import { mediaApi, uploadMedia } from "./mediaService";
import { slots } from "./websitePlacementPolicy";
import WebsitePlacementControls from "./WebsitePlacementControls";
import { getPublications, isValidPeriod, mediaKind, publicationLabel, sizeLabel } from "./mediaUiModel";
import { SURFACE, INPUT, PRIMARY, SECONDARY, ICON_BUTTON, DANGER, Field, Alert, Modal } from "./mediaUi";

const PAGE_SIZE=50;
const months=Array.from({length:12},(_,i)=>new Date(2000,i,1).toLocaleString("en-IN",{month:"long"}));
const accepted="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm";
const sourceGroup=(groups,id)=>groups.find(g=>String(g.id)===String(id));
const isActive=(groups,id)=>sourceGroup(groups,id)?.group_status==="Active";
const groupOptions=groups=>groups.map(g=><option key={g.id} value={String(g.id)}>{g.name}{g.group_status!=="Active"?" (Inactive)":""}</option>);

function Empty({icon:Icon=Images,title,detail,children}) {
  return <div className="flex min-h-52 flex-col items-center justify-center px-4 py-9 text-center">
    <span className="mb-3 grid h-12 w-12 place-items-center rounded-2xl bg-[var(--surface-subtle)] text-[var(--text-muted)]"><Icon size={22}/></span>
    <h3 className="text-sm font-bold">{title}</h3><p className="mt-1 max-w-sm text-xs text-[var(--text-muted)]">{detail}</p>{children&&<div className="mt-4">{children}</div>}
  </div>;
}
function CardMenu({row,busy,onEdit,onDelete}) {
  const [open,setOpen]=useState(false);
  const ref=useRef(null);
  useEffect(()=>{if(!open)return;const close=e=>{if(!ref.current?.contains(e.target))setOpen(false);};
    const key=e=>{if(e.key==="Escape")setOpen(false);};
    document.addEventListener("pointerdown",close);document.addEventListener("keydown",key);
    return()=>{document.removeEventListener("pointerdown",close);document.removeEventListener("keydown",key);};
  },[open]);
  return <div className="relative shrink-0" ref={ref}>
    <button type="button" className={ICON_BUTTON} title="More actions" aria-label={"More actions for "+row.title} aria-expanded={open} disabled={busy} onClick={()=>setOpen(v=>!v)}><MoreHorizontal size={20}/></button>
    {open&&<div className="absolute right-0 top-full z-20 grid w-40 gap-1 rounded-xl border border-[var(--border)] bg-[var(--surface-raised)] p-1.5 text-xs shadow-lg">
      <button type="button" className="flex items-center gap-2 rounded-lg px-3 py-2 text-left hover:bg-[var(--surface-subtle)]" onClick={()=>{setOpen(false);onEdit(row);}}><Pencil size={14}/>Edit details</button>
      <button type="button" className="flex items-center gap-2 rounded-lg px-3 py-2 text-left text-rose-600 hover:bg-rose-500/10 dark:text-rose-300" onClick={()=>{setOpen(false);onDelete(row);}}><Trash2 size={14}/>Delete file</button>
    </div>}
  </div>;
}
function MediaCard({row,active,write,busy,assetTarget,onPreview,onPublish,onEdit,onDelete}) {
  const pubs=getPublications(row);
  const kind=mediaKind(row),isImage=kind==="image";
  const primaryAllowed=write&&(assetTarget?active&&isImage:active||pubs.length>0);
  const [failed,setFailed]=useState(false);useEffect(()=>setFailed(false),[row.url]);
  return <article className={SURFACE+" min-w-0"}>
    <button type="button" title="Preview media" aria-label={"Preview "+row.title} disabled={busy}
      className="group relative grid aspect-[16/10] w-full place-items-center overflow-hidden rounded-t-2xl bg-[var(--surface-subtle)] focus-visible:outline-2 focus-visible:outline-[var(--accent)]" onClick={()=>onPreview(row)}>
      {isImage&&row.url&&!failed?<img src={row.url} alt={row.title} loading="lazy" onError={()=>setFailed(true)} className="h-full w-full object-cover"/>:
        kind==="video"?<Film size={30} className="text-[var(--text-muted)]"/>:<ImageIcon size={30} className="text-[var(--text-muted)]"/>}
      <span className="absolute bottom-2 right-2 flex items-center gap-1 rounded-lg bg-black/60 px-2 py-1 text-[10px] font-semibold text-white"><Eye size={12}/>Preview</span>
    </button>
    <div className="space-y-2 p-3.5">
      <div className="flex min-w-0 items-start justify-between gap-1">
        <div className="min-w-0 flex-1"><p className="truncate text-sm font-bold" title={row.title}>{row.title}</p><p className="mt-1 text-[11px] text-[var(--text-muted)]">{isImage?"Image":kind==="video"?"Video":"Media"} · {sizeLabel(row.size_bytes)}</p></div>
        {write&&!assetTarget&&<CardMenu row={row} busy={busy} onEdit={onEdit} onDelete={onDelete}/>}
      </div>
      <span className={`inline-flex max-w-full items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-semibold ${pubs.length&&active?"bg-emerald-500/10 text-emerald-700 dark:text-emerald-300":"bg-[var(--surface-subtle)] text-[var(--text-muted)]"}`} title={pubs.map(publicationLabel).join("\n")}>
        {pubs.length&&active?<Globe2 size={12}/>:null}{pubs.length?(active?`Published · ${pubs.length}`:`Hidden · ${pubs.length}`):"Private"}
      </span>
      {primaryAllowed&&<button type="button" className={SECONDARY+" w-full text-xs"} disabled={busy} onClick={()=>onPublish(row)}>
        <Globe2 size={14}/>{assetTarget?"Assign image":pubs.length?"Manage publication":"Publish"}
      </button>}
    </div>
  </article>;
}

export default function MediaManagementPage() {
  const {permissions}=useAuth();
  const write=permissions.canWrite("media");
  const [tab,setTab]=useState("library");
  const [groups,setGroups]=useState([]);
  const [groupsLoading,setGroupsLoading]=useState(true);
  const [groupId,setGroupId]=useState("");
  const [month,setMonth]=useState(new Date().getMonth()+1);
  const [year,setYear]=useState(String(new Date().getFullYear()));
  const [page,setPage]=useState(0);
  const [rows,setRows]=useState([]);
  const [listKey,setListKey]=useState("");
  const [listLoading,setListLoading]=useState(false);
  const [assetRows,setAssetRows]=useState([]);
  const [assetLoading,setAssetLoading]=useState(false);
  const [assetError,setAssetError]=useState("");
  const [assetTarget,setAssetTarget]=useState("");
  const [refresh,setRefresh]=useState(0);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [dialogError,setDialogError]=useState("");
  const [progress,setProgress]=useState("");
  const [notice,setNotice]=useState("");
  const [dialog,setDialog]=useState(null);
  const [edit,setEdit]=useState(null);
  const uploadInput=useRef(null),lock=useRef(false);
  const active=isActive(groups,groupId);
  const valid=isValidPeriod(groupId,month,year);
  const currentKey=valid?`${groupId}|${month}|${year}|${page}|${refresh}`:"";
  const items=listKey===currentKey?rows:[];
  const loading=groupsLoading||!!currentKey&&(listLoading||listKey!==currentKey);
  const reload=()=>setRefresh(x=>x+1);
  useEffect(()=>{
    let live=true;
    setGroupsLoading(true);
    mediaApi("/ministries").then(data=>{
      if(!live)return; if(!Array.isArray(data))throw new Error("Unexpected ministry response");
      setGroups(data);setGroupId(id=>data.some(g=>String(g.id)===id)?id:String((data.find(g=>g.group_status==="Active")||data[0])?.id||""));
    }).catch(e=>live&&setError(e.message)).finally(()=>live&&setGroupsLoading(false));
    return()=>{live=false;};
  },[refresh]);

  useEffect(()=>{
    if(tab!=="library"||!currentKey)return;
    let live=true;
    setListLoading(true);setRows([]);setListKey("");
    mediaApi("?"+new URLSearchParams({ministryId:groupId,month,year,page})).then(data=>{
      if(!live)return;if(!Array.isArray(data))throw new Error("Unexpected media response");
      setRows(data);setListKey(currentKey);
      // Populate thumbnails progressively, limiting concurrent signing requests.
      async function thumbnails(){
        for(let i=0;i<data.length&&live;i+=6){
          const batch=await Promise.all(data.slice(i,i+6).filter(r=>mediaKind(r)==="image").map(async r=>{
            try{return [r.id,(await mediaApi(`/${r.id}/view-url`)).url];}catch{return [r.id,null];}
          }));
          if(!live)return;
          const urls=new Map(batch);
          setRows(old=>old.map(r=>urls.has(r.id)?{...r,url:urls.get(r.id)}:r));
        }
      }
      thumbnails();
    }).catch(e=>{if(live){setError(e.message);setRows([]);setListKey(currentKey);}}).finally(()=>live&&setListLoading(false));
    return()=>{live=false;};
  },[tab,currentKey,groupId,month,year,page]);

  useEffect(()=>{
    if(tab!=="assets")return;
    let live=true;setAssetLoading(true);setAssetRows([]);setAssetError("");
    mediaApi("/asset-slots").then(data=>{if(live){if(!Array.isArray(data))throw new Error("Unexpected website assignment response");setAssetRows(data);}}).catch(e=>live&&setAssetError(e.message)).finally(()=>live&&setAssetLoading(false));
    return()=>{live=false;};
  },[tab,refresh]);

  async function run(fn,{inside=false,success=""}={}){
    if(lock.current)return;
    lock.current=true;setBusy(true);setError("");setDialogError("");setNotice("");
    try{await fn();if(success)setNotice(success);}
    catch(e){(inside?setDialogError:setError)(e.message||"Media operation failed");}
    finally{lock.current=false;setBusy(false);setProgress("");}
  }
  const closeDialog=()=>{if(!lock.current){setDialog(null);setDialogError("");setEdit(null);}};
  function openDialog(value){setDialogError("");setDialog(value);}
  function switchTab(next){setTab(next);setAssetTarget("");setError("");setNotice("");}
  function selectAsset(key,source){
    setAssetTarget(key);setTab("library");setError("");setPage(0);
    if(source&&sourceGroup(groups,source.ministry_id)){setGroupId(String(source.ministry_id));setMonth(+source.month);setYear(String(source.year));}
  }
  function upload(e){
    const files=Array.from(e.target.files||[]);e.target.value="";
    if(!write||!active||!valid||!files.length)return;
    const period={ministryId:groupId,month,year:Number(year)};
    run(async()=>{const errors=[];let complete=0;
      for(const file of files){setProgress(`Uploading ${complete+errors.length+1} of ${files.length}: ${file.name}`);
        try{await uploadMedia(file,period);complete++;}catch(err){errors.push(file.name+": "+err.message);}}
      setPage(0);reload();if(errors.length)throw new Error(`${complete} uploaded. ${errors.join("; ")}`);
      setNotice(complete===1?"Image or video uploaded.":`${complete} files uploaded.`);
    });
  }
  const preview=row=>run(async()=>{
    const {url}=await mediaApi(`/${row.id}/view-url`);
    if(!url)throw new Error("Viewing URL unavailable");
    openDialog({kind:"preview",row:{...row,url}});
  });
  function openEdit(row){setEdit({...row,ministryId:String(row.ministry_id),year:String(row.year)});openDialog({kind:"edit",row});}
  const publicationSubmit=req=>run(async()=>{
    if(!write)throw new Error("Read-only access");
    await mediaApi(req.path,"PATCH",req.body);
    setDialog(null);reload();
    if(assetTarget&&req.body.published&&req.body.surface==="asset"&&req.body.target===assetTarget){setAssetTarget("");setTab("assets");}
  },{inside:true,success:req.body.published?"Website publication saved.":"Website publication removed."});

  return <div className="min-w-0 text-[var(--text-primary)]">
    <header className="mb-6 flex flex-wrap items-start justify-between gap-4">
      <div><h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Media Management</h1>
        <p className="mt-2 text-sm text-[var(--text-secondary)]">{write?"Manage ministry media and website publications.":"View ministry media and website publications."}</p></div>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" aria-label="Refresh media" className={SECONDARY} disabled={busy||groupsLoading||tab==="library"&&loading||tab==="assets"&&assetLoading} onClick={()=>{setError("");reload();}}><RefreshCw size={15} className={groupsLoading?"animate-spin":""}/><span className="hidden sm:inline">Refresh</span></button>
        {write&&tab==="library"&&<><input ref={uploadInput} type="file" multiple hidden accept={assetTarget?"image/jpeg,image/png,image/webp,image/gif":accepted} onChange={upload}/><button type="button" className={PRIMARY} disabled={busy||!active||!valid||groupsLoading} onClick={()=>uploadInput.current?.click()}><Plus size={17}/>Upload media</button></>}
      </div>
    </header>
    {!write&&<div className={SURFACE+" mb-4 px-4 py-3 text-xs text-[var(--text-secondary)]"}>You have read-only access to this workspace.</div>}
    <nav aria-label="Media workspaces" className="mb-5 flex gap-1 overflow-x-auto border-b border-[var(--border)]">
      {[["library","Media Library"],["assets","Website Assets"]].map(([key,label])=><button key={key} type="button" aria-current={tab===key?"page":undefined} disabled={busy} onClick={()=>switchTab(key)} className={`-mb-px shrink-0 border-b-2 px-4 py-3 text-sm font-medium transition ${tab===key?"border-[var(--text-primary)] text-[var(--text-primary)]":"border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]"}`}>{label}</button>)}
    </nav>
    <div className="mb-4 space-y-2">{error&&<Alert>{error}</Alert>}{notice&&<p role="status" className="rounded-xl border border-emerald-500/20 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-700 dark:text-emerald-300">{notice}</p>}{progress&&<p role="status" className={SURFACE+" flex items-center gap-2 p-3 text-sm"}><RefreshCw size={15} className="shrink-0 animate-spin"/><span className="break-all">{progress}</span></p>}</div>

    {tab==="library"?<>
      {assetTarget&&<div className={SURFACE+" mb-4 flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm"}><span><strong>Choose an image:</strong> {slots[assetTarget]}</span><button type="button" className={SECONDARY} disabled={busy} onClick={()=>{setAssetTarget("");setTab("assets");}}><ArrowLeft size={14}/>Back to assets</button></div>}
      <section className={SURFACE+" mb-5 p-4 sm:p-5"}>
        <div className="grid gap-3 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(100px,0.7fr)]">
          <Field label="Ministry"><select className={INPUT} disabled={busy||groupsLoading} value={groupId} onChange={e=>{setGroupId(e.target.value);setPage(0);setError("");}}>{!groups.length&&<option value="">No ministries available</option>}{groupOptions(groups)}</select></Field>
          <Field label="Month"><select className={INPUT} disabled={busy} value={month} onChange={e=>{setMonth(+e.target.value);setPage(0);setError("");}}>{months.map((v,i)=><option key={v} value={i+1}>{v}</option>)}</select></Field>
          <Field label="Year"><input type="number" min="1900" max="2100" step="1" className={INPUT} disabled={busy} value={year} onChange={e=>{setYear(e.target.value);setPage(0);setError("");}}/></Field>
        </div>
        {groupId&&!valid&&<p className="mt-2 text-xs text-rose-600">Enter a valid year between 1900 and 2100.</p>}
        {groupId&&!active&&!groupsLoading&&<p className="mt-2 text-xs text-[var(--text-muted)]">This ministry is inactive. Existing media can still be viewed or unpublished.</p>}
      </section>
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="text-sm font-bold">{sourceGroup(groups,groupId)?.name||"Media"}{valid?` · ${months[month-1]} ${year}`:""}</h2>
        {!loading&&valid&&<span className="shrink-0 text-xs text-[var(--text-muted)]">{items.length} on this page</span>}
      </div>
      {loading?<div className={SURFACE+" flex min-h-52 items-center justify-center gap-2 text-sm text-[var(--text-muted)]"}><RefreshCw size={16} className="animate-spin"/>Loading media...</div>:
        !items.length?<div className={SURFACE}><Empty title={!valid?"Select a ministry and period":error?"Unable to load media":"No media in this period"} detail={!valid?"Choose a ministry, month and year.":error?"Refresh to try again.":"Uploaded images and videos will appear here."}/></div>:
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">{items.map(row=><MediaCard key={row.id} row={row} active={isActive(groups,row.ministry_id)} write={write} busy={busy} assetTarget={assetTarget} onPreview={preview} onPublish={r=>openDialog({kind:"publish",row:r})} onEdit={openEdit} onDelete={r=>openDialog({kind:"delete",row:r})}/>)}</div>}
      {valid&&(page>0||items.length===PAGE_SIZE)&&<div className="mt-4 flex items-center justify-end gap-2">
        <button type="button" aria-label="Previous page" className={SECONDARY} disabled={!page||busy||loading} onClick={()=>setPage(p=>p-1)}><ChevronLeft size={16}/></button>
        <span className="text-xs text-[var(--text-secondary)]">Page {page+1}</span>
        <button type="button" aria-label="Next page" className={SECONDARY} disabled={items.length<PAGE_SIZE||busy||loading} onClick={()=>setPage(p=>p+1)}><ChevronRight size={16}/></button>
      </div>}
    </>:<section className={SURFACE+" overflow-hidden"}>
      <header className="border-b border-[var(--border-soft)] px-4 py-4 sm:px-5"><h2 className="text-sm font-bold">Website images</h2><p className="mt-1 text-xs text-[var(--text-muted)]">Choose or replace the media used in each website position.</p></header>
      {assetLoading?<div className="flex min-h-48 items-center justify-center gap-2 text-sm text-[var(--text-muted)]"><RefreshCw size={16} className="animate-spin"/>Loading website assets...</div>:
        assetError?<div className="p-4"><Alert>{assetError}</Alert></div>:
        <div className="divide-y divide-[var(--border-soft)]">{Object.entries(slots).map(([key,label])=>{
          const slot=assetRows.find(p=>p.target_key===key);
          const source=Array.isArray(slot?.church_media)?slot.church_media[0]:slot?.church_media;
          const sourceActive=source&&isActive(groups,source.ministry_id);
          return <div key={key} className="flex flex-wrap items-center gap-3 px-4 py-4 sm:px-5">
            <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[var(--surface-subtle)] text-[var(--text-muted)]"><ImageIcon size={19}/></div>
            <div className="min-w-[150px] flex-1"><p className="text-sm font-bold">{label}</p><p className="mt-1 break-words text-xs text-[var(--text-muted)]">{slot?slot.caption:"Not assigned"}{source?` · ${months[source.month-1]} ${source.year}`:""}{slot&&source&&!sourceActive?" · Hidden (inactive ministry)":""}</p></div>
            <div className="ml-auto flex flex-wrap items-center gap-1.5">
              {slot&&<button type="button" className={ICON_BUTTON} title="Preview image" aria-label={"Preview "+label} disabled={busy} onClick={()=>preview({id:slot.media_id,title:slot.caption,mime_type:"image/jpeg"})}><Eye size={18}/></button>}
              {write&&<button type="button" className={SECONDARY} disabled={busy} onClick={()=>selectAsset(key,source)}>{slot?<Pencil size={14}/>:<Plus size={14}/>} {slot?"Replace":"Choose image"}</button>}
              {write&&slot&&<button type="button" className={ICON_BUTTON+" hover:text-rose-600"} title="Remove assignment" aria-label={"Remove "+label} disabled={busy} onClick={()=>openDialog({kind:"removeAsset",row:slot,label})}><Trash2 size={17}/></button>}
            </div>
          </div>;
        })}</div>}
    </section>}

    {dialog?.kind==="preview"&&<Modal title="Media preview" description={dialog.row.title} wide onClose={closeDialog}>
      {mediaKind(dialog.row)==="video"?<video controls autoPlay playsInline src={dialog.row.url} className="max-h-[65dvh] w-full rounded-xl bg-black"/>:<img src={dialog.row.url} alt={dialog.row.title} className="mx-auto max-h-[65dvh] max-w-full rounded-lg object-contain"/>}
      {getPublications(dialog.row).length>0&&<div className="text-xs text-[var(--text-muted)]">{getPublications(dialog.row).map(publicationLabel).join(" · ")}</div>}
    </Modal>}
    {dialog?.kind==="publish"&&write&&<WebsitePlacementControls key={dialog.row.id} row={dialog.row} active={isActive(groups,dialog.row.ministry_id)} busy={busy} error={dialogError} onClose={closeDialog} onSubmit={publicationSubmit} assetTarget={assetTarget}/>}
    {dialog?.kind==="edit"&&write&&edit&&<Modal title="Edit media details" description={dialog.row.title} busy={busy} onClose={closeDialog}>
      <form className="space-y-3" onSubmit={e=>{e.preventDefault();if(!edit.title.trim()||!isValidPeriod(edit.ministryId,edit.month,edit.year))return;run(async()=>{
        await mediaApi(`/${edit.id}`,"PATCH",{title:edit.title.trim(),ministryId:edit.ministryId,month:edit.month,year:Number(edit.year)});
        setDialog(null);setEdit(null);reload();
      },{inside:true,success:"Media details saved."});}}>
        <Field label="Title"><input required maxLength={200} className={INPUT} value={edit.title} disabled={busy} onChange={e=>setEdit({...edit,title:e.target.value})}/></Field>
        <Field label="Ministry"><select required className={INPUT} value={edit.ministryId} disabled={busy} onChange={e=>setEdit({...edit,ministryId:e.target.value})}>{groupOptions(groups)}</select></Field>
        <div className="grid grid-cols-2 gap-3"><Field label="Month"><select className={INPUT} disabled={busy} value={edit.month} onChange={e=>setEdit({...edit,month:+e.target.value})}>{months.map((v,i)=><option key={v} value={i+1}>{v}</option>)}</select></Field><Field label="Year"><input required type="number" min="1900" max="2100" className={INPUT} disabled={busy} value={edit.year} onChange={e=>setEdit({...edit,year:e.target.value})}/></Field></div>
        {getPublications(dialog.row).length>0&&edit.ministryId!==String(dialog.row.ministry_id)&&<p className="rounded-xl bg-amber-500/10 p-3 text-xs text-[var(--text-primary)]">Moving this file to another ministry removes all of its website publications.</p>}
        {dialogError&&<Alert>{dialogError}</Alert>}
        <div className="flex justify-end gap-2"><button type="button" className={SECONDARY} disabled={busy} onClick={closeDialog}>Cancel</button><button type="submit" className={PRIMARY} disabled={busy||!edit.title.trim()||!isValidPeriod(edit.ministryId,edit.month,edit.year)}>{busy?"Saving...":"Save changes"}</button></div>
      </form>
    </Modal>}
    {dialog?.kind==="delete"&&write&&<Modal title="Delete media?" description={dialog.row.title} busy={busy} onClose={closeDialog}>
      <p className="text-sm text-[var(--text-secondary)]">This permanently deletes the file and removes all associated website publications. This cannot be undone.</p>
      {dialogError&&<Alert>{dialogError}</Alert>}
      <div className="flex justify-end gap-2"><button type="button" className={SECONDARY} disabled={busy} onClick={closeDialog}>Cancel</button><button type="button" className={DANGER} disabled={busy} onClick={()=>run(async()=>{await mediaApi(`/${dialog.row.id}`,"DELETE");setDialog(null);reload();},{inside:true,success:"Media deleted."})}><Trash2 size={15}/>{busy?"Deleting...":"Delete file"}</button></div>
    </Modal>}
    {dialog?.kind==="removeAsset"&&write&&<Modal title="Remove website image?" description={dialog.label} busy={busy} onClose={closeDialog}>
      <p className="text-sm text-[var(--text-secondary)]">The website position will be unassigned. The original file and other publications will remain.</p>{dialogError&&<Alert>{dialogError}</Alert>}
      <div className="flex justify-end gap-2"><button type="button" className={SECONDARY} disabled={busy} onClick={closeDialog}>Cancel</button><button type="button" className={DANGER} disabled={busy} onClick={()=>run(async()=>{await mediaApi(`/${dialog.row.media_id}/placement`,"PATCH",{published:false,surface:"asset",target:dialog.row.target_key});setDialog(null);reload();},{inside:true,success:"Website image unassigned."})}>{busy?"Removing...":"Remove assignment"}</button></div>
    </Modal>}
  </div>;
}
