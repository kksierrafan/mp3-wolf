const form=document.querySelector('#convert-form');
const button=document.querySelector('#submit');
const status=document.querySelector('#status');
const download=document.querySelector('#download');
const serverInput=document.querySelector('#server');
serverInput.value=localStorage.getItem('mp3wolf-server')||'';
serverInput.addEventListener('change',()=>localStorage.setItem('mp3wolf-server',serverInput.value.trim().replace(/\\/$/,'')));
form.addEventListener('submit',async e=>{
  e.preventDefault();
  const base=serverInput.value.trim().replace(/\\/$/,'');
  if(!base){status.textContent='Najpierw wpisz adres wdrożonego serwera MP3 Wolf (HTTPS).';serverInput.focus();return;}
  if(!/^https:\\/\\//i.test(base)){status.textContent='Adres serwera musi zaczynać się od https://';return;}
  download.hidden=true;button.disabled=true;button.querySelector('span').textContent='Pracuję…';
  status.textContent='Pobieranie pliku i konwersja do MP3. To może chwilę potrwać.';
  try{
    const response=await fetch(base+'/api/convert',{method:'POST',body:new FormData(form)});
    if(!response.ok){let message='Konwersja nie powiodła się.';try{const data=await response.json();message=data.detail||message}catch{}throw new Error(message);}
    const blob=await response.blob();const href=URL.createObjectURL(blob);
    download.href=href;download.download='mp3-wolf.mp3';download.hidden=false;
    status.textContent='Gotowe. Twój plik MP3 jest przygotowany.';
  }catch(err){status.textContent=err.message||'Błąd połączenia z serwerem. Sprawdź adres i spróbuj ponownie.';}
  finally{button.disabled=false;button.querySelector('span').textContent='Konwertuj';}
});