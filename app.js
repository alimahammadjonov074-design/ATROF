const media = {
  a:"/media/city.jpg",
  b:"/media/leo.jpg",
  c:"/media/couture.jpg",
  d:"/media/nora.jpg",
  e:"/media/maya.jpg",
  f:"/media/horizon.jpg",
  g:"/media/nature.jpg",
  h:"/media/travel.jpg",
  i:"/media/fashion.jpg",
  j:"/media/architecture.jpg",
};

let state={route:"home",feed:"for-you",locale:"en"};
let currentUser=null;
let feedPosts=[];
const main=document.getElementById("main");

async function api(path,options={}) {
  const response=await fetch(path,{credentials:"same-origin",...options});
  const data=await response.json().catch(()=>({}));
  if(!response.ok)throw new Error(data.error||"Request failed");
  return data;
}

function avatarStyle(url){return `--image:url('${url}')`}
function toast(text){
  const el=document.getElementById("toast");el.textContent=text;el.classList.add("show");clearTimeout(toast.timer);toast.timer=setTimeout(()=>el.classList.remove("show"),1800);
}

let lineageSource="";

function openAction(html){
  document.getElementById("actionModalBody").innerHTML=html;
  document.getElementById("actionModal").classList.add("open");
  document.getElementById("sheetBackdrop").classList.add("open");
}
function closeAction(){
  document.getElementById("actionModal").classList.remove("open");
  document.getElementById("sheetBackdrop").classList.remove("open");
  document.getElementById("actionModalBody").innerHTML="";
}

function normalizePost(post){
  return {
    id:post.id,
    userId:post.userId||post.user?.id||null,
    user:{name:post.user?.name||"Creator",username:post.user?.username||"creator",avatar:post.user?.avatar||media.e,verified:post.user?.verified,reputation:post.user?.reputation|| (post.user?.postCount>2?"Rising Creator":"New Creator")},
    image:post.image,
    video:post.video,
    text:post.text||"",
    aiOrigin:post.aiOrigin||"AI-created",
    lineage:post.lineage||"Original work",
    likes:post.likes||0,
    commentCount:post.commentCount||0,
    liked:!!post.liked,
    bookmarked:!!post.bookmarked,
    createdAt:post.createdAt||"2026"
  };
}

function postCard(post){
  const p=normalizePost(post);
  const date=new Date(p.createdAt).toLocaleDateString();
  const mediaMarkup=p.video?`<video src="${p.video}" controls playsinline preload="metadata"></video>`:p.image?`<img src="${p.image}" alt="${p.text}" loading="lazy">`:"";
  return `<article class="post-card" data-post="${p.id}">
    <div class="post-head"><button data-user="${p.userId||p.user.username}" aria-label="Open creator" style="border:0;background:none;padding:0"><div class="avatar" style="${avatarStyle(p.user.avatar)}"></div></button><div class="post-user"><button data-user="${p.userId||p.user.username}" style="border:0;background:none;padding:0;text-align:left"><strong>${p.user.name}${p.user.verified?' <span title="Verified">◆</span>':''}</strong></button><span>@${p.user.username} · ${date}<span class="reputation">${p.user.reputation}</span></span></div><button class="more-button" aria-label="More options">•••</button></div>
    ${mediaMarkup?`<div class="post-media">${mediaMarkup}<div class="ai-origin"><i></i> AI-CREATED</div></div>`:"<div class=\"text-post\">"+p.text+"</div>"}
    <div class="post-copy"><div class="post-actions"><button class="${p.liked?"liked":""}" data-like="${p.id}" aria-label="Like">${p.liked?"♥":"♡"}</button><button data-comment="${p.id}" aria-label="Comment">○</button><button data-share="${p.id}" aria-label="Share">↗</button><button class="save ${p.bookmarked?"liked":""}" data-save="${p.id}" aria-label="Save">${p.bookmarked?"◆":"◇"}</button></div>
      <p><strong>@${p.user.username}</strong>${p.text}</p><div class="meta"><span>${p.likes.toLocaleString()} appreciations · ${p.commentCount} comments</span><span class="lineage-link" data-lineage="${p.id}">${p.lineage}</span></div>
    </div>
  </article>`;
}

function renderHome(){
  const storyPosts=feedPosts.filter(p=>p.image||p.video).slice(0,8);
  const stories=storyPosts.map(p=>{
    const n=normalizePost(p);
    return `<div class="story"><div class="story-ring"><img src="${n.image||n.avatar||media.e}" alt=""></div><span>${n.user.username}</span></div>`;
  }).join("")||`<div class="story"><div class="story-ring"><img src="${media.e}" alt=""></div><span>Post first</span></div>`;
  const source=feedPosts.map(normalizePost);
  const visible=state.feed==="following"?source.filter(p=>p.userId):source;
  main.innerHTML=`<section class="feed-head"><div class="feed-tabs"><button class="${state.feed==="for-you"?"active":""}" data-feed="for-you">For You</button><button class="${state.feed==="following"?"active":""}" data-feed="following">Following</button><button data-feed="trending">Trending</button></div><span class="feed-mode">GLOBAL</span></section><section class="stories">${stories}</section><section>${visible.map(postCard).join("")}</section>`;
}

