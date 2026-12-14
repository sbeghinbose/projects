import {readFileSync,writeFileSync} from 'node:fs';
export function buildPseudoRuntime(){
 const engine=readFileSync('public/pseudocode-engine.js','utf8').replace('export function','function');
 const workerCode=engine+"\nonmessage=event=>{const result=runPseudocode(event.data.code,event.data.input);postMessage({type:'done',...result})};";
 const html=`<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; worker-src blob:;"><title>Pseudocode runner</title></head><body><script>
// Opaque-origin sandbox: no account data or network access. Each run gets a disposable worker.
const workerSource=${JSON.stringify(workerCode).replace(/<\//g,'<\\/')};let worker=null,timer=null,channel=null;
function send(data){parent.postMessage({...data,channel},'*')}
function stop(){if(worker)worker.terminate();worker=null;clearTimeout(timer)}
addEventListener('message',event=>{if(event.source!==parent)return;const d=event.data;if(!d||typeof d.channel!=='string')return;if(channel&&d.channel!==channel)return;channel=d.channel;
 if(d.type==='init'){send({type:'ready'});return}
 if(d.type==='stop'){stop();send({type:'stopped',text:'Program stopped.'});return}
 if(d.type!=='run'||typeof d.code!=='string'||d.code.length>20000||typeof d.input!=='string'||d.input.length>4000)return;
 stop();const url=URL.createObjectURL(new Blob([workerSource],{type:'application/javascript'}));try{worker=new Worker(url)}catch(e){URL.revokeObjectURL(url);send({type:'done',status:'error',output:'Unable to start the runner: '+e.message,trace:[]});return}URL.revokeObjectURL(url);
 worker.onmessage=e=>{stop();send(e.data)};worker.onerror=e=>{stop();send({type:'done',status:'error',output:'Runner error: '+e.message,trace:[]})};timer=setTimeout(()=>{stop();send({type:'done',status:'error',output:'Stopped after 3 seconds. Check your loops.',trace:[]})},3000);worker.postMessage({code:d.code,input:d.input});send({type:'running'});
});</script></body></html>`;
 writeFileSync('public/pseudo-runtime.html',html);
}
