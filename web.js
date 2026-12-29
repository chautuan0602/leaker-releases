// Chỉ dùng cho bản web: cài lên màn hình chính, chạy khi mất mạng và cập nhật.
(()=>{
 const $=id=>document.getElementById(id),check=$('check'),gate=$('gate')
 const ios=/iPhone|iPad|iPod/.test(navigator.userAgent)||navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1
 const installed=navigator.standalone===true||matchMedia('(display-mode: standalone)').matches
 if(ios&&!installed){
 const tip=document.createElement('p');tip.id='install-tip'
 tip.innerHTML='<b>Cài lên iPhone:</b> trong Safari, chọn <b>Chia sẻ</b> → <b>Thêm vào MH chính</b>, rồi mở Leaker từ biểu tượng mới.'
 gate.prepend(tip)
 }
 const note=text=>{const box=$('dashboard').hidden?$('notice'):$('toast');box.textContent=text;setTimeout(()=>{if(box.textContent===text)box.textContent=''},6000)}
 check.textContent='Kiểm tra cập nhật'
 if(!('serviceWorker' in navigator)){check.onclick=()=>location.reload();return}
 let registration,reloading=false,accepted=false
 // Bản đầu tiên nhận quyền điều khiển trang thì không cần tải lại
 const controlled=!!navigator.serviceWorker.controller
 navigator.serviceWorker.addEventListener('controllerchange',()=>{if(!reloading&&(controlled||accepted)){reloading=true;location.reload()}})
 const bar=document.createElement('div');bar.id='web-update';bar.hidden=true
 const text=document.createElement('span'),go=document.createElement('button');text.textContent='Có bản Leaker mới';go.textContent='Cập nhật'
 go.onclick=()=>{accepted=true;go.disabled=true;registration.waiting?.postMessage('activate')}
 bar.append(text,go);document.body.append(bar)
 // Tải lại trang sẽ phải đăng nhập lại, nên chỉ tự cập nhật khi còn ở màn hình đăng nhập và chưa gõ gì
 function ready(){
 if(!registration.waiting||!navigator.serviceWorker.controller)return
 if($('dashboard').hidden&&!$('username').value&&!$('password').value)go.onclick()
 else bar.hidden=false
 }
 function follow(worker){worker?.addEventListener('statechange',()=>{if(worker.state==='installed')ready()})}
 navigator.serviceWorker.register('sw.js',{updateViaCache:'none'}).then(r=>{
 registration=r;ready();follow(r.installing);r.addEventListener('updatefound',()=>follow(r.installing))
 let last=Date.now()
 const look=()=>{if(!document.hidden&&Date.now()-last>3600000){last=Date.now();r.update().catch(()=>{})}}
 document.addEventListener('visibilitychange',look);setInterval(look,60000)
 }).catch(()=>{})
 navigator.storage?.persist?.().catch(()=>{})
 check.onclick=async()=>{
 if(!registration)return location.reload()
 note('Đang kiểm tra…')
 try{await registration.update();if(registration.waiting)ready();else note(registration.installing?'Đang tải bản mới…':'Bạn đang dùng bản mới nhất.')}
 catch{note('Chưa kiểm tra được. Hãy kiểm tra mạng.')}
 }
})()