function renderExplore(){
  main.innerHTML=`<section class="screen-head"><h1>Reels</h1><p>Vertical AI videos created and uploaded by the community.</p></section><section class="reels-feed" id="reelsFeed"><p style="text-align:center;color:var(--muted);padding:80px 20px">Loading reels…</p></section>`;
  api("/api/posts/media?kind=video").then(({posts})=>{
    const reels=posts.filter(p=>p.video);
    const feed=document.getElementById("reelsFeed");
    feed.innerHTML=reels.length?reels.map(p=>`<article class="reel-card" data-reel="${p.id}"><video src="${p.video}" muted loop playsinline preload="metadata"></video><div class="reel-overlay"></div><div class="reel-meta"><strong>@${p.user?.username||"creator"}</strong><p>${p.text||""}</p></div><div class="reel-actions"><button data-reel-like="${p.id}">♡<span>${p.likes||0}</span></button><button data-reel-comment="${p.id}">○<span>${p.commentCount||0}</span></button><button data-reel-share="${p.id}">↗<span>Share</span></button></div></article>`).join(""):`<p style="text-align:center;color:var(--muted);padding:80px 20px">No reels yet. Upload a video to create the first one.</p>`;
    setupReelPlayback(feed);
  }).catch(error=>{
    document.getElementById("reelsFeed").innerHTML=`<p style="text-align:center;color:var(--muted);padding:80px 20px">${error.message}</p>`;
  });
}

function renderActivity(){
  renderPosts();
}

async function renderPosts(){
  main.innerHTML=`<section class="screen-head"><h1>Posts</h1><p>Images uploaded by the community.</p></section><section class="posts-grid" id="postsGrid"><p class="posts-empty">Loading posts…</p></section>`;
  try{
    const data=await api("/api/posts/media?kind=image");
    const posts=(data.posts||[]).filter(p=>p.image);
    const grid=document.getElementById("postsGrid");
    grid.innerHTML=posts.length?posts.map(p=>`<button data-post-preview="${p.id}" aria-label="Open uploaded post"><img src="${p.image}" alt="${p.text||"Uploaded post"}" loading="lazy"></button>`).join(""):`<p class="posts-empty">No uploaded images yet. Publish an image post.</p>`;
  }catch(error){
    document.getElementById("postsGrid").innerHTML=`<p class="posts-empty">${error.message}</p>`;
  }
}

function renderProfile(){
  const posts=feedPosts.filter(p=>p.userId===currentUser?.id);
  const mediaPosts=posts.filter(p=>p.image||p.video);
  const grid=mediaPosts.map(p=>p.video?`<button data-profile-media="${p.id}"><video src="${p.video}" muted playsinline></video><span class="video-mark">▻</span></button>`:`<button data-profile-media="${p.id}"><img src="${p.image}" alt="${p.text||"Creation"}"></button>`).join("");
  main.innerHTML=`<section class="profile-header"><div class="profile-top"><button id="settingsProfile">Settings ⚙</button></div><div class="identity"><div class="avatar" style="${avatarStyle(currentUser?.avatar||media.e)}"></div><div class="profile-copy"><h1>${currentUser?.name||"Creator"} <span title="Verified">${currentUser?.verified?"◆":""}</span></h1><p>@${currentUser?.username||"creator"} · ${currentUser?.reputation||"Rising Creator"}</p></div></div><div class="profile-stats"><div><strong>${currentUser?.followers||0}</strong><span>Followers</span></div><div><strong>${currentUser?.following||0}</strong><span>Following</span></div><div><strong>${currentUser?.postCount||0}</strong><span>Creations</span></div></div><div class="profile-bio">${currentUser?.bio||"Add a bio to introduce your visual work."}<br>🌐 Global creator</div><div class="profile-actions"><button class="primary" id="editProfile">Edit profile</button><button id="shareProfile">Share</button></div></section><div class="portfolio-tabs"><button class="active" data-portfolio="works">Works</button><button data-portfolio="collections">Collections</button><button data-portfolio="saved">Saved</button></div><section class="portfolio-grid">${grid||`<p style="grid-column:1/-1;text-align:center;color:var(--muted);padding:60px 16px">No creations yet. Publish your first visual.</p>`}</section>`;
}

function setupReelPlayback(feed){
  if(!feed)return;
  const observer=new IntersectionObserver(entries=>{
    entries.forEach(entry=>{
      const video=entry.target.querySelector("video");
      if(!video)return;
      if(entry.isIntersecting){video.play().catch(()=>{})}else{video.pause()}
    });
  },{root:feed,threshold:.7});
  feed.querySelectorAll(".reel-card").forEach(card=>observer.observe(card));
  feed.addEventListener("click",e=>{
    if(e.target.tagName==="VIDEO"){e.target.paused?e.target.play():e.target.pause()}
  });
}

