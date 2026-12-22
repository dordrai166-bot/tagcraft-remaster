class TagEditor extends HTMLElement {
  static formAssociated = true;
  static get observedAttributes() { return ['value', 'placeholder', 'max-tags', 'name', 'disabled']; }
  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    this._internals = this.attachInternals();
    this._tags = [];
    this.shadowRoot.innerHTML = `<style>
      :host{display:block;font:inherit;color:#202521}.control{display:flex;flex-wrap:wrap;align-items:center;gap:8px;min-height:58px;padding:10px 12px;border:1px solid #d7d9d2;border-radius:12px;background:#fff;transition:border-color .18s,box-shadow .18s}.control:focus-within{border-color:#477a60;box-shadow:0 0 0 3px #477a6020}.chip{display:inline-flex;align-items:center;gap:8px;padding:7px 9px 7px 12px;border-radius:999px;background:#edf3ee;color:#31543f;font-size:13px}.chip button{display:grid;place-items:center;width:18px;height:18px;border:0;border-radius:50%;background:transparent;color:inherit;cursor:pointer;font-size:16px;line-height:1}.chip button:hover,.chip button:focus-visible{background:#d6e5d9;outline:0}.chip[aria-selected=true]{background:#dce9de;outline:2px solid #477a60}.entry{flex:1;min-width:150px;padding:8px 4px;border:0;outline:0;background:transparent;color:inherit;font:inherit;font-size:14px}.entry::placeholder{color:#90968e}.sr{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}
    </style><div class="control" part="control" role="group"><div class="chips" role="list" aria-label="Added tags"></div><input class="entry" type="text" autocomplete="off"><input class="form" type="hidden"><span class="sr" aria-live="polite"></span></div>`;
    this._chips = this.shadowRoot.querySelector('.chips'); this._entry = this.shadowRoot.querySelector('.entry'); this._form = this.shadowRoot.querySelector('.form'); this._live = this.shadowRoot.querySelector('.sr');
    this._entry.addEventListener('keydown', e => this._onKey(e));
    this._entry.addEventListener('input', () => this._sync());
    this._entry.addEventListener('paste', e => setTimeout(() => { if (this._entry.value.includes(',')) this._commit(this._entry.value); }, 0));
    this._chips.addEventListener('click', e => { const b=e.target.closest('button'); if(b) this.remove(Number(b.dataset.index)); });
  }
  connectedCallback() { if (!this._initialized) { this._initialized=true; this._tags=this._parse(this.getAttribute('value')||''); } this._sync(); }
  attributeChangedCallback(name, oldValue, value) {
    if (oldValue===value || !this.shadowRoot) return;
    if (name==='value' && this._initialized) this._tags=this._parse(value||'');
    if (name==='placeholder') this._entry.placeholder=value||'';
    if (name==='disabled') this._entry.disabled=this.hasAttribute('disabled');
    this._sync();
  }
  get value() { return this._tags.join(', '); }
  set value(v) { this._tags=this._parse(v||''); this._sync(); }
  get tags() { return [...this._tags]; }
  set tags(v) { this._tags=this._clean(v); this._sync(); }
  _parse(v) { return this._clean(String(v).split(',')); }
  _clean(values) { const seen=new Set(); return values.map(x=>String(x).trim()).filter(x=>{const k=x.toLocaleLowerCase(); if(!x||seen.has(k))return false; seen.add(k); return true;}).slice(0,this.maxTags); }
  get maxTags() {
    const raw=this.getAttribute('max-tags');
    if(raw===null||raw.trim()==='') return Infinity;
    const parsed=Number(raw);
    return Number.isFinite(parsed)&&parsed>=0 ? Math.floor(parsed) : Infinity;
  }
  _commit(raw) {
    const candidates=String(raw).split(',').map(x=>x.trim()).filter(Boolean); let added=0;
    for(const item of candidates) { if(this._tags.length>=this.maxTags) break; if(!this._tags.some(t=>t.toLocaleLowerCase()===item.toLocaleLowerCase())) {this._tags.push(item); added++;} }
    this._entry.value=''; this._sync(); if(added) this._emit(); else this._live.textContent='Tag not added. It may be a duplicate or the limit is reached.';
  }
  _onKey(e) {
    if(e.key==='Enter'||e.key===',') { e.preventDefault(); if(this._entry.value.trim()) this._commit(this._entry.value); }
    else if(e.key==='Backspace'&&!this._entry.value&&this._tags.length) { this._tags.pop(); this._sync(); this._emit(); }
  }
  remove(index) { if(index<0||index>=this._tags.length)return; this._tags.splice(index,1); this._sync(); this._emit(); this._entry.focus(); }
  _emit() { this.dispatchEvent(new Event('input',{bubbles:true,composed:true})); this.dispatchEvent(new Event('change',{bubbles:true,composed:true})); }
  _sync() {
    if(!this._chips)return;
    this._chips.replaceChildren(...this._tags.map((tag,i)=>{const chip=document.createElement('span'); chip.className='chip'; chip.setAttribute('role','listitem'); const text=document.createElement('span'); text.textContent=tag; const b=document.createElement('button'); b.type='button'; b.dataset.index=i; b.setAttribute('aria-label',`Remove ${tag}`); b.textContent='×'; chip.append(text,b); return chip;}));
    this._entry.placeholder=this.getAttribute('placeholder')||''; this._entry.disabled=this.hasAttribute('disabled'); this._form.name=this.getAttribute('name')||''; this._form.value=this.value; this._form.disabled=this.hasAttribute('disabled'); this._internals?.setFormValue(this.value);
  }
}
if(!customElements.get('tag-editor')) customElements.define('tag-editor',TagEditor);

export function initDemo(root = document) {
  const editor=root.querySelector('#topics');
  if(!editor) return false;
  const count=root.querySelector('#count'), value=root.querySelector('#value'), copy=root.querySelector('#copy');
  if(!count||!value||!copy) return false;
  const update=()=>{count.textContent=`${editor.tags.length} of ${editor.maxTags} tags`; value.textContent=editor.value;};
  editor.addEventListener('change',update);
  update();
  copy.addEventListener('click',async e=>{
    const button=e.currentTarget;
    try {
      await navigator.clipboard.writeText(editor.value);
      button.textContent='Copied';
      setTimeout(()=>{button.textContent='Copy value';},1200);
    } catch {
      button.textContent='Copy unavailable';
    }
  });
  return true;
}

initDemo();
