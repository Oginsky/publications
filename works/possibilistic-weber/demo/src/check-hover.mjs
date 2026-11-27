import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import * as M from './model.mjs';
import {mathHTML,mathMarkup,mathSvg} from './math.mjs';
const read=name=>readFileSync(new URL(name,import.meta.url),'utf8');
const elements=new Map(),messages=[],blobs=[],documentListeners={};
const element=selector=>{
  if(!elements.has(selector))elements.set(selector,{value:selector==='#speed'?3:'',checked:false,hidden:true,style:{setProperty(name,value){this[name]=value;}},dataset:{},innerHTML:'',textContent:'',listeners:{},classList:{values:new Set(),toggle(){},add(name){this.values.add(name);},remove(name){this.values.delete(name);}},addEventListener(type,fn){this.listeners[type]=fn;},setAttribute(name,value){this[name]=value;},focus(){},click(){},close(){this.open=false;},showModal(){this.open=true;},contains(){return false;},getBoundingClientRect(){return {left:0,top:0,right:800,bottom:600,width:800,height:600};},setPointerCapture(){},hasPointerCapture(){return false;}});
  return elements.get(selector);
};
const document={querySelector:element,querySelectorAll:selector=>selector==='[data-tooltip]'?['#play','#step','#export','#theme'].map(element):[],createElement:()=>({click(){}}),body:{dataset:{}},addEventListener(type,fn){(documentListeners[type]??=[]).push(fn);},hidden:false};
class Scene{
  constructor(){this.width=800;this.height=600;this.bounds={xmin:-10,xmax:20,ymin:-10,ymax:20,span:30};this.P={origin:[0,0],scale:20};this.Z=8;}
  fit(){} changed(){} render(){} at(x,y){return [200+20*x,200-20*y];} floor(x,y){return [x/10,y/10];}
}
let requests=0;
const context=vm.createContext({M,mathHTML,mathMarkup,mathSvg,MathSpace:Scene,document,window:{},WORKER_SOURCE:'',Worker:class{postMessage(m){messages.push(m);}},URL:{createObjectURL:()=>'',revokeObjectURL(){}},Blob:class{constructor(parts){blobs.push(parts.join(''));}},ResizeObserver:class{observe(){}},getComputedStyle:()=>({getPropertyValue:()=> '390px',paddingLeft:'0',paddingRight:'0'}),IntersectionObserver:class{observe(){}},requestAnimationFrame:()=>++requests,cancelAnimationFrame(){},setTimeout:()=>1,clearTimeout(){},matchMedia:()=>({matches:false})});
vm.runInContext(read('renderer.mjs').split('class MathSpace')[0]+read('app.mjs'),context);
const app=vm.runInContext('app',context),stage=element('#stage'),state=()=>JSON.stringify(context.window.weberState());
const move=(x,y)=>stage.listeners.pointermove({clientX:x,clientY:y});
assert.deepEqual(JSON.parse(JSON.stringify(app.display)),{grid:true,labels:true,contours:false,paths:true,gradient:true,step:true,rays:'none'});
assert.deepEqual(JSON.parse(JSON.stringify(app.solver)),M.solverDefaults);assert.equal(app.objects[2].type,'triangle');
assert.match(element('#criterion-formula').innerHTML,/F_p\(x\)/);
assert.match(element('#coordinates-tip').textContent,/Начальная точка/);
assert.match(element('#bound-tip').innerHTML,/Не учитывает погрешность квадратуры/);
const originalP=app.p;app.p=Infinity;vm.runInContext('render()',context);assert.match(element('#criterion-formula').innerHTML,/F_\\infty/);app.p=originalP;vm.runInContext('render()',context);
app.display.gradient=false;app.display.step=false;
let before=state(),count=requests;
move(80,30);assert.equal(app.hover,null);assert.equal(requests,count);
app.display.gradient=true;app.display.step=true;
vm.runInContext('running=true',context);before=state();
move(80,30);assert.deepEqual(Array.from(app.hover),[8,3]);assert.equal(state(),before);
move(100,60);assert.deepEqual(Array.from(app.hover),[10,6]);assert.equal(state(),before);
stage.listeners.pointerleave();assert.equal(app.hover,null);assert.equal(state(),before);
app.tool='pan';move(80,30);assert.equal(app.hover,null);app.tool='select';
move(80,30);stage.listeners.pointerdown({button:2,clientX:80,clientY:30,pointerId:1,preventDefault(){}});assert.equal(app.hover,null);move(90,40);assert.equal(app.hover,null);stage.listeners.pointerup({pointerId:1});
app.display.gradient=false;app.display.step=false;vm.runInContext('raf=0',context);count=requests;
stage.listeners.wheel({clientX:80,clientY:30,deltaY:100,preventDefault(){}});assert.ok(requests>count);
app.display.step=true;stage.listeners.wheel({clientX:80,clientY:30,deltaY:100,preventDefault(){}});assert.deepEqual(Array.from(app.hover),[8,3]);
// Settings reach the worker, reset the active run, and remain attached to old runs.
element('#step').listeners.click();const firstRun=app.selectedRun;
assert.deepEqual(JSON.parse(JSON.stringify(messages.find(m=>m.type==='init').solver)),M.solverDefaults);
assert.equal(firstRun.quadratureOrder,64);assert.notEqual(firstRun.objects,app.objects);assert.notEqual(firstRun.objects[0],app.objects[0]);assert.equal(firstRun.objects[0].x,app.objects[0].x);
element('#reduction').checked=false;element('#reduction').listeners.change();assert.equal(app.model.reduction,false);assert.equal(app.selectedRun,null);assert.equal(firstRun.solver.reduction,true);assert.equal(app.runs.length,1);
element('#eta0').value=7;element('#eta0').listeners.change();assert.equal(app.solver.eta0,7);
await element('#export').listeners.click();const exported=JSON.parse(blobs.at(-1));assert.equal(exported.solver.reduction,false);assert.equal(exported.solver.eta0,7);
let written=null,closed=false,pickerOptions;
context.window.showSaveFilePicker=async options=>{pickerOptions=options;return {createWritable:async()=>({write:async blob=>{written=blob;},close:async()=>{closed=true;}})};};
await element('#export').listeners.click();assert.ok(written);assert.ok(closed);assert.equal(pickerOptions.suggestedName,'weber-scene.json');
context.window.showSaveFilePicker=async()=>{throw Object.assign(new Error('cancelled'),{name:'AbortError'});};
const previousToast=element('#toast').textContent;await element('#export').listeners.click();assert.equal(element('#toast').textContent,previousToast);
context.window.showSaveFilePicker=async()=>{throw new Error('disk full');};
await element('#export').listeners.click();assert.match(element('#toast').textContent,/Не удалось сохранить: disk full/);
const importScene=async data=>element('#file-input').listeners.change({target:{files:[{size:100,text:async()=>JSON.stringify(data)}],value:'scene.json'}});
await importScene({...exported,solver:{...exported.solver,eta0:4}});assert.equal(app.solver.eta0,4);assert.equal(app.model.reduction,false);
const validState=state();await importScene({...exported,solver:{...exported.solver,algorithm:'removed'}});assert.equal(state(),validState);assert.match(element('#toast').textContent,/Неизвестный алгоритм/);
const legacy={...exported};delete legacy.solver;await importScene(legacy);assert.deepEqual(JSON.parse(JSON.stringify(app.solver)),M.solverDefaults);
vm.runInContext("loadExample('asymmetric');render()",context);
assert.deepEqual(Array.from(app.objects,o=>o.type),['beta','asymmetricLaplace','skewStudent']);
assert.equal(element('#geometry-control').hidden,false);assert.equal(element('#aspect-control').hidden,true);
assert.equal(element('#measure-left').hidden,false);assert.equal(element('#measure-radius').hidden,true);
assert.equal((element('#profile-chart').innerHTML.match(/<circle /g)||[]).length,2);
const oldCost=M.evaluate(app.x,app.model).F;
element('#obj-betaA').listeners.change({target:{value:'4'}});
element('#obj-angle').listeners.change({target:{value:'-35'}});
const newCost=M.evaluate(app.x,app.model).F;
assert.notEqual(oldCost,newCost);
element('#step').listeners.click();
const asymmetricRun=app.selectedRun;
assert.equal(messages.findLast(m=>m.type==='init').objects[0].betaA,4);
assert.equal(asymmetricRun.objects[0].angle,-35);
asymmetricRun.trace.push({k:0,x:app.x,...M.evaluate(app.x,app.model)});
const result=JSON.parse(vm.runInContext("calculationExport(app.selectedRun,{format:'json',input:true,output:false,iterations:false,every:1}).text",context));
assert.equal(result.input.objects[0].betaA,4);assert.equal(result.input.objects[2].nu,5);
await element('#export').listeners.click();
const asymmetricScene=JSON.parse(blobs.at(-1));
await importScene(legacy);await importScene(asymmetricScene);
assert.equal(M.evaluate(app.x,app.model).F,newCost);
assert.deepEqual(JSON.parse(JSON.stringify(app.objects)),asymmetricScene.objects);
vm.runInContext('setP(6);render()',context);assert.equal(element('#play').disabled,true);assert.match(element('#issue').textContent,/Skew-Student-t/);
vm.runInContext("loadExample('asymmetric-tails');render()",context);
assert.deepEqual(Array.from(app.objects,o=>o.type),['logNormal','skewNormal','gumbel','weibull']);
assert.equal(element('#sigma-control').hidden,false);assert.equal(element('#weibullShape-control').hidden,true);
element('#obj-sigma').listeners.change({target:{value:'.9'}});
vm.runInContext('setSelected(2)',context);
assert.equal(element('#skewNormalShape-control').hidden,false);
element('#obj-skewNormalShape').listeners.change({target:{value:'-7'}});
vm.runInContext('setSelected(4)',context);
assert.equal(element('#weibullShape-control').hidden,false);
element('#obj-weibullShape').listeners.change({target:{value:'1'}});
const tailsCost=M.evaluate(app.x,app.model).F;
await element('#export').listeners.click();
const tailsScene=JSON.parse(blobs.at(-1));
await importScene(legacy);await importScene(tailsScene);
assert.equal(M.evaluate(app.x,app.model).F,tailsCost);
assert.deepEqual(JSON.parse(JSON.stringify(app.objects)),tailsScene.objects);
vm.runInContext('setP(Infinity);render()',context);
assert.equal(element('#play').disabled,true);assert.match(element('#issue').textContent,/неограниченный носитель/);
await importScene(legacy);
element('#step').listeners.click();const saved=app.selectedRun;element('#eta0').value=8;element('#eta0').listeners.change();
element('#run-list').listeners.click({target:{closest:()=>({dataset:{runId:String(saved.id)}})}});assert.equal(app.solver.eta0,10);assert.equal(app.selectedRun,saved);
// Icon state and accessible names follow playback and theme; hints dismiss and reappear.
element('#play').listeners.click();assert.equal(element('#play')['aria-label'],'Пауза');assert.equal(element('#play')['aria-pressed'],'true');
element('#play').listeners.click();assert.equal(element('#play')['aria-label'],'Запустить');assert.equal(element('#play')['aria-pressed'],'false');
element('#theme').listeners.click();assert.equal(element('#theme')['aria-label'],'Светлая тема');
element('#theme').listeners.click();assert.equal(element('#theme')['aria-label'],'Тёмная тема');
documentListeners.keydown.at(-1)({key:'Escape'});assert.ok(element('#play').classList.values.has('tooltip-dismissed'));
element('#play').listeners.focus();assert.ok(!element('#play').classList.values.has('tooltip-dismissed'));
documentListeners.keydown.at(-1)({key:'Escape'});element('#step').listeners.pointerenter();assert.ok(!element('#step').classList.values.has('tooltip-dismissed'));
// Exercise the actual SVG renderer with WebGL and projection replaced.
const MathSpace=vm.runInNewContext(read('renderer.mjs')+'\nMathSpace;',{M,mathHTML,mathSvg,document,ResizeObserver:class{observe(){}}});
const camera=new MathSpace(element('#stage'));assert.equal(camera.heightFactor,.23);assert.equal(camera.elevation,25);assert.equal(camera.azimuth,55);
const scene=Object.assign(Object.create(MathSpace.prototype),{bounds:{xmin:-10,xmax:20,ymin:-10,ymax:20,span:30},Z:8,gl:{},meshTheme:'light',meshDirty:false,field:null,elevation:38,width:800,height:600,back:{},front:{},drawGL(){},at(x,y,z=0){return [100+10*x,200-10*y-10*z];}});
const objects=M.initialObjects(),sample={objects,model:M.createModel(objects),solver:{...M.solverDefaults,eta0:2,tolerance:1e-10},p:2,alpha:.4,view:'surfaces',selected:1,x:[8,7],start:[8,7],hover:[5,4],runs:[],selectedRun:null,iteration:0,display:{grid:false,labels:true,contours:false,paths:false,gradient:true,step:true,rays:'none'}};
const draw=()=>{const saved=JSON.stringify(sample);scene.render(sample);assert.equal(JSON.stringify(sample),saved);assert.ok(!/NaN|Infinity/.test(scene.front.innerHTML));assert.ok(!scene.front.innerHTML.includes('data-prox'));return scene.front.innerHTML;};
const stepMarker=svg=>svg.match(/<circle[^>]*data-step-result[^>]*>/)?.[0];
const stepSegment=svg=>svg.match(/<path[^>]*data-step-segment[^>]*>/)?.[0];
let svg=draw();assert.ok(svg.includes('data-probe="hover"'));assert.ok(svg.includes('data-subgradient'));assert.ok(stepMarker(svg));
for(const reduction of [true,false])for(const shape of ['circle','ellipse','rectangle'])for(const view of ['surfaces','levels','landscape']){
  sample.objects=objects.map((o,i)=>({...o,shape,aspect:.5+i,angle:20*i}));sample.solver.reduction=reduction;sample.model=M.createModel(sample.objects,2,64,reduction);sample.view=view;scene.field=view==='landscape'?{low:0,high:50,span:50,N:8}:null;
  sample.hover=[5,4];sample.selectedRun=null;sample.iteration=0;
  const preview=draw(),solver=M.startSolver(sample.model,[5,4],sample.solver);M.iterate(solver);
  const end=scene.at(...solver.x,scene.pointHeight(solver.x,sample));assert.equal(stepMarker(preview),scene.marker(end,5,'svg-probe','data-step-result'));
  sample.selectedRun={solver:{...sample.solver},k:solver.k};sample.x=solver.x;sample.iteration=solver.k;sample.hover=null;
  const actual=draw();sample.hover=[15,-7];assert.equal(stepMarker(draw()),stepMarker(actual));assert.equal(stepSegment(draw()),stepSegment(actual));
  // Historical preview uses its own k rather than the final iteration count.
  sample.x=[5,4];sample.iteration=0;assert.equal(stepSegment(draw()),stepSegment(preview));
}
sample.selectedRun=null;sample.hover=[5,4];sample.view='surfaces';scene.field=null;
for(const eta0 of [0,-1,NaN,1e7]){sample.solver.eta0=eta0;assert.equal(stepMarker(draw()),undefined);}sample.solver.eta0=2;
sample.objects=[objects[0]];sample.model=M.createModel(sample.objects);sample.hover=[0,0];assert.equal(stepMarker(draw()),undefined,'A zero subgradient has no next step');
console.log('Hover, exact step geometry for every shape/reduction/view, historical k, settings/worker handoff, JSON round-trip, legacy scenes and invalid import passed.');

