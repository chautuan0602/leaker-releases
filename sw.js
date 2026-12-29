self.addEventListener('install',event=>event.waitUntil(self.skipWaiting()))
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()))
self.addEventListener('fetch',event=>{
 const u=new URL(event.request.url)
 if(event.request.mode==='navigate'&&u.origin===self.location.origin&&['/leaker-releases/','/leaker-releases/index.html'].includes(u.pathname))
 event.respondWith(Response.redirect(new URL('/leaker-platform/'+u.search,u.origin).href,302))
})
