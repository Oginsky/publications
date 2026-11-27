export const profiles={triangle:'Треугольная',trapezoid:'Трапециевидная',gaussian:'Гауссова',exponential:'Экспоненциальная',parabola:'Параболическая',cosine:'Косинусная',bell:'Колоколообразная',ball:'Чёткий шар',beta:'Beta',asymmetricLaplace:'Асимметричный Лаплас',skewStudent:'Skew-Student-t',logNormal:'Log-normal',skewNormal:'Skew-Normal',gumbel:'Gumbel',weibull:'Weibull'};
export const shapes={circle:'Круговые',ellipse:'Эллиптические',rectangle:'Прямоугольные'};
export const isSpherical=o=>!o.shape||o.shape==='circle';
export const shapeOf=o=>({shape:o.shape??'circle',aspect:o.aspect??1,angle:o.angle??0});
export const profileParameters={
  beta:{betaA:[2,1.1,16],betaB:[5,1.1,16]},
  asymmetricLaplace:{skew:[2,.1,10]},
  skewStudent:{skew:[2,.1,10],nu:[5,.5,64]},
  logNormal:{sigma:[.7,.1,2.5]},
  skewNormal:{skewNormalShape:[4,-10,10]},
  gumbel:{},
  weibull:{weibullShape:[2,1,8]}
};
export const isAsymmetric=o=>Object.hasOwn(profileParameters,o.type);
export const isRadial=o=>isSpherical(o)&&!isAsymmetric(o);
export function parametersOf(o){
  return Object.fromEntries(Object.entries(isAsymmetric(o)?profileParameters[o.type]:{}).map(([key,[value]])=>[key,Object.hasOwn(o,key)?o[key]:value]));
}
export const palette=['#277e8b','#c36c52','#7168b2','#9a812f','#b25f85','#497fae','#5e8844','#8b6c94'];
export const initialObjects=()=>[[0,0,1,1],[10,0,2,1.1],[3,8,3,.9]].map(([x,y,a,b],i)=>({id:i+1,x,y,a,b,type:'triangle',core:.35,q:4}));
export const mixedObjects=()=>[{id:1,x:0,y:0,a:2,b:1,type:'gaussian',core:.35,q:4},{id:2,x:8,y:1,a:2.4,b:1.2,type:'trapezoid',core:.4,q:4},{id:3,x:3,y:7,a:2.7,b:.9,type:'cosine',core:.35,q:4},{id:4,x:-3,y:6,a:1.4,b:.8,type:'exponential',core:.35,q:4},{id:5,x:10,y:7,a:1.8,b:1,type:'bell',core:.35,q:5}];
export const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
export function validate(objects,p){
  if(!Array.isArray(objects)||!objects.length)throw Error('Добавьте хотя бы один объект.');
  if(!(p===Infinity||Number.isFinite(p)&&p>=1&&p<=64))throw Error('p должен быть от 1 до 64 или ∞.');
  const ids=new Set();
  for(const o of objects){
    if(!Number.isInteger(o.id)||ids.has(o.id)||o.id<1)throw Error('Идентификаторы объектов должны быть уникальными положительными целыми.');ids.add(o.id);
    const geom=shapeOf(o);if(!Object.hasOwn(shapes,geom.shape)||!Number.isFinite(geom.aspect)||geom.aspect<.1||geom.aspect>10||!Number.isFinite(geom.angle)||Math.abs(geom.angle)>360)throw Error('Форма α-уровневого множества: круг, эллипс или прямоугольник; пропорция 0,1…10; поворот −360…360°.');
    if(!Object.hasOwn(profiles,o.type))throw Error('Неизвестный профиль.');
    for(const [key,value] of Object.entries(parametersOf(o))){
      const [,min,max]=profileParameters[o.type][key];
      if(!Number.isFinite(value)||value<min||value>max)throw Error(`${{betaA:'A',betaB:'B',skew:'λ',nu:'ν',sigma:'σ',skewNormalShape:'λ',weibullShape:'γ'}[key]}: допустимый диапазон ${min}…${max}.`);
    }
    if(![o.x,o.y,o.a,o.b,o.core,o.q].every(Number.isFinite))throw Error('Параметры должны быть конечными числами.');
    if(Math.abs(o.x)>1e6||Math.abs(o.y)>1e6||o.a<0||o.a>1e6||o.a>0&&o.a<1e-6||o.b<=0||o.b>1e6)throw Error('Координаты и веса: до 10⁶; масштаб: 0 или 10⁻⁶…10⁶; β > 0.');
    if(o.core<0||o.core>1||o.q<.5||o.q>64)throw Error('Доля ядра: 0…1; показатель q: 0,5…64.');
  }
}
export function radius(alpha,o){
  if(!(alpha>0&&alpha<=1))throw Error('α должно быть в (0,1].');
  if(!o.a)return 0;
  switch(o.type){
    case 'triangle':return o.a*(1-alpha);
    case 'trapezoid':return o.a*(o.core+(1-o.core)*(1-alpha));
    case 'gaussian':return o.a*Math.sqrt(-2*Math.log(alpha));
    case 'exponential':return -o.a*Math.log(alpha);
    case 'parabola':return o.a*Math.sqrt(1-alpha);
    case 'cosine':return o.a*Math.acos(2*alpha-1)/Math.PI;
    case 'bell':return o.a*Math.expm1(-Math.log(alpha))**(1/o.q);
    case 'ball':return o.a;
  }
}
export function membership(r,o){
  if(!o.a)return r===0?1:0;const t=Math.max(0,r/o.a);
  switch(o.type){
    case 'triangle':return Math.max(0,1-t);
    case 'trapezoid':return t<=o.core?1:t>=1?0:(1-t)/(1-o.core);
    case 'gaussian':return Math.exp(-t*t/2);
    case 'exponential':return Math.exp(-t);
    case 'parabola':return Math.max(0,1-t*t);
    case 'cosine':return t>=1?0:(1+Math.cos(Math.PI*t))/2;
    case 'bell':return 1/(1+t**o.q);
    case 'ball':return t<=1?1:0;
  }
}
export const bounded=o=>!o.a||(isAsymmetric(o)?o.type==='beta':!['gaussian','exponential','bell'].includes(o.type));
export function issue(objects,p){
  const group=(matches,reason)=>{
    const ids=objects.filter(o=>o.a>0&&matches(o)).map(o=>'A'+o.id);
    return ids.length?`Dₚ = ∞ для ${ids.join(', ')}: ${reason}.`:'';
  };
  if(p===Infinity)return group(o=>!bounded(o),'профиль имеет неограниченный носитель');
  return [
    group(o=>o.type==='bell'&&p>=o.q,'колоколообразный хвост требует p < q'),
    group(o=>o.type==='skewStudent'&&p>=(o.nu??profileParameters.skewStudent.nu[0])+1,'Skew-Student-t требует p < ν + 1')
  ].filter(Boolean).join(' ');
}
const ruleCache=new Map();
export function gauss(n=48){
  if(ruleCache.has(n))return ruleCache.get(n);
  const out=[];
  for(let i=0;i<Math.ceil(n/2);i++){
    let z=Math.cos(Math.PI*(i+.75)/(n+.5)),der=0;
    for(let k=0;k<30;k++){
      let a=1,b=0;for(let j=1;j<=n;j++){const c=b;b=a;a=((2*j-1)*z*b-(j-1)*c)/j;}
      der=n*(z*a-b)/(z*z-1);const next=z-a/der;if(Math.abs(next-z)<1e-15){z=next;break;}z=next;
    }
    const w=2/((1-z*z)*der*der);out.push({x:-z,w});if(n-1-i!==i)out.push({x:z,w});
  }
  out.sort((a,b)=>a.x-b.x);ruleCache.set(n,out);return out;
}
function logGamma(z){
  const c=[676.5203681218851,-1259.1392167224028,771.3234287776531,-176.6150291621406,12.507343278686905,-.13857109526572012,9.984369578019572e-6,1.5056327351493116e-7];
  if(z<.5)return Math.log(Math.PI)-Math.log(Math.sin(Math.PI*z))-logGamma(1-z);
  z-=1;let x=.9999999999998099;for(let i=0;i<c.length;i++)x+=c[i]/(z+i+1);const t=z+7.5;return .5*Math.log(2*Math.PI)+(z+.5)*Math.log(t)-t+Math.log(x);
}
const logadd=(a,b)=>a===-Infinity?b:b===-Infinity?a:Math.max(a,b)+Math.log1p(Math.exp(-Math.abs(a-b)));
function nodesBetween(lo,hi,n,fn){return gauss(n).map(({x,w})=>{const t=lo+(x+1)*(hi-lo)/2;return fn(t,w*(hi-lo)/2);});}
export function moment(o,k){
  if(k===0)return 1;if(!o.a)return 0;const a=o.a;
  switch(o.type){
    case 'triangle':return a**k/(k+1);
    case 'trapezoid':{const b=a*o.core;return o.core===1?a**k:(a**(k+1)-b**(k+1))/((k+1)*(a-b));}
    case 'gaussian':return Math.exp(k*Math.log(a)+k/2*Math.log(2)+logGamma(1+k/2));
    case 'exponential':return Math.exp(k*Math.log(a)+logGamma(1+k));
    case 'parabola':return 2*a**k/(k+2);
    case 'cosine':return nodesBetween(0,1,64,(t,w)=>w*a**k*t**k*Math.PI/2*Math.sin(Math.PI*t)).reduce((a,b)=>a+b,0);
    case 'bell':return k>=o.q?Infinity:Math.exp(k*Math.log(a)+logGamma(1+k/o.q)+logGamma(1-k/o.q));
    case 'ball':return a**k;
  }
}
function logMoment(o,k){
  if(k===0)return 0;if(!o.a)return -Infinity;
  if(o.type==='bell')return k>=o.q?Infinity:k*Math.log(o.a)+logGamma(1+k/o.q)+logGamma(1-k/o.q);
  if(o.type==='gaussian')return k*Math.log(o.a)+k/2*Math.log(2)+logGamma(1+k/2);
  if(o.type==='exponential')return k*Math.log(o.a)+logGamma(1+k);
  if(o.type==='triangle')return k*Math.log(o.a)-Math.log(k+1);
  if(o.type==='parabola')return k*Math.log(o.a)+Math.log(2/(k+2));
  if(o.type==='ball')return k*Math.log(o.a);
  return Math.log(moment({...o,a:1},k))+k*Math.log(o.a);
}
function quadrature(o,p,n){
  if(['triangle','trapezoid','parabola','cosine','ball'].includes(o.type))return nodesBetween(0,1,n,(v,w)=>{
    const t=v**4;w*=4*v**3;
    const r=o.type==='trapezoid'?o.a*(o.core+(1-o.core)*t):o.a*t;
    const density=o.type==='parabola'?2*t:o.type==='cosine'?Math.PI/2*Math.sin(Math.PI*t):1;
    return {r,lw:Math.log(w*density)};
  });
  if(o.type==='bell'){
    const T=Math.max(40,48/o.q),out=[];
    const pieces=Math.ceil(2*T/Math.min(4,4/o.q));
    for(let i=0;i<pieces;i++)out.push(...nodesBetween(-T+2*T*i/pieces,-T+2*T*(i+1)/pieces,12,(t,w)=>({r:o.a*Math.exp(t),lw:Math.log(w*o.q)-Math.abs(o.q*t)-2*Math.log1p(Math.exp(-Math.abs(o.q*t)))})));
    const kept=out.filter(node=>node.lw+p*Math.max(0,Math.log(node.r/o.a))> -100-p*Math.LN2);kept.tail=T;return kept;
  }
  const max=o.type==='gaussian'?Math.sqrt(2*(p+12*Math.sqrt(p+1)+50)):p+14*Math.sqrt(p+1)+60;
  const pieces=Math.ceil(max/4),out=[];
  for(let i=0;i<pieces;i++){
    const from=max*i/pieces,to=max*(i+1)/pieces;
    out.push(...nodesBetween(i?from:0,i?to:1,i?12:32,(v,w)=>{const u=i?v:to*v**4;if(!i)w*=4*to*v**3;return {r:o.a*u,lw:Math.log(w)+(o.type==='gaussian'?Math.log(u)-u*u/2:-u)};}));
  }
  return out;
}
function logIntegral(d,s,o){
  if(s===0)return 0;
  if(d===0)return logMoment(o,s);
  if(Number.isInteger(s)){
    let sum=-Infinity;
    for(let k=0;k<=s;k++){
      if(d===0&&k<s)continue;
      const term=logGamma(s+1)-logGamma(k+1)-logGamma(s-k+1)+(k<s?(s-k)*Math.log(d):0)+o.logs[k];
      sum=logadd(sum,term);
    }return sum;
  }
  let sum=-Infinity;for(const node of o.nodes)sum=logadd(sum,s*Math.log(d+node.r)+node.lw);
  if(o.type==='bell'){
    const T=o.nodes.tail,delta=o.q-s,v=d/o.a*Math.exp(-T);let series=1/delta,coef=1,term=1;
    for(let k=1;k<=10;k++){coef*=((s-k+1)/k);term*=v;series+=coef*term/(delta+k);}
    if(series>0)sum=logadd(sum,Math.log(o.q)+s*Math.log(o.a)-delta*T+Math.log(series));
    if(d>0)sum=logadd(sum,s*Math.log(d)-o.q*T);
  }
  return sum;
}
export function createModel(objects,p=2,order=64,reduction=true){
  validate(objects,p);if(typeof reduction!=='boolean')throw Error('Редукция должна быть включена или выключена.');const problem=issue(objects,p);
  const prepared=objects.map(o=>({...o,...shapeOf(o),...parametersOf(o),reduced:isRadial(o)&&reduction,c:[o.x,o.y],m:isRadial(o)?moment(o,1):NaN,s2:isRadial(o)?moment(o,2):NaN,quadOrder:order,nodes:[],logs:[]}));
  if(!problem)for(const o of prepared){
    if(isAsymmetric(o)){
      if(p!==Infinity&&o.a){
        if(o.type==='skewNormal')o.skewNormalMode=skewNormalMode(o.skewNormalShape);
        o.cutRule=asymmetricRule(o,p,order);
        o.gradientRule=o.type==='skewStudent'?asymmetricRule(o,p-1,order):o.cutRule;
      }
      continue;
    }
    if(!o.reduced){if(p!==Infinity&&o.a)o.nodes=generalNodes(o,p,order);continue;}
    if(Number.isFinite(p))for(let k=0;k<=Math.ceil(p);k++)o.logs.push(logMoment(o,k));
    if(p!==Infinity&&!Number.isInteger(p)&&o.a)o.nodes=quadrature(o,p,order);
  }
  return {objects:prepared,p,problem,order,reduction,general:objects.some(o=>!isRadial(o))};
}
export function radial(d,o,p){
  if(!isRadial(o))throw Error('Радиальная редукция требует круговых α-уровневых множеств с общим центром.');
  if(!o.a)return {D:d,derivative:1};
  if(p===Infinity||o.type==='ball'||o.type==='trapezoid'&&o.core===1)return {D:d+o.a,derivative:1};
  if(p===1)return {D:d+o.m,derivative:1};
  if(p===2){const D=Math.sqrt(d*d+2*o.m*d+o.s2);return {D,derivative:(d+o.m)/D};}
  const I=logIntegral(d,p,o),J=logIntegral(d,p-1,o);
  return {D:Math.exp(I/p),derivative:Math.exp(J-(p-1)*I/p)};
}
export function evaluate(x,model,details=false){
  if(model.problem){
    const terms=details?model.objects.map(o=>{const single=createModel([o],model.p,model.order,model.reduction),D=single.problem?Infinity:metric(x,single.objects[0],model.p).D;return {id:o.id,d:isRadial(o)?distance(x,o.c):NaN,D,contribution:o.b*D};}):[];
    return {F:Infinity,g:[NaN,NaN],norm:Infinity,gap:Infinity,terms};
  }
  let F=0,g=[0,0],reach=0;const terms=[];
  for(const o of model.objects){
    const d=distance(x,o.c),v=metric(x,o,model.p);F+=o.b*v.D;reach=Math.max(reach,d);
    for(let i=0;i<2;i++)g[i]+=o.b*v.g[i];
    if(details)terms.push({id:o.id,d:isRadial(o)?d:NaN,D:v.D,contribution:o.b*v.D,derivative:v.derivative});
  }
  const norm=Math.hypot(...g);
  return {F,g,norm,gap:norm*(model.general?2*F/model.objects.reduce((s,o)=>s+o.b,0):reach),reach,terms};
}
export const algorithms={subgradient:'Субградиентный метод'};
export const solverDefaults={algorithm:'subgradient',reduction:true,eta0:10,tolerance:1e-4,maxIterations:20000};
export function solverOptions(options={}){
  if(!options||typeof options!=='object'||Array.isArray(options))throw Error('Некорректные настройки алгоритма.');
  const s={...solverDefaults,...options};
  if(!Object.hasOwn(algorithms,s.algorithm))throw Error('Неизвестный алгоритм расчёта.');
  if(typeof s.reduction!=='boolean'||!Number.isFinite(s.eta0)||s.eta0<=0||s.eta0>1e6||!Number.isFinite(s.tolerance)||s.tolerance<1e-10||s.tolerance>1||!Number.isInteger(s.maxIterations)||s.maxIterations<1||s.maxIterations>200000)throw Error('η₀: 0…10⁶, ε: 10⁻¹⁰…1, лимит: 1…200 000 целых шагов; редукция - флажок.');
  return s;
}
export const subgradientPoint=(x,g,eta0,k=0)=>x.map((v,i)=>v-eta0*g[i]/(k+1));
export function startSolver(model,start,options={}){
  const settings=solverOptions(options);if(!Object.hasOwn(options,'reduction'))settings.reduction=model.reduction;
  if(settings.reduction!==model.reduction)model=createModel(model.objects,model.p,model.order,settings.reduction);
  if(model.problem)throw Error(model.problem);
  if(!Array.isArray(start)||start.length!==2||!start.every(Number.isFinite)||start.some(v=>Math.abs(v)>1e6))throw Error('Начальная точка должна быть в диапазоне ±10⁶.');
  const value=evaluate(start,model),done=value.gap<=settings.tolerance;
  return {model,settings,start:[...start],x:[...start],k:0,value,done,reason:done?'Достигнута точность':'',best:{x:[...start],F:value.F,k:0},trace:[{k:0,x:[...start],...value}]};
}
export function iterate(s){
  if(s.done)return s;
  const next=subgradientPoint(s.x,s.value.g,s.settings.eta0,s.k),v=evaluate(next,s.model);
  if(!next.every(Number.isFinite)||![v.F,v.norm,v.gap].every(Number.isFinite)){s.done=true;s.reason='Переполнение: уменьшите η₀';return s;}
  const stalled=distance(next,s.x)===0;s.x=next;s.k++;s.value=v;s.trace.push({k:s.k,x:[...s.x],...v});
  if(v.F<s.best.F)s.best={x:[...s.x],F:v.F,k:s.k};
  if(v.gap<=s.settings.tolerance){s.done=true;s.reason='Достигнута точность';}
  else if(s.k>=s.settings.maxIterations){s.done=true;s.reason='Лимит '+s.settings.maxIterations.toLocaleString('ru-RU')+' шагов; точность не достигнута';}
  else if(stalled){s.done=true;s.reason='Предел машинной точности; ε не достигнута';}
  return s;
}
export function solve(model,start=[8,7],options={}){const s=startSolver(model,start,options);while(!s.done)iterate(s);return s;}
export function formula(o){
  if(o.type==='beta')return String.raw`\frac{f_{A,B}(m+u/a)}{f_{A,B}(m)},\quad m=\frac{A-1}{A+B-2}`;
  if(o.type==='asymmetricLaplace')return String.raw`\exp(-|u|/\sigma(u))`;
  if(o.type==='skewStudent')return String.raw`\left(1+\frac{u^2}{\nu\sigma(u)^2}\right)^{-(\nu+1)/2}`;
  if(o.type==='logNormal')return String.raw`\exp\left(-\frac{\log^2(1+u/a)}{2\sigma^2}\right),\quad u>-a`;
  if(o.type==='skewNormal')return String.raw`\frac{\phi(z)\Phi(\lambda z)}{\phi(m)\Phi(\lambda m)},\quad z=m+u/a`;
  if(o.type==='gumbel')return String.raw`\exp(1-z-e^{-z}),\quad z=u/a`;
  if(o.type==='weibull')return String.raw`\frac{f_\gamma(z)}{f_\gamma(m)},\quad z=m+u/a,\quad m=(1-1/\gamma)^{1/\gamma}`;
  return {
    triangle:String.raw`\max\left(1-\frac{r}{a},0\right)`,
    trapezoid:String.raw`\begin{cases}1&r\le ba\\\frac{1-r/a}{1-b}&ba<r<a\\0&r\ge a\end{cases}`,
    gaussian:String.raw`\exp\left(-\frac{r^2}{2a^2}\right)`,
    exponential:String.raw`\exp\left(-\frac{r}{a}\right)`,
    parabola:String.raw`\max\left(1-\frac{r^2}{a^2},0\right)`,
    cosine:String.raw`\begin{cases}\frac{1+\cos(\pi r/a)}{2}&r\le a\\0&r>a\end{cases}`,
    bell:String.raw`\frac{1}{1+(r/a)^q}`,
    ball:String.raw`\begin{cases}1&r\le a\\0&r>a\end{cases}`
  }[o.type];
}