// All information dialogs dismiss on a backdrop click, but not on padding or a drag out.
for(const id of ['help','model-dialog','criterion-dialog']){
  const dialog=element('#'+id),event=(x,y)=>({target:dialog,clientX:x,clientY:y});
  dialog.open=true;dialog.listeners.pointerdown(event(20,20));dialog.listeners.click(event(20,20));assert.equal(dialog.open,true);
  dialog.listeners.pointerdown(event(20,20));dialog.listeners.click(event(-10,20));assert.equal(dialog.open,true);
  dialog.listeners.pointerdown(event(-10,20));dialog.listeners.pointercancel();dialog.listeners.click(event(-10,20));assert.equal(dialog.open,true);
  dialog.listeners.pointerdown(event(-10,20));dialog.listeners.click(event(-10,20));assert.equal(dialog.open,false);
}

// The header and footer lead to different content; switching never stacks the two windows.
element('#help-open').listeners.click();assert.equal(element('#help').open,true);assert.equal(element('#model-dialog').open,false);
element('#model-from-help').listeners.click();assert.equal(element('#help').open,false);assert.equal(element('#model-dialog').open,true);
element('#help-open').listeners.click();assert.equal(element('#model-dialog').open,false);assert.equal(element('#help').open,true);
element('#help-footer').listeners.click();assert.equal(element('#help').open,false);assert.equal(element('#model-dialog').open,true);