async function refreshNotificationBadge(){
  try{
    const [notificationsData, conversationsData]=await Promise.all([
      api("/api/notifications"),
      api("/api/conversations"),
    ]);
    const unreadNotifications=(notificationsData.notifications||[]).filter(n=>!n.read).length;
    const unreadMessages=(conversationsData.conversations||[]).reduce((sum,c)=>sum+(c.unread||0),0);
    const badge=document.getElementById("activityBadge");
    if(badge){
      const total=unreadNotifications+unreadMessages;
      badge.textContent=String(total);
      badge.style.display=total?"grid":"none";
    }
  }catch{}
}

function navigate(route){
  state.route=route;
  document.querySelectorAll("[data-route]").forEach(b=>b.classList.toggle("active",b.dataset.route===route));
  if(route==="upload"){openUpload();return}
  if(route==="home")renderHome();
  if(route==="explore")renderExplore();
  if(route==="posts")renderPosts();
  if(route==="profile")renderProfile();
  window.scrollTo({top:0,behavior:"smooth"});
}

async function loadFeed(){
  if(!currentUser)return;
  try{
    const mode=state.feed==="following"?"following":"for-you";
    const data=await api(`/api/feed?mode=${mode}`);
    feedPosts=(data.posts||[]).map(normalizePost);
    refreshNotificationBadge();
    if(state.route==="home")renderHome();
  }catch(error){toast(error.message)}
}

async function loadExplore(category="All", q=""){
  const grid=document.getElementById("exploreGrid");
  if(!grid)return;
  try{
    const params=new URLSearchParams({category,q});
    const [data, search]=await Promise.all([
      api(`/api/explore?${params}`),
      q?api(`/api/search?q=${encodeURIComponent(q)}`):Promise.resolve({users:[]}),
    ]);
    const posts=(data.posts||[]).filter(p=>p.image||p.video);
    const creators=(search.users||[]).map(u=>`<button data-search-user="${u.id}" style="height:150px;display:grid;place-items:center;padding:12px"><div><div class="avatar" style="${avatarStyle(u.avatar||media.e)};margin:auto"></div><b style="display:block;font-size:11px;margin-top:8px">${u.name}</b><small>@${u.username}</small></div></button>`).join("");
    grid.innerHTML=(creators+posts.map(p=>p.video
      ?`<button data-explore-post="${p.id}" aria-label="Open video"><video src="${p.video}" muted playsinline preload="metadata"></video><span class="video-mark">▻</span></button>`
      :`<button data-explore-post="${p.id}" aria-label="Open image"><img src="${p.image}" alt="${p.text||"AI visual"}" loading="lazy"></button>`
    ).join(""))||`<p style="grid-column:1/-1;text-align:center;color:var(--muted);padding:60px 16px">No media matches this discovery.</p>`;
  }catch(error){
    grid.innerHTML=`<p style="grid-column:1/-1;text-align:center;color:var(--muted);padding:60px 16px">${error.message}</p>`;
  }
}

function showAuth(){
  if(document.getElementById("authModal"))return;
  const modal=document.createElement("div");modal.id="authModal";modal.className="auth-modal";
  modal.innerHTML=`<div class="auth-card"><div class="action-head"><div class="auth-brand" style="flex:1">ATRO<b>F</b></div><button type="button" data-close-auth aria-label="Close">×</button></div><p class="auth-subtitle">Where AI creativity comes together.</p><div class="auth-tabs"><button type="button" class="active" data-auth-tab="login">Sign in</button><button type="button" data-auth-tab="register">Create account</button></div><button type="button" class="google-action" id="googleSignIn">G &nbsp; Continue with Google</button><form id="authForm"><input name="name" placeholder="Display name" hidden><input name="username" placeholder="Username" hidden><input name="email" placeholder="Email address" type="email" hidden><input name="invite" placeholder="Private beta invite code" hidden><input name="login" placeholder="Email or username" required><input name="password" type="password" placeholder="Password" minlength="6" maxlength="128" required><div class="auth-error"></div><button type="submit">Enter ATROF</button></form>${currentUser?'<button type="button" class="danger-action" data-switch-account>Sign out and switch account</button>':''}<p class="beta-hint">Email sign-in is fully active. Google requires OAuth setup.</p></div>`;
  document.body.appendChild(modal);let mode="login";
  modal.querySelector("[data-close-auth]")?.addEventListener("click",()=>modal.remove());
  modal.querySelector("#googleSignIn")?.addEventListener("click",()=>{
    modal.querySelector(".auth-error").textContent="Google OAuth is optional. Email and username sign-in are active.";
  });
  modal.querySelector("[data-switch-account]")?.addEventListener("click",async()=>{
    try{
      await api("/api/auth/logout",{method:"POST"});
      currentUser=null;
      feedPosts=[];
      modal.remove();
      showAuth();
      toast("Signed out");
    }catch(error){modal.querySelector(".auth-error").textContent=error.message}
  });
  modal.querySelectorAll("[data-auth-tab]").forEach(button=>button.onclick=()=>{
    mode=button.dataset.authTab;modal.querySelectorAll("[data-auth-tab]").forEach(b=>b.classList.toggle("active",b===button));
    ["name","username","email","invite"].forEach(name=>{const el=modal.querySelector(`[name="${name}"]`);el.hidden=mode==="login";el.required=mode==="register"});
    const login=modal.querySelector("[name=login]");
    login.hidden=mode==="register";
    login.required=mode==="login";
    login.name=mode==="login"?"login":"";
    const password=modal.querySelector("[name=password]");
    password.minLength=mode==="login"?6:8;
    modal.querySelector("#authForm button").textContent=mode==="login"?"Sign in":"Create account";
  });
  modal.querySelector("#authForm").onsubmit=async event=>{
    event.preventDefault();const payload=Object.fromEntries(new FormData(event.currentTarget).entries());const error=modal.querySelector(".auth-error");error.textContent="";
    try{
      const data=mode==="login"?await api("/api/auth/login",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)}):await api("/api/auth/register",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});
      currentUser=data.user;modal.remove();await loadFeed();toast(mode==="login"?`Welcome, ${currentUser.name}`:"Beta account created");
    }catch(e){error.textContent=e.message}
  };
}