export function localPoint(point,o){const a=(o.angle??0)*Math.PI/180,c=Math.cos(a),s=Math.sin(a),x=point[0]-o.x,y=point[1]-o.y;return [c*x+s*y,-s*x+c*y];}
export function worldVector(v,o){const a=(o.angle??0)*Math.PI/180,c=Math.cos(a),s=Math.sin(a);return [c*v[0]-s*v[1],s*v[0]+c*v[1]];}
const profileValue=(o,key)=>o[key]??profileParameters[o.type][key][0];
const cutAspect=o=>isSpherical(o)?1:o.aspect??1;
const betaMode=(a,b)=>(a-1)/(a+b-2);
function bisect(lo,hi,isBelow){
  for(let i=0;i<53;i++){
    const mid=(lo+hi)/2;
    if(mid===lo||mid===hi)return mid;
    if(isBelow(mid))lo=mid;else hi=mid;
  }
  return (lo+hi)/2;
}
function expRemainder(x){
  if(Math.abs(x)>=.01)return Math.expm1(x)-x;
  return x*x*(.5+x*(1/6+x*(1/24+x*(1/120+x*(1/720+x/5040)))));
}
function exponentialRoots(t){
  return [
    bisect(-t-1,0,x=>expRemainder(x)>t),
    bisect(0,Math.min(Math.sqrt(2*t),Math.log1p(t)+2),x=>expRemainder(x)<t)
  ];
}
function logStandardNormalCdf(x){
  const t=x*x/2;
  let logTail;
  if(t<1.5){
    let term=1,sum=term;
    for(let i=1;term>Number.EPSILON*sum;i++){
      term*=t/(i+.5);sum+=term;
    }
    logTail=Math.log1p(-2/Math.sqrt(Math.PI)*Math.sqrt(t)*Math.exp(-t)*sum)-Math.LN2;
  }else{
    // Continued fraction for the upper incomplete gamma ratio at shape 1/2.
    let b=t+.5,c=1e300,d=1/b,h=d;
    for(let i=1;i<=128;i++){
      const a=-i*(i-.5);b+=2;d=1/(b+a*d);c=b+a/c;
      const change=c*d;h*=change;
      if(Math.abs(change-1)<=4*Number.EPSILON)break;
    }
    logTail=-t+Math.log(t)/2+Math.log(h)-Math.log(Math.PI)/2-Math.LN2;
  }
  return x<0?logTail:Math.log1p(-Math.exp(logTail));
}
const logSkewNormal=(z,lambda)=>-z*z/2+logStandardNormalCdf(lambda*z);
function skewNormalMode(lambda){
  const k=Math.abs(lambda),logNorm=-Math.log(2*Math.PI)/2;
  const m=bisect(0,k*Math.sqrt(2/Math.PI),z=>{
    const y=k*z;
    return z<k*Math.exp(logNorm-y*y/2-logStandardNormalCdf(y));
  });
  return lambda<0?-m:m;
}
const weibullMode=k=>((k-1)/k)**(1/k);
function betaLogMembership(z,m,a,b){
  if(z<=0||z>=1)return -Infinity;
  const s=z-m;
  if(Math.abs(s)<.01*Math.min(m,1-m)){
    // Cancel the linear terms analytically near the mode.
    const logRemainder=t=>t*t*(-.5+t*(1/3+t*(-.25+t*(.2-t/6))));
    return (a-1)*logRemainder(s/m)+(b-1)*logRemainder(-s/(1-m));
  }
  return (a-1)*(Math.log(z)-Math.log(m))+(b-1)*(Math.log1p(-z)-Math.log1p(-m));
}
export function axialMembership(u,o){
  if(!o.a)return u===0?1:0;
  if(o.type==='beta'){
    const a=profileValue(o,'betaA'),b=profileValue(o,'betaB'),m=betaMode(a,b);
    return Math.exp(betaLogMembership(m+u/o.a,m,a,b));
  }
  const z=u/o.a;
  if(o.type==='logNormal')return z<=-1?0:Math.exp(-.5*(Math.log1p(z)/profileValue(o,'sigma'))**2);
  if(o.type==='gumbel')return Math.exp(-expRemainder(-z));
  if(o.type==='skewNormal'){
    const lambda=profileValue(o,'skewNormalShape'),m=o.skewNormalMode??skewNormalMode(lambda);
    return Math.exp(Math.min(0,logSkewNormal(m+z,lambda)-logSkewNormal(m,lambda)));
  }
  if(o.type==='weibull'){
    const k=profileValue(o,'weibullShape'),m=weibullMode(k);
    if(k===1)return z<0?0:Math.exp(-z);
    return z<=-m?0:Math.exp(-((k-1)/k)*expRemainder(k*Math.log1p(z/m)));
  }
  const skew=Math.sqrt(profileValue(o,'skew')),scaled=Math.abs(u)/(o.a*(u<0?1/skew:skew));
  if(o.type==='asymmetricLaplace')return Math.exp(-scaled);
  const nu=profileValue(o,'nu');
  return Math.exp(-(nu+1)/2*Math.log1p(scaled**2/nu));
}
function betaInterval(logAlpha,o){
  const a=profileValue(o,'betaA'),b=profileValue(o,'betaB'),m=betaMode(a,b);
  if(logAlpha===-Infinity)return [-m*o.a,(1-m)*o.a];
  const root=(lo,hi,rising)=>(bisect(lo,hi,z=>(betaLogMembership(z,m,a,b)<logAlpha)===rising)-m)*o.a;
  const left=root(0,m,true);
  return [left,a===b?-left:root(m,1,false)];
}
function intervalAtLogLevel(logAlpha,o){
  if(!o.a||logAlpha===0)return [0,0];
  if(o.type==='beta')return betaInterval(logAlpha,o);
  const t=-logAlpha;
  if(o.type==='logNormal'){
    const z=profileValue(o,'sigma')*Math.sqrt(2*t);
    return [o.a*Math.expm1(-z),o.a*Math.expm1(z)];
  }
  if(o.type==='gumbel'){
    const [left,right]=exponentialRoots(t);
    return [-o.a*right,-o.a*left];
  }
  if(o.type==='weibull'){
    const k=profileValue(o,'weibullShape');
    if(k===1)return [0,o.a*t];
    const m=weibullMode(k),roots=exponentialRoots(t/((k-1)/k));
    return roots.map(z=>o.a*m*Math.expm1(z/k));
  }
  if(o.type==='skewNormal'){
    const lambda=profileValue(o,'skewNormalShape'),width=Math.sqrt(2*t);
    if(lambda===0)return [-o.a*width,o.a*width];
    const m=o.skewNormalMode??skewNormalMode(lambda),level=logSkewNormal(m,lambda)-t;
    const above=z=>logSkewNormal(m+z,lambda)>level;
    return [o.a*bisect(-width,0,z=>!above(z)),o.a*bisect(0,width,above)];
  }
  const nu=o.type==='skewStudent'?profileValue(o,'nu'):0;
  const r=o.a*(nu?Math.sqrt(nu*Math.expm1(-2*logAlpha/(nu+1))):-logAlpha),skew=Math.sqrt(profileValue(o,'skew'));
  return [-r/skew,r*skew];
}
export function cutFrame(alpha,o){
  if(!(alpha>0&&alpha<=1||alpha===0&&o.type==='beta'))throw Error('α должно быть в (0,1]. Для носителя Beta допустимо 0.');
  const asymmetric=isAsymmetric(o),radialRadius=asymmetric?0:radius(alpha,o);
  const [left,right]=asymmetric?intervalAtLogLevel(Math.log(alpha),o):[-radialRadius,radialRadius];
  const angle=(o.angle??0)*Math.PI/180,cos=Math.cos(angle),sin=Math.sin(angle),shift=(left+right)/2;
  return {left,right,radius:(right-left)/2,aspect:cutAspect(o),shape:o.shape,cos,sin,shift,center:[o.x+cos*shift,o.y+sin*shift]};
}
export function cutPoint(alpha,o,theta,frame=cutFrame(alpha,o)){
  const u=Math.cos(theta),v=Math.sin(theta),den=frame.shape==='rectangle'?Math.max(Math.abs(u),Math.abs(v)):1;
  const x=frame.radius*u/den,y=frame.radius*frame.aspect*v/den;
  return [frame.center[0]+frame.cos*x-frame.sin*y,frame.center[1]+frame.sin*x+frame.cos*y];
}
export function cutExtent(alpha,o){
  const frame=cutFrame(alpha,o),k=frame.aspect;
  return Math.abs(frame.shift)+frame.radius*(frame.shape==='rectangle'?Math.hypot(1,k):Math.max(1,k));
}
export function gauge(point,o){const [u,v]=localPoint(point,o),k=isSpherical(o)?1:o.aspect??1;return o.shape==='rectangle'?Math.max(Math.abs(u),Math.abs(v/k)):Math.hypot(u,v/k);}
export function spatialFormula(o){
  if(isAsymmetric(o)){
    const side=['asymmetricLaplace','skewStudent'].includes(o.type)?String.raw`,\quad\sigma(u)=\begin{cases}a/\sqrt\lambda&u<0\\a\sqrt\lambda&u\ge0\end{cases}`:'';
    return String.raw`\pi(u,0)=${formula(o)}${side}`;
  }
  if(isSpherical(o))return String.raw`\pi(r)=${formula(o)}`;
  const rho=o.shape==='rectangle'?String.raw`\max\left(|u|,\frac{|v|}{k}\right)`:String.raw`\sqrt{u^2+\left(\frac{v}{k}\right)^2}`;
  return String.raw`\begin{gathered}\pi(z)=f(\rho(z)),\quad\rho=${rho}\\(u,v)=\operatorname{Rot}(-\theta)(z-c)\\f(r)=${formula(o)}\end{gathered}`;
}