// The splitter preserves the minimum and the scene's space, and responds to keys.
const splitter=element('#analysis-splitter'),panel=element('#analysis-panel'),bench=element('.workbench');
bench.getBoundingClientRect=()=>({width:1200});panel.getBoundingClientRect=()=>({width:500});
const pointer=(x,id=7)=>({button:0,clientX:x,pointerId:id,preventDefault(){}});
splitter.listeners.pointerdown(pointer(700));splitter.listeners.pointermove(pointer(600));assert.equal(bench.style['--analysis-width'],'600px');
splitter.listeners.pointermove(pointer(1000));assert.equal(bench.style['--analysis-width'],'390px');
splitter.listeners.pointermove(pointer(0));assert.equal(bench.style['--analysis-width'],'680px');
splitter.listeners.pointerup(pointer(650,8));splitter.listeners.pointermove(pointer(600));assert.equal(bench.style['--analysis-width'],'600px');
splitter.listeners.pointercancel();splitter.listeners.pointermove(pointer(650));assert.equal(bench.style['--analysis-width'],'600px');
for(const [key,expected] of [['ArrowLeft','520px'],['ArrowRight','480px'],['Home','390px'],['End','680px']]){
  splitter.listeners.keydown({key,preventDefault(){}});assert.equal(bench.style['--analysis-width'],expected);
}
assert.equal(splitter['aria-valuemin'],'390');assert.equal(splitter['aria-valuemax'],'680');
context.matchMedia=()=>({matches:true});splitter.listeners.pointerdown(pointer(700));splitter.listeners.pointermove(pointer(600));assert.equal(bench.style['--analysis-width'],'680px');

