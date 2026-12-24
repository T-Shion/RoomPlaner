const query=new URLSearchParams(location.search)
if(query.has('tips')){
  const slug=query.get('tips')
  location.replace('/tips/'+(slug && /^[a-z-]+$/.test(slug)?slug+'/':''))
}else void import('./app.tsx')