async function startApp(){
  try{const data=await api("/api/me");currentUser=data.user;await loadFeed()}catch{showAuth()}
}

function openUpload(){
  document.getElementById("uploadSheet").classList.add("open");document.getElementById("sheetBackdrop").classList.add("open");
}
function closeUpload(){
  document.getElementById("uploadSheet").classList.remove("open");document.getElementById("sheetBackdrop").classList.remove("open");navigate("home");
}

document.querySelectorAll("[data-route]").forEach(b=>b.addEventListener("click",()=>navigate(b.dataset.route)));
document.getElementById("globalSearch").onclick=()=>navigate("explore");
document.getElementById("postsButton").onclick=()=>navigate("posts");
document.getElementById("accountButton").onclick=()=>{
  if(currentUser)showAuth();
  else showAuth();
};
document.querySelectorAll("[data-close-sheet]").forEach(b=>b.onclick=closeUpload);
document.getElementById("sheetBackdrop").onclick=()=>{
  closeUpload();
  closeAction();
};

document.getElementById("postMedia").onchange=e=>{
  const file=e.target.files[0];if(!file)return;
  if(file.type.startsWith("video/"))document.getElementById("mediaPreview").outerHTML=`<b id="mediaPreview">Video selected: ${file.name}</b>`;
  else{const reader=new FileReader();reader.onload=()=>{document.getElementById("mediaPreview").outerHTML=`<img id="mediaPreview" src="${reader.result}" alt="Selected AI visual">`};reader.readAsDataURL(file)}
};

document.getElementById("publishPost").onclick=async()=>{
  const text=document.getElementById("postCaption").value.trim();
  const input=document.getElementById("postMedia");
  if(!text&&!input.files[0]){toast("Add a caption or AI visual");return}
  if(!document.getElementById("aiOrigin").checked){toast("AI origin declaration is required");return}
  try{
    const form=new FormData();form.set("text",text);form.set("tags",document.getElementById("postTags").value);form.set("aiOrigin","AI-created");form.set("remixAllowed",document.getElementById("remixAllowed").checked?"true":"false");if(lineageSource)form.set("lineage",`Inspired by ${lineageSource}`);
    if(input.files[0])form.set(input.files[0].type.startsWith("video/")?"video":"image",input.files[0]);
    await api("/api/posts",{method:"POST",body:form});
    closeUpload();document.getElementById("postCaption").value="";input.value="";document.getElementById("mediaPreview").outerHTML=`<span id="mediaPreview">＋</span>`;await loadFeed();const me=await api("/api/me");currentUser=me.user;toast("Creation published");
  }catch(error){toast(error.message)}
};

document.getElementById("addLineage").onclick=()=>{
  openAction(`<div class="action-head"><strong>Add inspiration source</strong><button data-close-action>×</button></div><div class="dm-modal"><input id="lineageSource" placeholder="@creator or artwork URL" value="${lineageSource.replace(/"/g,"&quot;")}"><textarea id="lineageNote" placeholder="How did this work inspire the creation?"></textarea><button class="primary-action" id="saveLineage" style="width:100%;margin-top:10px">Save lineage</button></div>`);
};

