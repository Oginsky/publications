import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as M from './model.mjs';

const base={...M.initialObjects()[0],a:2};
const close=(a,b,t=1e-8)=>assert(Math.abs(a-b)<=t*Math.max(1,Math.abs(b)),`${a} != ${b}`);
const sample=(o,x,p)=>M.evaluate(x,M.createModel([o],p));
const references=JSON.parse(readFileSync(new URL('./asymmetric-reference.json',import.meta.url),'utf8'));
for(const {type,p,x,D,g} of references){
  const result=sample({...base,type},x,p);
  close(result.F,D,2e-8);
  result.g.forEach((value,i)=>close(value,g[i],2e-8));
}

for(const type of ['beta','asymmetricLaplace','skewStudent']){
  const o={...base,type},mirrored=type==='beta'?{...o,betaA:5,betaB:2}:{...o,skew:.5};
  const symmetric=type==='beta'?{...o,betaA:3,betaB:3}:{...o,skew:1};
  for(const shape of Object.keys(M.shapes)){
    const a={...o,shape,aspect:.65,angle:0},b={...a,angle:90};
    let previous=M.cutFrame(1,a);
    for(const level of [.99,.7,.4,.1,.001]){
      const cut=M.cutFrame(level,a),reverse=M.cutFrame(level,mirrored),balanced=M.cutFrame(level,symmetric);
      close(cut.left,-reverse.right);close(cut.right,-reverse.left);close(balanced.shift,0);
      close(M.axialMembership(cut.left,a),level);close(M.axialMembership(cut.right,a),level);
      assert(cut.left<=previous.left&&cut.right>=previous.right);
      assert(Math.abs(cut.shift-previous.shift)<=cut.radius-previous.radius+1e-12);
      const x=[.7,.2],g=M.cutGeometry(a,x,level);
      close(M.distance(x,g.far),g.R);
      for(let i=0;i<240;i++)assert(M.distance(x,M.cutPoint(level,a,i*Math.PI/120,cut))<=g.R+1e-9);
      close(M.cutGeometry(b,[-x[1],x[0]],level).R,g.R);
      previous=cut;
    }
    const x=[.7,.2],u=sample(a,x,2.4),v=sample(b,[-x[1],x[0]],2.4),reflect=sample({...mirrored,shape,aspect:.65},[-x[0],x[1]],2.4);
    close(v.F,u.F);close(v.g[0],-u.g[1]);close(v.g[1],u.g[0]);
    close(reflect.F,u.F);close(reflect.g[0],-u.g[0]);close(reflect.g[1],u.g[1]);
    const point=sample({...a,a:0},x,Infinity);
    close(point.F,Math.hypot(...x));
    assert.deepEqual(sample({...a,a:0},[0,0],Infinity).g,[0,0]);
  }
  assert(M.createModel([o],2).general);
  assert(!M.createModel([o],2).objects[0].reduced);
}

const compact={...base,type:'beta',shape:'rectangle',aspect:1.5,angle:27},x=[1.7,-.8];
close(sample(compact,x,Infinity).F,M.cutGeometry(compact,x,0).R);
for(const p of [6,6.001,Infinity])assert(M.createModel([{...base,type:'skewStudent'}],p).problem);
assert(!M.createModel([{...base,type:'skewStudent'}],6-Number.EPSILON*4).problem);
assert(Number.isFinite(sample({...base,type:'skewStudent'},[0,0],6-Number.EPSILON*4).F));
assert(M.createModel([{...base,type:'asymmetricLaplace'}],Infinity).problem);
assert(Number.isFinite(sample({...base,type:'asymmetricLaplace'},[1,-1],64).F));
for(const profile of [
  {type:'logNormal',sigma:2.5},{type:'gumbel'},{type:'skewNormal',skewNormalShape:10},
  {type:'weibull',weibullShape:1},{type:'weibull',weibullShape:1.0001},{type:'weibull',weibullShape:8}
]){
  const o={...base,...profile};
  assert(M.createModel([o],Infinity).problem);
  close(sample({...o,a:0},[1,2],Infinity).F,Math.sqrt(5));
  let previous=M.cutFrame(1,o);
  for(const level of [.99999,.99,.7,.4,.1,.001,1e-10]){
    const cut=M.cutFrame(level,o);
    assert(cut.left<=previous.left&&cut.right>=previous.right);
    if(o.type==='weibull'&&o.weibullShape===1)assert.equal(cut.left,0);
    else if(o.type==='weibull'){
      const k=o.weibullShape,edge=-o.a*((k-1)/k)**(1/k);
      // Near shape 1 the left crossing can be closer to the support edge than one ULP.
      assert(cut.left>=edge);
      if(cut.left>edge*(1-1e-10))close(M.axialMembership(cut.left,o),level);
    }else close(M.axialMembership(cut.left,o),level);
    close(M.axialMembership(cut.right,o),level);
    previous=cut;
  }
  for(const shape of Object.keys(M.shapes)){
    const a={...o,shape,aspect:.6},x=[.17,1.3],rotated={...a,angle:90};
    const original=sample(a,x,2.4),rotatedResult=sample(rotated,[-x[1],x[0]],2.4);
    close(rotatedResult.F,original.F);close(rotatedResult.g[0],-original.g[1]);close(rotatedResult.g[1],original.g[0]);
  }
}
const exponentialEdge=sample({...base,type:'weibull',weibullShape:1},[0,0],2);
close(exponentialEdge.F,base.a*Math.sqrt(2));close(exponentialEdge.g[0],-1/Math.sqrt(2));
const gaussian=sample({...base,type:'gaussian'},[1,2],2.7);
const neutralSkew=sample({...base,type:'skewNormal',skewNormalShape:0},[1,2],2.7);
close(neutralSkew.F,gaussian.F);neutralSkew.g.forEach((v,i)=>close(v,gaussian.g[i]));
const positiveSkew=sample({...base,type:'skewNormal',skewNormalShape:8},[.45,.2],2.4);
const negativeSkew=sample({...base,type:'skewNormal',skewNormalShape:-8},[-.45,.2],2.4);
close(negativeSkew.F,positiveSkew.F);close(negativeSkew.g[0],-positiveSkew.g[0]);close(negativeSkew.g[1],positiveSkew.g[1]);
const longTail=sample({...base,type:'logNormal',sigma:2.5},[0,0],64);
// At p=64 the Gaussian peak after completing the square is 160 standard
// deviations from zero; replacing expm1 by exp here changes no double digits.
const logMoment=k=>k*Math.log(base.a)+(2.5*k)**2/2+Math.log(Math.sqrt(2*Math.PI)*2.5*k);
close(Math.log(longTail.F),logMoment(64)/64,1e-12);
close(Math.log(-longTail.g[0]),logMoment(63)-63*logMoment(64)/64,1e-12);
for(const invalid of [{type:'beta',betaA:1},{type:'beta',betaB:17},{type:'asymmetricLaplace',skew:0},{type:'skewStudent',nu:null},
  {type:'logNormal',sigma:0},{type:'skewNormal',skewNormalShape:11},{type:'weibull',weibullShape:.99}]){
  assert.throws(()=>M.validate([{...base,...invalid}],2));
}
console.log('Asymmetric geometry, symmetry, rotation, point limit, independent criteria and subgradients, and tail thresholds passed.');
