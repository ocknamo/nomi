// 図の中で、選んだ経路だけを強調する。
const map=document.getElementById('map'),btns=[...document.querySelectorAll('button[data-f]')];
for(const b of btns)b.addEventListener('click',()=>{
  const f=b.dataset.f;
  map.dataset.flow=f;
  for(const x of btns)x.setAttribute('aria-pressed',x===b);
  for(const g of map.querySelectorAll('.p'))g.classList.toggle('on',g.dataset.in.split(' ').includes(f));
});