function ellipseFar(x,a,b){
  const swap=b>a;if(swap){[a,b]=[b,a];x=[x[1],x[0]];}
  const [u,v]=x,aa=a*a,bb=b*b,delta=aa-bb;
  let point,average=null,nonunique=false;
  if(delta===0){const d=Math.hypot(u,v);point=d?[-a*u/d,-a*v/d]:[a,0];if(!d){average=[0,0];nonunique=true;}}
  else if(u===0&&Math.abs(bb*v/delta)<=b){
    const y=-bb*v/delta,z=a*Math.sqrt(Math.max(0,1-(y/b)**2));point=[z,y];const R=Math.hypot(z,v-y);average=[0,R?(v-y)/R:0];nonunique=z>0;
  }else{
    let lo=a*Math.abs(u),hi=a*Math.hypot(u,v);const minorTerm=(b*v/(delta+lo))**2;
    if(minorTerm<1&&lo>0)hi=Math.min(hi,lo/Math.sqrt(1-minorTerm));
    for(let i=0;i<96;i++){const t=(lo+hi)/2,f=(a*u/t)**2+(b*v/(delta+t))**2;if(f>1)lo=t;else hi=t;if(hi-lo<=4*Number.EPSILON*t)break;}
    const t=(lo+hi)/2;point=[-aa*u/t,-bb*v/(delta+t)];
  }
  const R=distance(x,point),g=average??x.map((v,i)=>R?(v-point[i])/R:0);
  if(swap){point.reverse();g.reverse();}return {point,R,g,nonunique};
}
function farLocal(x,rx,ry,shape){
  if(!rx&&!ry){const R=Math.hypot(...x);return {point:[0,0],R,g:x.map(v=>R?v/R:0),nonunique:false};}
  if(shape==='rectangle'){
    const point=[x[0]>0?-rx:rx,x[1]>0?-ry:ry],R=distance(x,point);
    return {point,R,g:x.map((v,i)=>v?(v-point[i])/R:0),nonunique:x[0]===0||x[1]===0};
  }
  return ellipseFar(x,rx,ry);
}
function nearLocal(x,a,b,shape){
  if(!a&&!b)return [0,0];
  if(shape==='rectangle')return x.map((v,i)=>Math.max(-[a,b][i],Math.min([a,b][i],v)));
  if((x[0]/a)**2+(x[1]/b)**2<=1)return [...x];
  let lo=0,hi=Math.max(a,b)*Math.hypot(...x);
  for(let i=0;i<60;i++){const t=(lo+hi)/2,f=(a*x[0]/(a*a+t))**2+(b*x[1]/(b*b+t))**2;if(f>1)lo=t;else hi=t;}
  const t=(lo+hi)/2;return [a*a*x[0]/(a*a+t),b*b*x[1]/(b*b+t)];
}
export function cutGeometry(o,x,alpha){
  const {center:c,radius:scale,aspect:k,left,right,shift}=cutFrame(alpha,o);
  const centerDistance=distance(x,c),u=centerDistance?x.map((v,i)=>(v-c[i])/centerDistance):[1,0];
  if(isRadial(o)){
    const far=c.map((v,i)=>v-scale*u[i]),near=centerDistance<=scale?[...x]:c.map((v,i)=>v+scale*u[i]);
    return {c,x:[...x],centerDistance,scale,d:centerDistance,r:scale,u,near,far,hXA:Math.max(0,centerDistance-scale),hAX:centerDistance+scale,R:centerDistance+scale,nonunique:centerDistance===0&&scale>0};
  }
  const local=localPoint(x,o);local[0]-=shift;
  const normalizer=Math.max(scale*k,scale,Math.hypot(...local),1e-300),y=local.map(v=>v/normalizer),a=scale/normalizer,b=scale*k/normalizer;
  const result=farLocal(y,a,b,o.shape),near=nearLocal(y,a,b,o.shape),world=p=>worldVector(p.map(v=>v*normalizer),o).map((v,i)=>v+c[i]);
  return {c,x:[...x],centerDistance,scale,left,right,d:NaN,r:NaN,u,near:world(near),far:world(result.point),hXA:distance(y,near)*normalizer,hAX:result.R*normalizer,R:result.R*normalizer,nonunique:result.nonunique};
}
function generalNodes(o,p,n,split=[]){
  if(o.type==='ball'||o.type==='trapezoid'&&o.core===1)return [{r:o.a,lw:0}];
  if(o.type!=='bell'){
    if(!split.length)return quadrature(o,p,n);
    const boundedProfile=bounded(o),lo=o.type==='trapezoid'?o.core:0,hi=boundedProfile?1:o.type==='gaussian'?Math.sqrt(2*(p+12*Math.sqrt(p+1)+50)):p+14*Math.sqrt(p+1)+60;
    const count=boundedProfile?1:Math.ceil(hi/2),edges=[lo,hi,...split.map(r=>r/o.a),...Array.from({length:count-1},(_,i)=>hi*(i+1)/count)].filter(v=>v>=lo&&v<=hi).sort((a,b)=>a-b),out=[];
    for(let i=1;i<edges.length;i++)if(edges[i]>edges[i-1])out.push(...nodesBetween(0,1,Math.max(48,n), (v,w)=>{
      const from=edges[i-1],span=edges[i]-from,t=from===0?span*v**4:from+span*v;w*=from===0?4*span*v**3:span;
      const logDensity=o.type==='gaussian'?Math.log(t)-t*t/2:o.type==='exponential'?-t:o.type==='parabola'?Math.log(2*t):o.type==='cosine'?Math.log(Math.PI/2*Math.sin(Math.PI*t)):o.type==='trapezoid'?-Math.log1p(-o.core):0;
      return {r:o.a*t,lw:Math.log(w)+logDensity};
    }));return out;
  }
  const power=4/(1-p/o.q),endPower=4*o.q;
  const edges=[0,1,...split.map(r=>{const la=-logadd(0,o.q*Math.log(r/o.a)),lmt=Math.log(-Math.expm1(la/power));return -Math.expm1(lmt/endPower);})].filter(v=>Number.isFinite(v)&&v>=0&&v<=1).sort((a,b)=>a-b),out=[];
  for(let i=1;i<edges.length;i++)if(edges[i]>edges[i-1])out.push(...nodesBetween(edges[i-1],edges[i],Math.max(128,n),(v,w)=>{
    const le=endPower*Math.log1p(-v),lt=Math.log1p(-Math.exp(le)),u=-power*lt;
    const correction=u>1e-8?Math.log(-Math.expm1(-u)):Math.log(power)+le;
    return {lr:Math.log(o.a)+(u+correction)/o.q,base:p*Math.log(o.a)+3*lt+Math.log(w*power*endPower)+(endPower-1)*Math.log1p(-v)+p/o.q*correction};
  }));return out;
}
function intervalNode(left,right,lw,logScale=0){
  return {shift:(left+right)/2,radius:(right-left)/2,lw,logScale};
}
function asymmetricRule(o,p,order){
  let edges,toParameter,makeNode,shiftAt;
  if(o.type==='beta'){
    edges=[0,.02,.1,.3,.5,.7,.9,.98,1];
    toParameter=logAlpha=>2/Math.PI*Math.asin(Math.exp(logAlpha/2));
    makeNode=(t,w)=>{
      const angle=Math.PI*t/2,logAlpha=2*Math.log(Math.sin(angle));
      return intervalNode(...betaInterval(logAlpha,o),Math.log(w*Math.PI*Math.sin(angle)*Math.cos(angle)));
    };
  }else if(o.type==='asymmetricLaplace'){
    const end=p+14*Math.sqrt(p+1)+60,count=Math.ceil(end/4);
    edges=Array.from({length:count+1},(_,i)=>end*i/count);
    toParameter=logAlpha=>-logAlpha;
    makeNode=(t,w)=>intervalNode(...intervalAtLogLevel(-t,o),Math.log(w)-t);
  }else if(o.type==='skewStudent'){
    const v=o.nu+1,rate=v-p,skew=Math.sqrt(o.skew);
    // u = 1 - alpha^(1-p/v). Scaling each cut removes the tail exponential.
    toParameter=logAlpha=>-Math.expm1(rate/v*logAlpha);
    const interior=[.1,.5,1,2,4,8,16,32,64].map(s=>-Math.expm1(-rate*s));
    edges=[0,...new Set(interior.filter(u=>u<1)),1];
    makeNode=(u,w)=>{
      const s=-Math.log1p(-Math.min(u,1-Number.EPSILON/2))/rate;
      const r=o.a*Math.sqrt(o.nu*-Math.expm1(-2*s));
      return intervalNode(-r/skew,r*skew,Math.log(w)-Math.log(rate/v),s);
    };
  }else{
    // z = sqrt(-2 log(alpha)). For Log-normal the power-p tail is a
    // shifted Gaussian in z, with its peak near p*sigma.
    const end=o.type==='logNormal'?p*o.sigma+14:Math.sqrt(2*(p+14*Math.sqrt(p+1)+60));
    edges=[0,.125,.35,.7,1.4,2.8];
    for(let z=5;z<end;z+=3)edges.push(z);
    edges.push(end);
    const interval=z=>intervalAtLogLevel(-z*z/2,o);
    makeNode=(z,w)=>({...intervalNode(...interval(z),Math.log(w*z)-z*z/2),z});
    if(o.type!=='skewNormal'||o.skewNormalShape!==0)shiftAt=z=>{
      const [left,right]=interval(z);
      return (left+right)/2;
    };
  }
  const n=o.type==='beta'||o.type==='skewStudent'?Math.max(20,Math.ceil(order/2)):Math.max(16,Math.ceil(order/4));
  const nodes=(lo,hi)=>lo===0&&o.type==='skewStudent'?
    nodesBetween(0,1,n,(v,w)=>makeNode(hi*v*v,2*hi*v*w)):
    nodesBetween(lo,hi,n,makeNode);
  const panels=edges.slice(1).map((hi,i)=>({lo:edges[i],hi,nodes:nodes(edges[i],hi)}));
  if(shiftAt){
    let lower=shiftAt(0);
    for(const panel of panels){
      const upper=shiftAt(panel.hi);
      panel.probes=[{z:panel.lo,shift:lower},...panel.nodes,{z:panel.hi,shift:upper}];
      lower=upper;
    }
  }
  return {nodes,panels,toParameter,shiftAt};
}
function asymmetricCrossing(u,o){
  // Split the quadrature where a moving center can switch the farthest side.
  if(o.type==='beta'){
    const [left,right]=betaInterval(-Infinity,o),end=(left+right)/2;
    if(!end||!(u/end>0&&u/end<1))return NaN;
    let lo=0,hi=1;
    for(let i=0;i<44;i++){
      const mid=(lo+hi)/2,[l,r]=betaInterval(Math.log(mid),o);
      if((l+r)/(2*end)>u/end)lo=mid;else hi=mid;
    }
    return Math.log((lo+hi)/2);
  }
  if(o.type!=='asymmetricLaplace'&&o.type!=='skewStudent')return NaN;
  const skew=Math.sqrt(o.skew),scale=o.a*(skew-1/skew)/2;
  const r=u/scale;
  if(!(r>0&&Number.isFinite(r)))return NaN;
  return o.type==='asymmetricLaplace'?-r:-(o.nu+1)/2*Math.log1p(r*r/o.nu);
}
function asymmetricFar(local,aspect,shape,node){
  const scale=Math.exp(-node.logScale),x=local[0]*scale-node.shift,y=local[1]*scale;
  const n=Math.max(Math.hypot(x,y),node.radius*Math.max(1,aspect),1e-300);
  const v=farLocal([x/n,y/n],node.radius/n,node.radius*aspect/n,shape);
  return {logR:Math.log(v.R)+Math.log(n),g:v.g};
}
function asymmetricSamples(local,o,aspect,rule,crossing){
  const split=rule.toParameter?.(crossing),samples=[],u=local[0];
  for(const panel of rule.panels){
    const splits=split>panel.lo&&split<panel.hi?[split]:[];
    // Weibull's center can change direction with the level, so check each
    // bracket independently instead of assuming a single crossing.
    if(panel.probes)for(let i=1;i<panel.probes.length;i++){
      const a=panel.probes[i-1],b=panel.probes[i],below=a.shift<u;
      if(a.shift!==u&&b.shift===u&&b.z<panel.hi)splits.push(b.z);
      if(a.shift!==u&&b.shift!==u&&below!==(b.shift<u)){
        splits.push(bisect(a.z,b.z,z=>(rule.shiftAt(z)<u)===below));
      }
    }
    let nodes=panel.nodes;
    if(splits.length){
      let lo=panel.lo;nodes=[];
      for(const hi of [...splits,panel.hi]){
        if(hi>lo)nodes.push(...rule.nodes(lo,hi));
        lo=hi;
      }
    }
    for(const node of nodes)samples.push({...asymmetricFar(local,aspect,o.shape,node),node});
  }
  return samples;
}
function asymmetricMetric(local,o,p){
  const aspect=cutAspect(o);
  if(p===Infinity){
    const [left,right]=betaInterval(-Infinity,o);
    const v=asymmetricFar(local,aspect,o.shape,intervalNode(left,right,0));
    return {D:Math.exp(v.logR),g:worldVector(v.g,o)};
  }
  const crossing=asymmetricCrossing(local[0],o);
  const samples=asymmetricSamples(local,o,aspect,o.cutRule,crossing);
  let integral=-Infinity;
  for(const v of samples)integral=logadd(integral,p*v.logR+v.node.lw);
  const logD=integral/p,g=[0,0],power=p-1;
  const gradients=o.gradientRule===o.cutRule?samples:asymmetricSamples(local,o,aspect,o.gradientRule,crossing);
  for(const v of gradients){
    const w=Math.exp((power===0?0:power*(v.logR-logD))+v.node.lw);
    for(let i=0;i<2;i++)g[i]+=w*v.g[i];
  }
  return {D:Math.exp(logD),g:worldVector(g,o)};
}
export function metric(x,o,p){
  const c=o.c??[o.x,o.y],d=distance(x,c);
  if(!o.a)return {D:d,derivative:1,g:d?x.map((t,i)=>(t-c[i])/d):[0,0]};
  if(o.reduced){const v=radial(d,o,p);return {...v,g:d?x.map((t,i)=>v.derivative*(t-c[i])/d):[0,0]};}
  const local=localPoint(x,o),k=isSpherical(o)?1:o.aspect??1;
  if(isAsymmetric(o))return asymmetricMetric(local,o,p);
  if(p===Infinity){const n=Math.max(o.a*k,o.a,Math.hypot(...local),1e-300),v=farLocal(local.map(v=>v/n),o.a/n,o.a*k/n,o.shape);return {D:v.R*n,g:worldVector(v.g,o)};}
  let integral=-Infinity;const values=[];
  const major=Math.max(1,k),minor=Math.min(1,k),minorX=Math.abs(local[k>1?0:1]),critical=major===minor?0:minor*minorX/(major*major-minor*minor);
  const nodes=o.shape==='ellipse'&&critical>0?generalNodes(o,p,o.quadOrder??64,[critical]):o.nodes;
  for(const node of nodes){
    let v,logR,mass;
    if(node.lr!==undefined){
      v=farLocal(local.map(t=>t*Math.exp(-node.lr)),1,k,o.shape);logR=node.lr+Math.log(v.R);mass=node.base+p*Math.log(v.R);
    }else{
      const n=Math.max(node.r*k,node.r,Math.hypot(...local),1e-300);v=farLocal(local.map(t=>t/n),node.r/n,node.r*k/n,o.shape);logR=Math.log(n)+Math.log(v.R);mass=p*logR+node.lw;
    }
    integral=logadd(integral,mass);values.push({mass,logR,g:v.g});
  }
  const logD=integral/p,g=[0,0];
  for(const v of values){const weight=Math.exp(v.mass-v.logR-(p-1)*logD);for(let i=0;i<2;i++)g[i]+=weight*v.g[i];}
  return {D:Math.exp(logD),g:worldVector(g,o)};
}

