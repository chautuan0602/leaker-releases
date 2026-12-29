// Tạo bởi web.cjs. Tên bộ nhớ đổi theo nội dung, nên mỗi lần đăng bản mới trình duyệt tự nhận ra.
const cacheName='leaker-web-3.2.8-31d2f2892338',files=["./","bundle.js","style.css","web.js","web.css","manifest.webmanifest","leaker-icon.png","icon-180.png","icon-192.png","icon-512.png"]
self.addEventListener('install',e=>e.waitUntil(caches.open(cacheName).then(c=>c.addAll(files.map(f=>new Request(f,{cache:'reload'}))))))
self.addEventListener('message',e=>{if(e.data==='activate')self.skipWaiting()})
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('leaker-web-')&&k!==cacheName).map(k=>caches.delete(k)))).then(()=>self.clients.claim())))
// Chỉ phục vụ tệp của Leaker. Giá, đăng nhập và đồng bộ luôn đi thẳng ra mạng.
self.addEventListener('fetch',e=>{
 const url=new URL(e.request.url),scope=new URL(self.registration.scope)
 if(e.request.method!=='GET'||url.origin!==scope.origin||!url.pathname.startsWith(scope.pathname))return
 const name=url.pathname.slice(scope.pathname.length)
 const key=e.request.mode==='navigate'&&(name===''||name==='index.html')?'./':files.includes(name)?name:null
 if(key)e.respondWith(caches.open(cacheName).then(c=>c.match(key)).then(hit=>hit||fetch(e.request)))
})
