/* The existing native selects remain the source of truth. A preview never
   changes their values; only an explicit option activation commits. */
(() => {
  "use strict";
  const desktop = matchMedia("(hover:hover) and (pointer:fine)");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const popupLeftPadding = 12;
  let active = null;

  function make(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function enhance(select, kind) {
    const oldLabel = select.closest("label");
    if (!oldLabel) return;
    const name = oldLabel.querySelector("span")?.textContent.trim() || (kind === "run" ? "Experiment" : "Forecasting Model");
    const field = make("div","analysis-field analysis-picker-field");
    field.dataset.analysisPicker = kind;
    const label = make("span","picker-label",name);
    label.id = kind+"-picker-label";
    const trigger = make("button","picker-trigger");
    trigger.type = "button";
    trigger.id = kind+"-picker-trigger";
    trigger.setAttribute("aria-haspopup","listbox");
    trigger.setAttribute("aria-expanded","false");
    trigger.setAttribute("aria-controls",kind+"-picker-options");
    const value = make("span","picker-current");
    value.id = kind+"-picker-value";
    const caret = make("i","picker-caret");
    caret.setAttribute("aria-hidden","true");
    trigger.append(value,caret);
    trigger.setAttribute("aria-labelledby",label.id+" "+value.id);

    const panel = make("div","picker-panel");
    panel.hidden = true;
    panel.inert = true;

    const preview = make("div","picker-preview");
    const illustration = make("div","picker-illustration");
    illustration.setAttribute("aria-hidden","true");
    const eyebrow = make("p","picker-art-kicker");
    const artTitle = make("p","picker-art-title");
    const description = make("p","picker-art-description");
    preview.append(illustration,eyebrow,artTitle,description);

    const choices = make("div","picker-choices");
    const choiceLabel = make("p","picker-choices-label",kind==="run"?"Available experiments":"Available models");
    const optionList = make("div","picker-option-list");
    optionList.id = kind+"-picker-options";
    optionList.setAttribute("role","listbox");
    optionList.setAttribute("aria-labelledby",label.id);
    choices.append(choiceLabel,optionList);
    panel.append(preview,choices);
    oldLabel.replaceWith(field);
    field.append(label,select,trigger,panel);
    select.hidden = true;

    let open = false, openBy = "";
    let showTimer, exitTimer, hideTimer;
    let entries = [];
    let shown = "";
    let previewFrame = null;
    let artEffect = null;

    const controller = {close, layout, field};
    function selectedOption() { return select.selectedOptions.item(0); }

    function setPreview(option, animate) {
      if (!option) return;
      for (const entry of entries) entry.button.toggleAttribute("data-preview",entry.option === option);
      const stamp = kind+":"+option.value;
      if (shown === stamp) return;
      shown = stamp;
      const art = window.AnalysisPickerArt?.get(kind,option.value);
      illustration.innerHTML = art?.svg || ""; // authored local SVG, never option or response HTML
      illustration.toggleAttribute("data-empty",!art?.svg);
      eyebrow.textContent = art?.eyebrow || (kind === "run" ? "Experiment preview" : "Model preview");
      artTitle.textContent = option.textContent;
      description.textContent = art?.description || "Select this option to see its published results.";
      artEffect?.cancel();
      if (animate && !reduced.matches && preview.animate) {
        artEffect = illustration.animate(
          [{opacity:.42,transform:"translateY(4px)"},{opacity:1,transform:"translateY(0)"}],
          {duration:220,easing:"cubic-bezier(.22,.72,.26,1)"}
        );
      }
    }

    function sync() {
      const selected = selectedOption();
      const labelText = selected?.textContent || "Loading…";
      value.textContent = labelText;
      trigger.disabled = select.disabled || !Array.from(select.options).some(option=>!option.disabled && option.value);
      if (open && trigger.disabled) { close(); return; }
      if (open) for (const entry of entries) {
        entry.button.setAttribute("aria-selected",String(entry.option.value===select.value));
      }
    }

    function populate() {
      const nodes = document.createDocumentFragment();
      entries = Array.from(select.options).filter(option=>option.value).map(option=>{
        const button=make("button","picker-option");
        button.type="button";
        button.tabIndex=-1;
        button.disabled=option.disabled;
        button.setAttribute("role","option");
        button.setAttribute("aria-selected",String(option.value===select.value));
        const title=make("span","picker-option-name",option.textContent);
        const mark=make("span","picker-option-mark","✓");
        mark.setAttribute("aria-hidden","true");
        button.append(title,mark);
        button.addEventListener("pointerenter",event=>{
          if (event.pointerType==="mouse" && !option.disabled) setPreview(option,true);
        });
        button.addEventListener("focus",()=>setPreview(option,openBy!=="touch"));
        // Keep a mouse click from scrolling a newly focused overlay option
        // into the middle of the page. Touch scroll and keyboard focus are native.
        button.addEventListener("mousedown",event=>{if(event.button===0)event.preventDefault();});
        button.addEventListener("click",()=>{
          if (!open || trigger.disabled || option.disabled) return;
          const changed=select.value!==option.value;
          close({returnFocus:true});
          if (changed) {
            select.value=option.value;
            sync();
            select.dispatchEvent(new Event("change",{bubbles:true}));
          }
        });
        nodes.append(button);
        return {option,button};
      });
      optionList.replaceChildren(nodes);
      shown="";
      setPreview(selectedOption() || entries[0]?.option,false);
    }

    function layout() {
      if (!open) return;
      panel.style.removeProperty("--picker-offset");
      panel.removeAttribute("data-above");
      if (getComputedStyle(panel).position !== "absolute") return;
      const anchor=trigger.getBoundingClientRect();
      const nav=document.querySelector(".topbar");
      const top=nav?.getBoundingClientRect().bottom || 0;
      const below=innerHeight-anchor.bottom-13;
      const above=anchor.top-top-13;
      const box=panel.getBoundingClientRect();
      panel.toggleAttribute("data-above",below<panel.offsetHeight && above>below);
      const x=Math.min(0,innerWidth-popupLeftPadding-box.right);
      panel.style.setProperty("--picker-offset",Math.round(x)+"px");
    }

    function focusOption(direction=0) {
      const eligible=entries.filter(entry=>!entry.option.disabled);
      const current=eligible.findIndex(entry=>entry.button === document.activeElement);
      let index;
      if (direction === "first") index=0;
      else if (direction === "last") index=eligible.length-1;
      else if (direction===0 || current<0) index=Math.max(0,eligible.findIndex(entry=>entry.option.value===select.value));
      else index=Math.max(0,Math.min(eligible.length-1,current+direction));
      eligible[index]?.button.focus({preventScroll:true});
    }

    function reveal(kindOfInput,{focus=false}={}) {
      clearTimeout(showTimer);
      clearTimeout(exitTimer);
      if (trigger.disabled) return;
      if (active && active!==controller) active.close();
      if (open) {
        if (kindOfInput!=="hover") openBy=kindOfInput;
        if (focus) focusOption();
        return;
      }
      active=controller;
      open=true;
      openBy=kindOfInput;
      clearTimeout(hideTimer);
      cancelAnimationFrame(previewFrame);
      populate();
      panel.hidden=false;
      panel.inert=false;
      trigger.setAttribute("aria-expanded","true");
      field.toggleAttribute("data-picker-open",true);
      layout();
      if (reduced.matches) panel.setAttribute("data-open","");
      else {
        // Establish the collapsed frame before transitioning towards the open one.
        panel.getBoundingClientRect();
        previewFrame=requestAnimationFrame(()=>panel.toggleAttribute("data-open",open));
      }
      if (focus) focusOption();
    }

    function close({returnFocus=false}={}) {
      clearTimeout(showTimer);
      clearTimeout(exitTimer);
      if (!open) return;
      if (returnFocus) trigger.focus({preventScroll:true});
      open=false;
      openBy="";
      if (active===controller) active=null;
      field.removeAttribute("data-picker-open");
      trigger.setAttribute("aria-expanded","false");
      panel.inert=true;
      cancelAnimationFrame(previewFrame);
      panel.removeAttribute("data-open");
      if (reduced.matches) panel.hidden=true;
      else hideTimer=setTimeout(()=>{ if(!open) panel.hidden=true; },190);
    }

    field.addEventListener("pointerenter",()=>clearTimeout(exitTimer));
    field.addEventListener("pointerleave",event=>{
      if (!desktop.matches || event.pointerType!=="mouse") return;
      clearTimeout(showTimer);
      if (open && openBy==="hover") exitTimer=setTimeout(()=>close(),190);
    });
    trigger.addEventListener("pointerenter",event=>{
      if (!desktop.matches || event.pointerType!=="mouse" || open) return;
      clearTimeout(showTimer);
      showTimer=setTimeout(()=>reveal("hover"),110);
    });
    trigger.addEventListener("click",event=>{
      const keyboard=event.detail===0;
      if (open && openBy!=="hover") close();
      else reveal(keyboard?"keyboard":desktop.matches?"click":"touch",{focus:keyboard});
    });
    trigger.addEventListener("keydown",event=>{
      if (event.key==="ArrowDown" || event.key==="ArrowUp") {
        event.preventDefault();
        reveal("keyboard",{focus:true});
      }
    });
    field.addEventListener("keydown",event=>{
      if (!open) return;
      if (event.key==="Escape") {
        event.preventDefault();
        close({returnFocus:true});
      } else if (panel.contains(event.target)) {
        const step={ArrowDown:1,ArrowUp:-1,Home:"first",End:"last"}[event.key];
        if (step) { event.preventDefault();focusOption(step); }
      }
    });

    select.addEventListener("change",sync);
    new MutationObserver(records=>{
      const replace=records.some(record=>record.type==="childList" || record.target!==select);
      sync();
      if (open && replace) {
        const restoreFocus=panel.contains(document.activeElement);
        populate();
        if (restoreFocus) focusOption();
      }
    }).observe(select,{childList:true,subtree:true,attributes:true,attributeFilter:["disabled","label","value"]});
    sync();
  }

  for (const kind of ["run","model"]) {
    const select = document.getElementById(kind);
    if (select instanceof HTMLSelectElement) enhance(select,kind);
  }
  document.addEventListener("pointerdown",event=>{
    if (active && !active.field.contains(event.target)) active.close();
  },true);
  document.addEventListener("focusin",event=>{
    if (active && !active.field.contains(event.target)) active.close();
  });
  document.addEventListener("keydown",event=>{
    if (event.key==="Escape" && active) active.close();
  });
  addEventListener("resize",()=>active?.layout(),{passive:true});
  desktop.addEventListener("change",()=>active?.close());
})();
