
(function(){try{var t=localStorage.getItem('dh-theme');if(t!=='light')document.documentElement.classList.add('dark');}catch(e){document.documentElement.classList.add('dark');}})();
function dhToggleTheme(){var d=document.documentElement.classList.toggle('dark');try{localStorage.setItem('dh-theme',d?'dark':'light');}catch(e){}var b=document.getElementById('themeBtn');if(b)b.textContent=d?'☀ হালকা':'☾ অন্ধকার';}
document.addEventListener('DOMContentLoaded',function(){var b=document.getElementById('themeBtn');if(b)b.textContent=document.documentElement.classList.contains('dark')?'☀ হালকা':'☾ অন্ধকার';});