// Pointer focus hides the scene ring; keyboard navigation restores it.
stage.listeners.pointerdown({button:0,clientX:70,clientY:60,pointerId:21,preventDefault(){}});
assert.ok(stage.classList.values.has('pointer-focus'));
stage.listeners.pointerup({pointerId:21});
documentListeners.keydown[0]({key:'Tab'});assert.ok(!stage.classList.values.has('pointer-focus'));

// Iteration tables sample actual k, preserve all history and bound the DOM for long runs.
element('#analysis-panel').hidden=false;element('#tab-iterations').hidden=false;
const tableRun={id:500,solver:{...M.solverDefaults,eta0:2},trace:Array.from({length:50001},(_,k)=>({k,x:[k,-k],F:10+k,g:[1e-9,-2],norm:2,gap:1e-8}))};
app.selectedRun=tableRun;
const drawTable=()=>vm.runInContext('renderIterationTable()',context);
const tableIterations=()=>[...element('#iteration-rows').innerHTML.matchAll(/<tr><td>(.*?)<\/td>/g)].map(m=>Number(m[1].replace(/\s/g,'')));
const sampleEvery=value=>{element('#iteration-every').value=value;element('#iteration-every').listeners.change({target:element('#iteration-every')});drawTable();};
drawTable();assert.deepEqual(tableIterations(),Array.from({length:100},(_,k)=>k));
assert.equal(element('#iteration-head').innerHTML.match(/<th /g).length,9);
assert.ok(element('#iteration-rows').innerHTML.includes('1,000e-9'),'Small nonzero values remain visible');
assert.ok(element('#iteration-rows').innerHTML.includes('<td>2,000000</td>'),'η₀ at k = 0');
element('#iteration-next').listeners.click();drawTable();assert.equal(tableIterations()[0],100);
element('#iteration-prev').listeners.click();drawTable();assert.equal(tableIterations()[0],0);
sampleEvery(10);assert.deepEqual(tableIterations().slice(0,4),[0,10,20,30]);
element('#iteration-every').value=5;element('#iteration-every').listeners.input({type:'input',target:element('#iteration-every')});drawTable();assert.deepEqual(tableIterations().slice(0,4),[0,5,10,15]);
element('#iteration-every').value='';element('#iteration-every').listeners.input({type:'input',target:element('#iteration-every')});drawTable();assert.equal(element('#iteration-every').value,'','Editing the interval allows a temporarily empty input');
sampleEvery(100);assert.deepEqual(tableIterations().slice(0,4),[0,100,200,300]);
for(let page=0;page<5;page++){element('#iteration-next').listeners.click();drawTable();}
assert.deepEqual(tableIterations(),[50000]);assert.equal(element('#iteration-next').disabled,true);
assert.equal(tableRun.trace.length,50001,'Sampling never removes calculated steps');
for(const value of ['',0,-1,1.5,'NaN',Infinity,200001]){sampleEvery(value);assert.equal(element('#iteration-every').value,100);assert.deepEqual(tableIterations(),[50000]);}
sampleEvery(200000);assert.deepEqual(tableIterations(),[0]);assert.equal(element('#iteration-pagination').hidden,true);
sampleEvery(100);element('#iteration-next').listeners.click();drawTable();
app.selectedRun={id:501,solver:{...M.solverDefaults},trace:[{...tableRun.trace[0],k:0}]};drawTable();
assert.deepEqual(tableIterations(),[0]);assert.equal(element('#iteration-prev').disabled,true,'Switching runs resets the page');
const cachedRows=element('#iteration-rows').innerHTML;drawTable();assert.equal(element('#iteration-rows').innerHTML,cachedRows);
app.selectedRun.trace.push({...tableRun.trace[1],k:100});drawTable();assert.deepEqual(tableIterations(),[0,100],'Worker updates reach the table');
// A different method can define its own columns without subgradient-specific fields.
vm.runInContext("iterationTables.example={columns:[['k','k',t=>t.k],['F','F',t=>t.F]],note:'Example'}",context);
app.selectedRun={id:502,solver:{algorithm:'example'},trace:[{k:0,F:3}]};drawTable();
assert.equal(element('#iteration-head').innerHTML.match(/<th /g).length,2);assert.deepEqual(tableIterations(),[0]);
app.selectedRun={id:503,solver:{algorithm:'unknown'},trace:[{k:0}]};drawTable();assert.match(element('#iteration-empty').textContent,/пока недоступна/);
app.selectedRun=null;drawTable();assert.equal(element('#iteration-rows').innerHTML,'');assert.equal(element('#iteration-table-wrap').hidden,true);assert.match(element('#iteration-empty').textContent,/Запустите расчёт/);
vm.runInContext("tab('iterations')",context);assert.equal(element('#tab-iterations').hidden,false);assert.equal(element('#tab-convergence').hidden,true);
vm.runInContext("tab('convergence')",context);assert.equal(element('#tab-iterations').hidden,true);
console.log('Iteration tables: method columns, 50,001 steps, sampling, pagination, invalid intervals, live history and run switching passed.');