main.addEventListener("click",async e=>{
  const reelLike=e.target.closest("[data-reel-like]");
  if(reelLike){
    try{await api(`/api/posts/${reelLike.dataset.reelLike}/like`,{method:"PUT"});toast("Reel appreciated")}catch(error){toast(error.message)}
  }
  const reelComment=e.target.closest("[data-reel-comment]");
  if(reelComment){
    const text=window.prompt("Write a comment:");
    if(text?.trim())try{await api(`/api/posts/${reelComment.dataset.reelComment}/comments`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({text:text.trim()})});toast("Comment published")}catch(error){toast(error.message)}
  }
  const reelShare=e.target.closest("[data-reel-share]");
  if(reelShare){
    const url=`${location.origin}/#reel/${reelShare.dataset.reelShare}`;
    try{await navigator.clipboard?.writeText(url)}catch{}
    toast("Reel link copied");
  }
  const postPreview=e.target.closest("[data-post-preview]");
  if(postPreview){
    try{
      const data=await api(`/api/posts/${encodeURIComponent(postPreview.dataset.postPreview)}`);
      openAction(`<div class="action-head"><strong>${data.post.user?.name||"Creator"}</strong><button data-close-action>×</button></div><div class="story-modal"><img src="${data.post.image}" alt="${data.post.text||"Uploaded post"}"></div><p style="font-size:12px">${data.post.text||""}</p>`);
    }catch(error){toast(error.message)}
  }
  const profileMedia=e.target.closest("[data-profile-media]");
  if(profileMedia){
    const post=feedPosts.find(p=>p.id===profileMedia.dataset.profileMedia);
    if(post){
      openAction(`<div class="action-head"><strong>Creation</strong><button data-close-action>×</button></div><div class="story-modal">${post.video?`<video src="${post.video}" controls style="width:100%;height:100%;object-fit:cover"></video>`:`<img src="${post.image}" alt="${post.text||"Creation"}">`}</div><p style="font-size:12px">${post.text||""}</p>`);
    }
  }
  const explorePost=e.target.closest("[data-explore-post]");
  if(explorePost){
    const post=feedPosts.find(p=>p.id===explorePost.dataset.explorePost);
    if(post){
      openAction(`<div class="action-head"><strong>${post.user?.name||"Creator"}</strong><button data-close-action>×</button></div><div class="story-modal">${post.video?`<video src="${post.video}" controls style="width:100%;height:100%;object-fit:cover"></video>`:`<img src="${post.image}" alt="${post.text||"AI visual"}">`}</div><p style="font-size:12px">${post.text||""}</p><div class="creator-modal-actions"><button data-follow-user="${post.userId||""}">Follow</button><button data-message-user="${post.userId||""}">Message</button></div>`);
    }else{
      try{
        const data=await api(`/api/posts/${encodeURIComponent(explorePost.dataset.explorePost)}`);
        const post=data.post;
        openAction(`<div class="action-head"><strong>${post.user?.name||"Creator"}</strong><button data-close-action>×</button></div><div class="story-modal">${post.video?`<video src="${post.video}" controls style="width:100%;height:100%;object-fit:cover"></video>`:`<img src="${post.image}" alt="${post.text||"AI visual"}">`}</div><p style="font-size:12px">${post.text||""}</p>`);
      }catch(error){toast(error.message)}
    }
  }
  const activityTab=e.target.closest("[data-activity-tab]");
  if(activityTab){
    document.querySelectorAll("[data-activity-tab]").forEach(b=>b.classList.remove("active"));
    activityTab.classList.add("active");
    const notifications=activityTab.dataset.activityTab==="notifications";
    document.getElementById("activityList").style.display=notifications?"block":"none";
    document.getElementById("conversationList").style.display=notifications?"none":"block";
  }
  const conversation=e.target.closest("[data-conversation]");
  if(conversation){
    const id=conversation.dataset.conversation;
    try{
      await api(`/api/conversations/${encodeURIComponent(id)}/read`,{method:"PUT"});
      const data=await api(`/api/messages/${encodeURIComponent(id)}`);
      openAction(`<div class="action-head"><strong>Direct message</strong><button data-close-action>×</button></div><div class="comment-list">${data.messages.map(m=>`<div class="comment-item"><div><b>${m.sender?.name||"Creator"}</b><p>${m.text}</p></div></div>`).join("")||'<p style="color:var(--muted);text-align:center;padding:25px">Start the conversation</p>'}</div><form class="comment-compose" data-message-form="${id}"><input name="text" placeholder="Write a message..." required><button type="submit">Send</button></form>`);
    }catch(error){toast(error.message)}
  }
  const searchUser=e.target.closest("[data-search-user]");
  if(searchUser){
    try{
      const data=await api(`/api/users/${encodeURIComponent(searchUser.dataset.searchUser)}`);
      openAction(`<div class="action-head"><strong>Creator profile</strong><button data-close-action>×</button></div><div class="creator-modal-head"><div class="avatar" style="${avatarStyle(data.user.avatar||media.e)}"></div><div><h2>${data.user.name}${data.user.verified?" ◆":""}</h2><p style="margin:3px 0;color:var(--muted);font-size:11px">@${data.user.username}</p></div></div><p style="font-size:12px">${data.user.bio||""}</p><div class="creator-modal-actions"><button data-follow-user="${data.user.id}">${data.following?"Following":"Follow"}</button><button data-message-user="${data.user.id}">Message</button></div>`);
    }catch(error){toast(error.message)}
  }
  const story=e.target.closest(".story");
  if(story){
    const img=story.querySelector("img");
    const name=story.querySelector("span")?.textContent||"Creator";
    openAction(`<div class="action-head"><strong>Story · ${name}</strong><button data-close-action>×</button></div><div class="story-modal"><img src="${img?.src||media.a}" alt="${name} story"><div class="story-modal-info"><strong>${name}</strong><p style="font-size:11px">Latest visual story</p></div></div>`);
  }
  const userButton=e.target.closest("[data-user]");
  if(userButton){
    const id=userButton.dataset.user;
    try{
      const data=await api(`/api/users/${encodeURIComponent(id)}`);
      openAction(`<div class="action-head"><strong>Creator profile</strong><button data-close-action>×</button></div><div class="creator-modal-head"><div class="avatar" style="${avatarStyle(data.user.avatar||media.e)}"></div><div><h2>${data.user.name}${data.user.verified?" ◆":""}</h2><p style="margin:3px 0;color:var(--muted);font-size:11px">@${data.user.username} · ${data.user.reputation||"Rising Creator"}</p></div></div><p style="font-size:12px;line-height:1.5">${data.user.bio||""}</p><div class="profile-stats"><div><strong>${data.user.followers}</strong><span>Followers</span></div><div><strong>${data.user.following}</strong><span>Following</span></div><div><strong>${data.user.postCount}</strong><span>Creations</span></div></div><div class="creator-modal-actions"><button data-follow-user="${data.user.id}">${data.following?"Following":"Follow"}</button><button data-message-user="${data.user.id}">Message</button></div>`);
    }catch(error){
      toast(error.message);
    }
  }
  const more=e.target.closest(".more-button");
  if(more){
    const card=more.closest("[data-post]");
    const id=card?.dataset.post;
    openAction(`<div class="action-head"><strong>Creation options</strong><button data-close-action>×</button></div><div class="action-list"><button class="action-row" data-report="${id||""}"><b>Report creation</b><small>Content safety</small></button><button class="action-row" data-copy-link="${id||""}"><b>Copy link</b><small>Share externally</small></button><button class="action-row" data-block-post="${id||""}"><b>Block creator</b><small>Hide this creator</small></button></div>`);
  }
  const feed=e.target.closest("[data-feed]");
  if(feed){state.feed=feed.dataset.feed;await loadFeed()}
  const like=e.target.closest("[data-like]");
  if(like){try{const data=await api(`/api/posts/${like.dataset.like}/like`,{method:"PUT"});const i=feedPosts.findIndex(p=>p.id===like.dataset.like);if(i>=0)feedPosts[i]=normalizePost(data.post);renderHome()}catch(error){toast(error.message)}} 
  const save=e.target.closest("[data-save]");
  if(save){try{const data=await api(`/api/posts/${save.dataset.save}/bookmark`,{method:"PUT"});const i=feedPosts.findIndex(p=>p.id===save.dataset.save);if(i>=0)feedPosts[i]=normalizePost(data.post);renderHome();toast(data.post.bookmarked?"Added to Saved":"Removed from Saved")}catch(error){toast(error.message)}}
  const comment=e.target.closest("[data-comment]");
  if(comment){
    const postId=comment.dataset.comment;
    try{
      const data=await api(`/api/posts/${postId}/comments`);
      openAction(`<div class="action-head"><strong>Comments</strong><button data-close-action>×</button></div><div class="comment-list">${data.comments.map(c=>`<div class="comment-item"><div class="avatar" style="${avatarStyle(c.user?.avatar||media.e)}"></div><div><b>${c.user?.name||"Creator"}</b><p>${c.text}</p></div></div>`).join("")||'<p style="color:var(--muted);text-align:center;padding:30px">Be the first to comment</p>'}</div><form class="comment-compose" data-comment-form="${postId}"><input name="text" placeholder="Write a comment..." required><button type="submit">Send</button></form>`);
    }catch(error){toast(error.message)}
  }
  const share=e.target.closest("[data-share]");
  if(share){const url=`${location.origin}/#creation/${share.dataset.share}`;try{await navigator.clipboard?.writeText(url)}catch{}toast("Creation link copied")}
  const lineage=e.target.closest("[data-lineage]");
  if(lineage)toast("Lineage: Original → Inspired by → Remix");
  if(e.target.closest("[data-open-challenge]")){
    openAction(`<div class="action-head"><strong>Dream Worlds Challenge</strong><button data-close-action>×</button></div><div class="creator-modal-head"><div><h2>Dream Worlds</h2><p style="color:var(--muted);font-size:12px">Build a place that could exist only in a dream.</p></div></div><div class="action-list"><button class="action-row" data-challenge-submit="challenge_dreamworlds"><b>Submit an existing creation</b><small>Choose from your portfolio</small></button><button class="action-row" data-challenge-upload><b>Create and submit</b><small>Open AI visual uploader</small></button></div>`);
  }
  const chip=e.target.closest(".chips button");
  if(chip){
    document.querySelectorAll(".chips button").forEach(b=>b.classList.remove("active"));
    chip.classList.add("active");
    loadExplore(chip.dataset.category||"All",document.getElementById("exploreSearch")?.value.trim()||"");
  }
  if(e.target.closest("[data-explore]")){
    const img=e.target.closest("[data-explore]").querySelector("img");
    if(img)openAction(`<div class="action-head"><strong>Creation preview</strong><button data-close-action>×</button></div><div class="story-modal"><img src="${img.src}" alt="Creation preview"></div><div class="creator-modal-actions"><button data-preview-save>Save</button><button data-preview-share>Share</button></div>`);
  }
  const portfolio=e.target.closest("[data-portfolio]");
  if(portfolio){
    document.querySelectorAll("[data-portfolio]").forEach(b=>b.classList.remove("active"));e.target.closest("button").classList.add("active");
    if(portfolio.dataset.portfolio==="saved"){try{const data=await api("/api/bookmarks");const grid=document.querySelector(".portfolio-grid");const images=data.posts.map(p=>p.image).filter(Boolean);grid.innerHTML=images.length?images.map(src=>`<button><img src="${src}" alt="Saved creation"></button>`).join(""):`<p style="grid-column:1/-1;text-align:center;color:var(--muted);padding:60px 16px">No saved creations yet</p>`}catch(error){toast(error.message)}}else if(portfolio.dataset.portfolio==="collections"){try{const data=await api("/api/collections");const grid=document.querySelector(".portfolio-grid");grid.innerHTML=`<button id="createCollection" style="height:158px;border:1px dashed var(--line);background:var(--surface);color:var(--violet)">＋<br><small>New collection</small></button>${data.collections.map(c=>`<button class="text-post" style="height:158px">${c.name}<br><small>${c.postIds.length} works</small></button>`).join("")}`}catch(error){toast(error.message)}}else renderProfile();
  }
  if(e.target.id==="editProfile"){
    openAction(`<div class="action-head"><strong>Edit profile</strong><button data-close-action>×</button></div><div class="dm-modal"><input id="profileName" value="${currentUser?.name||""}" placeholder="Display name"><textarea id="profileBio" placeholder="Bio">${currentUser?.bio||""}</textarea><input id="profileUsername" value="${currentUser?.username||""}" placeholder="Username"><button class="primary-action" id="saveProfile" style="width:100%;margin-top:10px">Save profile</button></div>`);
  }
  if(e.target.id==="shareProfile"){try{await navigator.clipboard?.writeText(`${location.origin}/@${currentUser?.username||""}`)}catch{}toast("Profile link copied")}
  if(e.target.id==="settingsProfile"){
    openAction(`<div class="action-head"><strong>Settings & privacy</strong><button data-close-action>×</button></div><div class="settings-list"><label class="setting-row"><span><b>Language</b><small>Interface localization</small></span><select id="localeSetting"><option value="en">English</option><option value="uz">O'zbek</option><option value="ru">Русский</option></select></label><label class="setting-row"><span><b>Private account</b><small>Only approved followers see new works</small></span><input type="checkbox" id="privateAccount"></label><label class="setting-row"><span><b>Activity notifications</b><small>Likes, follows and challenge updates</small></span><input type="checkbox" checked id="activityNotifications"></label><label class="setting-row"><span><b>Direct messages</b><small>Allow messages from followed creators</small></span><input type="checkbox" checked id="dmSetting"></label><button class="danger-action" data-logout>Sign out</button><button class="danger-action" data-delete-account>Delete account</button></div>`);
  }
  if(e.target.id==="createCollection"){
    openAction(`<div class="action-head"><strong>New collection</strong><button data-close-action>×</button></div><div class="dm-modal"><input id="collectionName" placeholder="Collection name"><button class="primary-action" id="saveCollection" style="width:100%;margin-top:10px">Create collection</button></div>`);
  }
});

