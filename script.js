const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];
const STORAGE_KEY = "kz_measure_history_v1";
let currentMode = "dimensions";
let currentResult = null;
let points = [{x:"0",y:"0"},{x:"20",y:"0"},{x:"18",y:"15"},{x:"2",y:"12"}];

const format = (n, digits=2) => new Intl.NumberFormat("ru-RU",{maximumFractionDigits:digits}).format(n);
const escapeHtml = (s) => String(s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function readHistory(){try{const data=JSON.parse(localStorage.getItem(STORAGE_KEY)||"[]");return Array.isArray(data)?data:[]}catch{return []}}
function writeHistory(items){localStorage.setItem(STORAGE_KEY,JSON.stringify(items))}
function showMessage(text, title="Проверьте данные", onAccept=null){
  const dialog = $("#notice");
  const cancel = dialog.querySelector(".secondary");
  const accept = dialog.querySelector(".primary");
  $("#noticeTitle").textContent = title;
  $("#noticeText").textContent = text;
  cancel.classList.toggle("hidden", !onAccept);
  accept.textContent = onAccept ? "Удалить" : "Хорошо";
  accept.classList.toggle("destructive", !!onAccept);
  accept.type = "button";
  accept.onclick = () => {
    dialog.close();
    if (onAccept) {
      try { onAccept(); renderHistory(); }
      catch { showMessage("Не удалось изменить сохранённые данные.", "Ошибка записи"); }
    }
  };
  dialog.showModal();
  (onAccept ? cancel : accept).focus();
}
function setView(view){
  const isHistory=view==="history";
  $("#calculatorView").classList.toggle("hidden",isHistory);
  $("#historyView").classList.toggle("hidden",!isHistory);
  $$(".nav-btn").forEach(b=>b.classList.toggle("active",b.dataset.view===view));
  if(isHistory) renderHistory();
}
$$(".nav-btn").forEach(b=>b.addEventListener("click",()=>setView(b.dataset.view)));
$("#goCalculator").addEventListener("click",()=>setView("calculator"));

function setMode(mode){
  currentMode=mode; 
  $$(".mode-btn").forEach(b=>{const active=b.dataset.mode===mode;b.classList.toggle("selected",active);b.setAttribute("aria-selected",String(active))});
  $("#dimensionForm").classList.toggle("hidden",mode!=="dimensions");
  $("#coordinateForm").classList.toggle("hidden",mode!=="coordinates");
  resetResult();
}
$$(".mode-btn").forEach(b=>b.addEventListener("click",()=>setMode(b.dataset.mode)));

function renderPoints(){
  $("#pointsList").innerHTML=points.map((pt,i)=>`<div class="point-row">
    <span class="point-number">${i+1}</span>
    <input type="number" step="any" inputmode="decimal" aria-label="Координата X точки ${i+1}" placeholder="X" value="${escapeHtml(pt.x)}" data-index="${i}" data-axis="x">
    <input type="number" step="any" inputmode="decimal" aria-label="Координата Y точки ${i+1}" placeholder="Y" value="${escapeHtml(pt.y)}" data-index="${i}" data-axis="y">
    <button class="remove-point" type="button" data-remove="${i}" aria-label="Удалить точку ${i+1}" ${points.length<=3?"disabled":""}>×</button>
  </div>`).join("");
  $("#pointCount").textContent=`${points.length} ${points.length===1?"точка":points.length<5?"точки":"точек"}`;
}
$("#pointsList").addEventListener("input",e=>{
  const input=e.target.closest("input");if(!input)return;
  points[Number(input.dataset.index)][input.dataset.axis]=input.value;
});
$("#pointsList").addEventListener("click",e=>{
  const btn=e.target.closest("[data-remove]");if(!btn||points.length<=3)return;
  points.splice(Number(btn.dataset.remove),1);renderPoints();
});
$("#addPoint").addEventListener("click",()=>{if(points.length>=100){showMessage("Можно добавить не более 100 точек.");return}points.push({x:"",y:""});renderPoints();$("#pointsList .point-row:last-child input").focus()});
renderPoints();

function resetResult(){
  currentResult=null;$("#emptyResult").classList.remove("hidden");$("#resultContent").classList.add("hidden");$("#plotWrap").classList.add("hidden");
  $("#saveResult").disabled=false;$("#saveResult").textContent="Сохранить замер";
}
function displayResult(result){
  currentResult=result;
  $("#saveResult").disabled=false; $("#saveResult").textContent="Сохранить замер";
  $("#emptyResult").classList.add("hidden");$("#resultContent").classList.remove("hidden");
  $("#areaValue").textContent=`${format(result.area)} м²`;
  $("#hectareValue").textContent=`${format(result.area/10000,4)} га`;
  $("#perimeterValue").textContent=`${format(result.perimeter)} м`;
  if(result.mode==="coordinates"){drawPlot(result.points);$("#plotWrap").classList.remove("hidden")}else $("#plotWrap").classList.add("hidden");
  
}
function calculateRectangle(length,width){
  if(!Number.isFinite(length)||!Number.isFinite(width)||length<=0||width<=0)throw Error("Введите положительные значения длины и ширины.");
  return {area:length*width,perimeter:2*(length+width),mode:"dimensions",length,width};
}
function calculatePolygon(pts){
  if(pts.length<3)throw Error("Для расчёта необходимо добавить не менее трёх точек.");
  const coords=pts.map((p,i)=>{
    const x=Number(p.x),y=Number(p.y);
    if(p.x.trim()===""||p.y.trim()===""||!Number.isFinite(x)||!Number.isFinite(y))throw Error(`Проверьте координаты точки № ${i+1}.`);
    return {x,y};
  });
  const distinct=new Set(coords.map(p=>`${p.x},${p.y}`));
  if(distinct.size<3)throw Error("Для построения контура нужны как минимум три различные точки.");
  let sum=0,perimeter=0;
  for(let i=0;i<coords.length;i++){
    const a=coords[i],b=coords[(i+1)%coords.length];
    sum+=a.x*b.y-b.x*a.y;
    perimeter+=Math.hypot(b.x-a.x,b.y-a.y);
  }
  const area=Math.abs(sum)/2;
  if(area<=1e-9)throw Error("Площадь контура равна нулю. Проверьте порядок и значения координат.");
  return {area,perimeter,mode:"coordinates",points:coords};
}
$("#dimensionForm").addEventListener("submit",e=>{
  e.preventDefault();
  try{displayResult(calculateRectangle(Number($("#length").value),Number($("#width").value)))}catch(err){showMessage(err.message)}
});
$("#coordinateForm").addEventListener("submit",e=>{
  e.preventDefault();
  try{displayResult(calculatePolygon(points))}catch(err){showMessage(err.message)}
});
$("#clearDimensions").addEventListener("click",()=>{setTimeout(()=>{resetResult()},0)});
$("#clearCoordinates").addEventListener("click",()=>{points=[{x:"",y:""},{x:"",y:""},{x:"",y:""}];renderPoints();resetResult()});
$("#newCalculation").addEventListener("click",()=>{
  if(currentMode==="dimensions"){$("#dimensionForm").reset()}else{$("#clearCoordinates").click()}
  resetResult();
});
function drawPlot(pts){
  const svg=$("#plot"),xs=pts.map(p=>p.x),ys=pts.map(p=>p.y);
  const minX=Math.min(...xs),maxX=Math.max(...xs),minY=Math.min(...ys),maxY=Math.max(...ys);
  const dx=maxX-minX||1,dy=maxY-minY||1,pad=25,w=270,h=160;
  const scale=Math.min(w/dx,h/dy);
  const ox=(320-dx*scale)/2,oy=(210-dy*scale)/2;
  const xy=pts.map(p=>({x:ox+(p.x-minX)*scale,y:210-(oy+(p.y-minY)*scale)}));
  const path=xy.map((p,i)=>`${i?"L":"M"}${p.x},${p.y}`).join(" ")+" Z";
  svg.innerHTML=`<defs><pattern id="grid" width="16" height="16" patternUnits="userSpaceOnUse"><path d="M 16 0 L 0 0 0 16" fill="none" stroke="#e4ede8" stroke-width="1"/></pattern></defs><rect width="320" height="210" fill="url(#grid)"/><path d="${path}" fill="rgba(0,189,189,.16)" stroke="#00bdbd" stroke-width="2.5" stroke-linejoin="round"/>${xy.map((p,i)=>`<circle cx="${p.x}" cy="${p.y}" r="4" fill="#006363" stroke="#fff" stroke-width="1.5"/><text x="${p.x+7}" y="${p.y-7}" font-size="9" fill="#26483d">${i+1}</text>`).join("")}`;
}
$("#saveResult").addEventListener("click",()=>{
  if(!currentResult)return;
  const item={...currentResult,id:Date.now().toString(36)+Math.random().toString(36).slice(2,7),createdAt:new Date().toISOString()};
  const history=readHistory();history.unshift(item);
  try{writeHistory(history);showMessage("Замер сохранён в истории на этом устройстве.", "Замер сохранён");$("#saveResult").textContent="Сохранено ✓";$("#saveResult").disabled=true}
  catch{showMessage("Не удалось сохранить данные. Возможно, хранилище браузера недоступно.", "Ошибка сохранения")}
});
function renderHistory(){
  const items=readHistory();$("#historyList").innerHTML="";
  $("#emptyHistory").classList.toggle("hidden",items.length>0);
  $("#historyList").classList.toggle("hidden",items.length===0);
  items.forEach(item=>{
    const date=new Date(item.createdAt).toLocaleString("ru-RU",{dateStyle:"short",timeStyle:"short"});
    const mode=item.mode==="dimensions"?"По длине и ширине":"По координатам";
    const node=document.createElement("article");node.className="history-item";
    node.innerHTML=`<div class="history-info"><strong>${mode}</strong><small>${date}</small></div><div class="history-values"><strong>${format(item.area)} м²</strong><small>Периметр: ${format(item.perimeter)} м</small></div><div class="history-actions"><button class="mini-btn" data-open="${escapeHtml(item.id)}">Открыть</button><button class="mini-btn delete" data-delete="${escapeHtml(item.id)}" aria-label="Удалить замер">×</button></div>`;
    $("#historyList").append(node);
  });
}
$("#historyList").addEventListener("click",e=>{
  const open=e.target.closest("[data-open]"),del=e.target.closest("[data-delete]");
  if(open){const item=readHistory().find(x=>x.id===open.dataset.open);if(item)openDetails(item)}
  if(del) showMessage("Этот замер будет удалён из истории.", "Удалить замер?", () => writeHistory(readHistory().filter(x=>x.id!==del.dataset.delete)));
});
function openDetails(item){
  $("#modalTitle").textContent=item.mode==="dimensions"?"Расчёт по размерам":"Расчёт по координатам";
  const date=new Date(item.createdAt).toLocaleString("ru-RU");
  let extra=item.mode==="dimensions"?`<div class="detail-cell"><small>Длина</small><strong>${format(item.length)} м</strong></div><div class="detail-cell"><small>Ширина</small><strong>${format(item.width)} м</strong></div>`:`<div class="detail-points"><b>Координаты точек:</b><br>${item.points.map((p,i)=>`${i+1}. X: ${format(p.x,4)} м; Y: ${format(p.y,4)} м`).join("<br>")}</div>`;
  $("#modalBody").innerHTML=`<div class="detail-grid"><div class="detail-cell"><small>Площадь</small><strong>${format(item.area)} м²</strong></div><div class="detail-cell"><small>Площадь</small><strong>${format(item.area/10000,4)} га</strong></div><div class="detail-cell"><small>Периметр</small><strong>${format(item.perimeter)} м</strong></div><div class="detail-cell"><small>Дата</small><strong>${escapeHtml(date)}</strong></div>${extra}</div>`;
  $("#detailModal").classList.remove("hidden");
}
function closeModal(){$("#detailModal").classList.add("hidden")}
$("#closeModal").addEventListener("click",closeModal);$("#closeModalBottom").addEventListener("click",closeModal);
$("#detailModal").addEventListener("click",e=>{if(e.target.dataset.close)closeModal()});
document.addEventListener("keydown",e=>{if(e.key==="Escape")closeModal()});
$("#clearHistory").addEventListener("click",()=>{
  const items=readHistory();if(!items.length)return;
  showMessage("Все сохранённые замеры будут удалены. Это действие нельзя отменить.", "Очистить историю?", () => writeHistory([]));
});
renderHistory();