// Independent exports keep raw precision, original inputs, all pages and explicit completion.
const computation=M.solve(M.createModel(M.initialObjects()),[8,7],{eta0:2,tolerance:1e-10,maxIterations:4});
const exportRun={id:900,objects:M.initialObjects(),p:2,quadratureOrder:64,solver:computation.settings,start:computation.start,trace:computation.trace,done:computation.done,reason:computation.reason,best:computation.best,tolerance:computation.settings.tolerance};
const exportCalculation=vm.runInContext('calculationExport',context),jsonOptions={format:'json',input:true,output:true,iterations:true};
const full=JSON.parse(exportCalculation(exportRun,jsonOptions).text);
assert.equal(full.format,'possibilistic-weber-calculation');assert.equal(full.version,1);assert.equal(full.algorithm,'subgradient');
assert.deepEqual(full.input.objects,exportRun.objects);assert.equal(full.input.quadratureOrder,64);assert.equal(full.input.solver.eta0,2);
assert.deepEqual(full.output.x,computation.x);assert.deepEqual(full.output.best,computation.best);assert.equal(full.output.done,true);assert.equal(full.output.accuracyReached,false);assert.match(full.output.reason,/точность не достигнута/);
assert.equal(full.iterations.rows.length,5);assert.equal(full.iterations.rows[1].x1,computation.trace[1].x[0]);assert.equal(full.iterations.rows[1].eta,1);assert.equal(full.iterations.rows[1].g1,computation.trace[1].g[0]);
assert.deepEqual(full.iterations.columns.map(c=>c.key),['k','x1','x2','F','g1','g2','norm','eta','gap']);
for(let mask=1;mask<8;mask++){
  const selected={format:'json',input:!!(mask&1),output:!!(mask&2),iterations:!!(mask&4)},data=JSON.parse(exportCalculation(exportRun,selected).text);
  for(const key of ['input','output','iterations'])assert.equal(Object.hasOwn(data,key),selected[key]);
}
assert.throws(()=>exportCalculation(exportRun,{format:'json'}),/хотя бы один/);
assert.throws(()=>exportCalculation(null,jsonOptions),/выполните расчёт/);
assert.throws(()=>exportCalculation(exportRun,{...jsonOptions,format:'xlsx'}),/JSON или CSV/);
for(const every of [0,-1,1.5,Infinity,200001])assert.throws(()=>exportCalculation(exportRun,{...jsonOptions,every}),/интервал/);
const infinity=JSON.parse(exportCalculation({...exportRun,p:Infinity},{format:'json',input:true}).text);assert.equal(infinity.input.p,'Infinity');
const large=JSON.parse(exportCalculation({...tableRun,...{objects:exportRun.objects,p:2,start:[0,0]}},{format:'json',iterations:true,every:100}).text);
assert.equal(large.iterations.interval,100);assert.equal(large.iterations.rows.length,501);assert.equal(large.iterations.rows.at(-1).k,50000);
const csvFile=exportCalculation(exportRun,{format:'csv',every:2}),csvLines=csvFile.text.slice(1).trimEnd().split('\r\n');
assert.equal(csvFile.name,'weber-run-900.csv');assert.equal(csvFile.type,'text/csv');assert.equal(csvFile.text[0],'\uFEFF');assert.equal(csvLines[0],'k,x1,x2,F,g1,g2,norm,eta,gap');
assert.deepEqual(csvLines.slice(1).map(line=>Number(line.split(',')[0])),[0,2,4]);assert.equal(Number(csvLines[2].split(',')[1]),computation.trace[2].x[0]);
const alternate=JSON.parse(exportCalculation({id:901,solver:{algorithm:'example'},trace:[{k:0,F:1.23456789012345}]},{format:'json',iterations:true}).text);
assert.deepEqual(alternate.iterations.rows,[{k:0,F:1.23456789012345}]);
assert.throws(()=>exportCalculation({solver:{algorithm:'unknown'},trace:[{k:0}]},{format:'csv'}),/не заданы столбцы/);
// The dialog enforces CSV-only tables and keeps JSON selections when switching back.
app.selectedRun=exportRun;for(const id of ['result-input','result-output','result-iterations'])element('#'+id).checked=true;
element('#result-format').value='json';element('#result-sampling').value='all';element('#export-results').listeners.click();assert.equal(element('#result-export-dialog').open,true);
assert.match(element('#result-run-note').textContent,/Запуск 900/);assert.equal(element('#result-sections').hidden,false);
element('#result-format').value='csv';element('#result-format').listeners.change();assert.equal(element('#result-sections').hidden,true);assert.equal(element('#result-iteration-options').hidden,false);assert.equal(element('#result-save').disabled,false);
element('#result-format').value='json';element('#result-format').listeners.change();assert.equal(element('#result-input').checked,true);
for(const id of ['result-input','result-output','result-iterations'])element('#'+id).checked=false;
element('#result-iterations').listeners.change();assert.equal(element('#result-save').disabled,true);assert.equal(element('#result-selection-error').hidden,false);assert.equal(element('#result-iteration-options').hidden,true);
element('#result-iterations').checked=true;element('#result-iterations').listeners.change();assert.equal(element('#result-save').disabled,false);
context.window.showSaveFilePicker=async options=>{pickerOptions=options;return {createWritable:async()=>({write:async blob=>{written=blob;},close:async()=>{closed=true;}})};};
await element('#result-export-form').listeners.submit({preventDefault(){}});assert.equal(pickerOptions.suggestedName,'weber-run-900.json');assert.equal(element('#result-export-dialog').open,false);
assert.equal(JSON.parse(blobs.at(-1)).iterations.rows.length,5);assert.equal(Object.hasOwn(JSON.parse(blobs.at(-1)),'input'),false);
element('#export-results').listeners.click();context.window.showSaveFilePicker=async()=>{throw Object.assign(new Error('cancelled'),{name:'AbortError'});};
await element('#result-export-form').listeners.submit({preventDefault(){}});assert.equal(element('#result-export-dialog').open,true,'Cancelling the file picker keeps export settings open');assert.equal(element('#result-save').disabled,false);
context.window.showSaveFilePicker=async()=>{throw new Error('disk full');};await element('#result-export-form').listeners.submit({preventDefault(){}});assert.match(element('#toast').textContent,/disk full/);assert.equal(element('#result-export-dialog').open,true);
delete context.window.showSaveFilePicker;element('#result-format').value='csv';element('#result-format').listeners.change();
await element('#result-export-form').listeners.submit({preventDefault(){}});assert.match(blobs.at(-1),/^\uFEFFk,x1,x2,F,/);assert.equal(element('#result-export-dialog').open,false);
console.log('Result JSON/CSV: exact values, original inputs, seven section combinations, method columns, Infinity, all 501 sampled rows, dialog, picker cancellation/failure and download fallback passed.');

