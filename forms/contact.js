/* Contact page of oneinexperience.com (Hostinger form): sends the message to Netlify Forms -> Brevo and shows the real result.
   Loaded from Hostinger > Integrations > Custom code. Empty or invalid fields are still handled by the Hostinger form itself. */
(function(){
  if(window.__oieContact||!/\/(contact-us|es\/contacto)\/?$/.test(location.pathname)) return;
  window.__oieContact=true;
  var APP="https://storied-sorbet-3f66d4.netlify.app", ES=/^\/es(\/|$)/.test(location.pathname);
  var T=ES?{sending:"Enviando…",h:"Gracias, hemos recibido tu mensaje",p:"Te responderemos lo antes posible por email o WhatsApp.",err:"No hemos podido enviar tu mensaje. Inténtalo de nuevo o escríbenos por",wa:"WhatsApp"}
             :{sending:"Sending…",h:"Thank you, we have received your message",p:"We will reply as soon as possible by email or WhatsApp.",err:"We could not send your message. Please try again or write to us on",wa:"WhatsApp"};
  var st=document.createElement("style");
  st.textContent="form .select-input,form .select-input__input{color:#fff!important}"+
    ".oie-ct-msg{color:#fff;font-family:Outfit,system-ui,sans-serif;text-align:center;padding:48px 16px}.oie-ct-msg h3{font-weight:400;font-size:26px;line-height:1.3;margin:0 0 10px;color:#fff}.oie-ct-msg p{font-size:16px;line-height:1.5;margin:0;color:#e9e1d8}"+
    ".oie-ct-err{color:#fff;background:#6b0715;font-family:Outfit,system-ui,sans-serif;font-size:15px;line-height:1.5;padding:10px 14px;margin-top:12px;border-radius:6px}.oie-ct-err a{color:#fff;text-decoration:underline}";
  document.head.appendChild(st);

  var frame=null, ready=null;
  function relay(){
    if(ready) return ready;
    ready=new Promise(function(ok,no){
      frame=document.createElement("iframe"); frame.src=APP+"/forms/relay.html"; frame.title="form relay"; frame.setAttribute("aria-hidden","true"); frame.tabIndex=-1;
      frame.style.cssText="position:absolute;width:0;height:0;border:0;visibility:hidden";
      addEventListener("message",function(e){ if(e.source===frame.contentWindow&&e.origin===APP&&e.data&&e.data.type==="oie-relay-ready") ok(); });
      setTimeout(function(){ no(new Error("relay")); },12000);
      document.body.appendChild(frame);
    });
    ready.catch(function(){ if(frame) frame.remove(); ready=null; });
    return ready;
  }
  function send(fields){
    return relay().then(function(){ return new Promise(function(ok,no){
      var id=Math.random().toString(36).slice(2), t=setTimeout(function(){ no(new Error("timeout")); },20000);
      addEventListener("message",function h(e){
        if(e.origin!==APP||!e.data||e.data.type!=="oie-contact-result"||e.data.id!==id) return;
        clearTimeout(t); removeEventListener("message",h); e.data.ok?ok():no(new Error("rejected"));
      });
      frame.contentWindow.postMessage({type:"oie-contact",id:id,fields:fields},APP);
    }); });
  }
  document.addEventListener("focusin",function(e){ if(e.target.closest&&e.target.closest("form.form__control")) relay().catch(function(){}); });

  /* Hostinger only has its validation messages in English */
  if(ES){
    var TR={"This field is required":"Este campo es obligatorio","Please enter a valid email address":"Introduce un email válido"};
    var fix=function(){ document.querySelectorAll("form.form__control *").forEach(function(n){ if(!n.children.length){ var x=TR[n.textContent.trim()]; if(x) n.textContent=x; } }); };
    document.querySelectorAll("form.form__control").forEach(function(f){ new MutationObserver(fix).observe(f,{childList:true,subtree:true,characterData:true}); });
  }

  var busy=false;
  window.addEventListener("submit",function(e){
    var f=e.target; if(!f||!f.matches||!f.matches("form.form__control")) return;
    var v=[].map.call(f.querySelectorAll("input:not([type=checkbox]),textarea"),function(i){ return i.value.trim(); });
    if(!v[0]||!/^\S+@\S+\.\S+$/.test(v[2]||"")||!v[3]) return; // Hostinger shows its own "required" messages
    e.preventDefault(); e.stopImmediatePropagation();
    if(busy) return; busy=true;
    var old=f.querySelector(".oie-ct-err"); if(old) old.remove();
    var b=f.querySelector("button[type=submit],button"), label=b&&b.textContent; if(b){ b.disabled=true; b.textContent=T.sending; }
    var its=[].map.call(f.querySelectorAll("input[type=checkbox]:checked"),function(i){ return (i.closest("label")||i.parentElement).textContent.trim(); }).join(", ");
    send({name:v[0],last_name:v[1]||"",email:v[2],whatsapp:v[3],interests:its,lang:ES?"es":"en",page:location.origin+location.pathname}).then(function(){
      var m=document.createElement("div"); m.className="oie-ct-msg"; m.setAttribute("role","status"); m.tabIndex=-1;
      m.innerHTML="<h3></h3><p></p>"; m.firstChild.textContent=T.h; m.lastChild.textContent=T.p;
      f.style.display="none"; f.parentNode.insertBefore(m,f); m.focus({preventScroll:true}); m.scrollIntoView({block:"center",behavior:"smooth"});
    },function(){
      var m=document.createElement("div"); m.className="oie-ct-err"; m.setAttribute("role","alert"); m.textContent=T.err+" ";
      var a=document.createElement("a"); a.href="https://wa.me/34603025078"; a.target="_blank"; a.rel="noopener"; a.textContent=T.wa; m.appendChild(a); m.appendChild(document.createTextNode("."));
      f.appendChild(m); if(b){ b.disabled=false; b.textContent=label; }
    }).then(function(){ busy=false; });
  },true);
})();