main.addEventListener("input",async e=>{
  if(e.target.id==="exploreSearch"){
    const q=e.target.value.trim();
    if(!q){loadExplore(document.querySelector(".chips button.active")?.dataset.category||"All","");return}
    if(q.length<2)return;
    const active=document.querySelector(".chips button.active");
    loadExplore(active?.dataset.category||"All",q);
  }
});

document.getElementById("actionModal").addEventListener("click",async e=>{
  if(e.target.closest("[data-close-action]")){closeAction();return}
  if(e.target.closest("[data-close-action]")){closeAction();return}

  const commentForm=e.target.closest("[data-comment-form]");
  if(commentForm && e.target.type==="submit"){
    e.preventDefault();
    const input=commentForm.querySelector("input");const text=input.value.trim();if(!text)return;
    try{
      await api(`/api/posts/${commentForm.dataset.commentForm}/comments`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({text})});
      await loadFeed();closeAction();toast("Comment published");
    }catch(error){toast(error.message)}
  }

  if(e.target.id==="saveLineage"){
    lineageSource=document.getElementById("lineageSource").value.trim();
    closeAction();toast(lineageSource?"Lineage source added":"Inspiration source cleared");
  }
  if(e.target.id==="saveProfile"){
    const name=document.getElementById("profileName").value.trim();
    const bio=document.getElementById("profileBio").value.trim();
    const username=document.getElementById("profileUsername").value.trim();
    try{
      const data=await api("/api/me",{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({name,bio,username})});
      currentUser=data.user;closeAction();renderProfile();toast("Profile updated");
    }catch(error){toast(error.message)}
  }
  if(e.target.id==="createCollection"){
    openAction(`<div class="action-head"><strong>New collection</strong><button data-close-action>×</button></div><div class="dm-modal"><input id="collectionName" placeholder="Collection name"><button class="primary-action" id="saveCollection" style="width:100%;margin-top:10px">Create collection</button></div>`);
  }
  if(e.target.id==="saveCollection"){
    const name=document.getElementById("collectionName").value.trim();
    if(!name){toast("Collection name required");return}
    try{await api("/api/collections",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({name})});closeAction();toast("Collection created");renderProfile()}catch(error){toast(error.message)}
  }
  if(e.target.closest("[data-report]")){
    const id=e.target.closest("[data-report]").dataset.report;
    try{await api("/api/reports",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({postId:id,reason:"Inappropriate or misleading AI visual"})});closeAction();toast("Report submitted for review")}catch(error){toast(error.message)}
  }
  if(e.target.closest("[data-copy-link]")){
    const id=e.target.closest("[data-copy-link]").dataset.copyLink;
    try{await navigator.clipboard?.writeText(`${location.origin}/#creation/${id}`)}catch{}
    closeAction();toast("Creation link copied");
  }
  if(e.target.closest("[data-block-post]")){
    const id=e.target.closest("[data-block-post]").dataset.blockPost;
    const post=feedPosts.find(p=>p.id===id);
    if(post?.userId)try{await api(`/api/users/${post.userId}/block`,{method:"PUT"});closeAction();toast("Creator blocked")}catch(error){toast(error.message)}
  }
  if(e.target.closest("[data-challenge-submit]")){
    const id=e.target.closest("[data-challenge-submit]").dataset.challengeSubmit;
    try{await api(`/api/challenges/${id}/submissions`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({})});closeAction();toast("Challenge submission recorded")}catch(error){toast(error.message)}
  }
  if(e.target.closest("[data-challenge-upload]")){
    closeAction();openUpload();
  }
  if(e.target.closest("[data-logout]")){
    try{await api("/api/auth/logout",{method:"POST"});closeAction();currentUser=null;feedPosts=[];showAuth()}catch(error){toast(error.message)}
  }
  if(e.target.closest("[data-delete-account]")){
    if(window.confirm("Permanently delete this ATROF account and its data?")){
      api("/api/me",{method:"DELETE"}).then(()=>{closeAction();currentUser=null;feedPosts=[];showAuth();toast("Account deleted")}).catch(error=>toast(error.message));
    }
  }
  if(e.target.closest("[data-preview-save]")){closeAction();toast("Saved to your collection")}
  if(e.target.closest("[data-preview-share]")){closeAction();toast("Creation link copied")}
  if(e.target.closest("[data-follow-user]")){
    const id=e.target.closest("[data-follow-user]").dataset.followUser;
    try{
      const data=await api(`/api/users/${encodeURIComponent(id)}/follow`,{method:"PUT"});
      closeAction();toast(data.following?"Following creator":"Unfollowed creator");
      await loadFeed();
    }catch(error){toast(error.message)}
  }
  if(e.target.closest("[data-message-user]")){
    const id=e.target.closest("[data-message-user]").dataset.messageUser;
    try{
      const data=await api(`/api/messages/${encodeURIComponent(id)}`);
      openAction(`<div class="action-head"><strong>Direct message</strong><button data-close-action>×</button></div><div class="comment-list">${data.messages.map(m=>`<div class="comment-item"><div><b>${m.sender?.name||"Creator"}</b><p>${m.text}</p></div></div>`).join("")||'<p style="color:var(--muted);text-align:center;padding:25px">Start the conversation</p>'}</div><form class="comment-compose" data-message-form="${id}"><input name="text" placeholder="Write a message..." required><button type="submit">Send</button></form>`);
    }catch(error){toast(error.message)}
  }
  const messageForm=e.target.closest("[data-message-form]");
  if(messageForm && e.target.type==="submit"){
    e.preventDefault();
    const input=messageForm.querySelector("input");const text=input.value.trim();if(!text)return;
    try{
      await api(`/api/messages/${encodeURIComponent(messageForm.dataset.messageForm)}`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({text})});
      const data=await api(`/api/messages/${encodeURIComponent(messageForm.dataset.messageForm)}`);
      openAction(`<div class="action-head"><strong>Direct message</strong><button data-close-action>×</button></div><div class="comment-list">${data.messages.map(m=>`<div class="comment-item"><div><b>${m.sender?.name||"Creator"}</b><p>${m.text}</p></div></div>`).join("")}</div><form class="comment-compose" data-message-form="${messageForm.dataset.messageForm}"><input name="text" placeholder="Write a message..." required><button type="submit">Send</button></form>`);
    }catch(error){toast(error.message)}
  }
});

document.getElementById("actionModal").addEventListener("change", e=>{
  if(e.target.id==="localeSetting"){
    window.I18N?.setLocale(e.target.value);
    toast("Interface language saved");
  }
  if(e.target.id==="privateAccount"){
    api("/api/me",{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({privateAccount:e.target.checked})}).catch(error=>toast(error.message));
  }
});

startApp();

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch(() => undefined);
  });
}