// Scene export composes the existing camera's layers, embeds styles and preserves the PNG blob.
class ExportNode{
  constructor(tag){this.tag=tag;this.attrs={};this.children=[];this.style={setProperty(key,value){this[key]=value;}};}
  setAttribute(key,value){this.attrs[key]=value;}
  append(child){this.children.push(child);}
}
const exportScene=vm.runInContext('scene',context),cameraBefore=JSON.stringify(exportScene.P),pngBlob={type:'image/png'};
exportScene.back={innerHTML:'back layer'};exportScene.front={innerHTML:'front layer'};exportScene.gl={};exportScene.canvas={hidden:false,toDataURL:()=> 'data:image/png;base64,surface'};
document.fonts={ready:Promise.resolve()};document.styleSheets=[{cssRules:[{cssText:'embedded fonts and scene styles'}]}];
document.createElementNS=(_,tag)=>new ExportNode(tag);element('.stage-topline').cloneNode=()=>{throw Error('Scene headings must not be exported');};
const exportTheme=Object.assign(['--ink','--stage'],{color:'#eee',font:'13px sans-serif',backgroundColor:'#123',getPropertyValue:key=>key==='--ink'?'#eee':'#123'});
context.getComputedStyle=()=>exportTheme;context.render=()=>{};
let composed,drawSize,encodingFailure=false;
context.XMLSerializer=class{serializeToString(node){composed=node;return '<svg>α</svg>';}};
context.Image=class{async decode(){assert.match(this.src,/^data:image\/svg\+xml;charset=utf-8,/);}};
const originalCreateElement=document.createElement;
document.createElement=tag=>tag==='canvas'?{getContext:()=>({drawImage:(image,x,y,width,height)=>{drawSize=[width,height];}}),toBlob:resolve=>resolve(encodingFailure?null:pngBlob)}:originalCreateElement(tag);
assert.equal(await vm.runInContext('sceneImage()',context),pngBlob);
assert.deepEqual(drawSize,[1600,1200]);assert.equal(composed.attrs.viewBox,'0 0 800 600');
assert.deepEqual(composed.children.map(n=>n.tag),['style','rect','g','image','g']);
assert.equal(composed.children[0].textContent,'embedded fonts and scene styles');assert.equal(composed.children[1].attrs.fill,'#123');
assert.equal(composed.children[2].innerHTML,'back layer');assert.equal(composed.children[4].innerHTML,'front layer');assert.equal(composed.style['--ink'],'#eee');assert.equal(JSON.stringify(exportScene.P),cameraBefore);
exportScene.gl=null;await vm.runInContext('sceneImage()',context);assert.ok(!composed.children.some(n=>n.tag==='image'),'SVG-only fallback has no stale WebGL layer');
context.window.showSaveFilePicker=async options=>{pickerOptions=options;return {createWritable:async()=>({write:async blob=>{written=blob;},close:async()=>{}})};};
await element('#export-scene-image').listeners.click();assert.equal(written,pngBlob);assert.equal(pickerOptions.suggestedName,'weber-scene.png');assert.deepEqual(Array.from(pickerOptions.types[0].accept['image/png']),['.png']);assert.equal(element('#export-scene-image').disabled,false);
encodingFailure=true;await element('#export-scene-image').listeners.click();assert.match(element('#toast').textContent,/Не удалось сформировать PNG/);assert.equal(element('#export-scene-image').disabled,false);
context.Image=class{async decode(){throw Error('Image decoding failed');}};await element('#export-scene-image').listeners.click();assert.match(element('#toast').textContent,/Image decoding failed/);assert.equal(element('#export-scene-image').disabled,false);
console.log('Scene PNG: layer order, theme/styles, 2x resolution, unchanged camera, SVG fallback, binary saving and encoding failures passed.');
