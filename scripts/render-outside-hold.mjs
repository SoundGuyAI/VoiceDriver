import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
import {lineConnections} from '../outside-connect.js';

const audio=fileURLToPath(new URL('../public/audio/outside-line/',import.meta.url));
const rate=24000;
const tau=2*Math.PI;
const rest=seconds=>Buffer.alloc(4*Math.round(seconds*rate));
const ff=(args,input)=>{
  const {status,stdout,stderr,error}=spawnSync('ffmpeg',['-nostdin','-v','error','-y',...args],{input,maxBuffer:16*1024*1024});
  if(status!==0)throw new Error(error?.message||stderr.toString());
  return stdout;
};
const raw=['-f','f32le','-ar',String(rate),'-ac','1'];
const decode=id=>ff(['-i',resolve(audio,`${id}.mp3`),...raw,'-']);
const encode=(data,path)=>ff([...raw,'-i','-','-map_metadata','-1','-codec:a','libmp3lame','-b:a','64k',path],data);

// Original synthesized accompaniments below the opening themes (MIDI pitch, quarter-beat onset, length).
const g=[55,62,67,71],d7=[50,57,66,72],gm=[55,62,67,70],gmd=[50,58,62,67];
const f7=[53,60,63,69],e=[52,59,64,68],b=[47,54,63,69],a=[52,57,61,69];
const pieces={
  // Mozart, Eine kleine Nachtmusik, K. 525, I. Allegro, mm. 1–4.
  kitchen:{bpm:132,bars:[
    {notes:[[79,0,1],[74,1.5,.5],[79,2,1],[74,3.5,.5]],chords:[g,g]},
    {notes:[[79,0,.5],[74,.5,.5],[79,1,.5],[83,1.5,.5],[86,2,1]],chords:[g,g]},
    {notes:[[84,0,1],[81,1.5,.5],[84,2,1],[81,3.5,.5]],chords:[d7,d7]},
    {notes:[[84,0,.5],[81,.5,.5],[78,1,.5],[81,1.5,.5],[74,2,1]],chords:[d7,d7]},
  ]},
  // Mozart, Symphony No. 40, K. 550, I. Molto allegro, mm. 2–5 (after the opening pickup).
  control:{bpm:144,bars:[
    {notes:[[74,0,1],[75,1,.5],[74,1.5,.5],[74,2,1],[75,3,.5],[74,3.5,.5]],chords:[gm,gm]},
    {notes:[[74,0,1],[82,1,1],[82,3,.5],[81,3.5,.5]],chords:[gmd,gmd]},
    {notes:[[79,0,1],[79,1,.5],[77,1.5,.5],[75,2,1],[75,3,.5],[74,3.5,.5]],chords:[gm,f7]},
    {notes:[[72,0,1],[72,1,1],[74,3,.5],[72,3.5,.5]],chords:[f7,f7]},
  ]},
  // Vivaldi, Spring, RV 269, I. Allegro, full mm. 8–11 (the first full bar is counted as 1).
  // This span is continuous and avoids replaying any of the written repeats in the opening.
  dorm:{bpm:136,bars:[
    {notes:[[83,0,.5],[81,.5,.25],[80,.75,.25],[81,1,.5],[83,1.5,.5],[85,2,.5],[83,2.5,1],[76,3.5,.5]],chords:[e,e]},
    {notes:[[85,0,.5],[83,.5,1],[81,1.5,.5],[80,2,.5],[78,2.5,.25],[76,2.75,.25],[78,3,1]],chords:[a,b]},
    {notes:[[76,0,1],[76,1.5,.5],[83,2,.5],[81,2.5,.25],[80,2.75,.25],[81,3,.5],[83,3.5,.5]],chords:[e,e]},
    {notes:[[85,0,.5],[83,.5,1],[76,1.5,.5],[83,2,.5],[81,2.5,.25],[80,2.75,.25],[81,3,.5],[83,3.5,.5]],chords:[a,e]},
  ]},
};
const scoreBars=lineConnections.flatMap(({room,firstBar})=>pieces[room].bars.slice(firstBar,firstBar+2).map(({notes})=>JSON.stringify(notes)));
if(scoreBars.length!==lineConnections.length*2||new Set(scoreBars).size!==scoreBars.length)throw new Error('Need two distinct musical bars per connection.');

function renderHold(piece,start){
  const beat=60/piece.bpm;
  const samples=Math.round(8*beat*rate);
  const rendered=new Float64Array(samples);
  function voice(key,at,length,volume,pluck){
    const onset=Math.round(at*beat*rate),dur=Math.round(length*beat*rate);
    const pitch=440*2**((key-69)/12);
    for(let i=0;i<dur&&onset+i<samples;i++){
      const t=i/rate,remaining=(dur-i)/rate,x=tau*pitch*t;
      const envelope=Math.min(1,t/.012,remaining/.040)*Math.exp(-t*(pluck?3.6:1.25));
      const value=pluck?.70*Math.sin(x+.38*Math.sin(2*x))+.15*Math.sin(3*x):.65*Math.sin(x)+.20*Math.sin(2.002*x+.2)+.055*Math.sin(4*x);
      rendered[onset+i]+=volume*envelope*value;
    }
  }
  for(const [bar,{notes,chords}] of piece.bars.slice(start,start+2).entries()){
    for(const [key,at,len] of notes){
      if(at<0||at+len>4)throw new Error('Clip contains a partial measure.');
      voice(key,bar*4+at,len*.94,.14,true);
    }
    for(const [i,chord] of chords.entries())for(const [j,key] of chord.entries())voice(key,bar*4+i*2+j*.026,1.63-j*.04,j===0?.033:.021,false);
  }
  const hold=Buffer.alloc(4*samples);
  for(let i=0;i<samples;i++)hold.writeFloatLE(rendered[i]*Math.min(1,i/(.014*rate),(samples-i)/(.067*rate)),4*i);
  // Telephone passband, then an 8 kHz G.711 round trip.
  const codec=ff([...raw,'-i','-','-af','highpass=f=340:p=2,lowpass=f=2900:p=2','-ar','8000','-c:a','pcm_mulaw','-f','mulaw','-'],hold);
  const filtered=ff(['-f','mulaw','-ar','8000','-ac','1','-i','-','-af','volume=0.87',...raw,'-'],codec).subarray(0,hold.length);
  if(Math.abs(filtered.length-hold.length)>16)throw new Error('G.711 changed the cue length.');
  return filtered;
}

const disconnect=decode('line-reconnect');
const previousSwitch=decode('line-switch');
if(!previousSwitch.subarray(0,disconnect.length).equals(disconnect)){
  // Separate MP3 encodes may decode to slightly different PCM. There must still be a complete tail.
  if(previousSwitch.length-disconnect.length!==rest(.46).length)throw new Error('Reconnect timing changed.');
}
const connect=previousSwitch.subarray(disconnect.length);
const startup=decode('line-start');
const cues=lineConnections.map(({room,firstBar},i)=>{
  const hold=renderHold(pieces[room],firstBar);
  return i===0?Buffer.concat([hold,rest(.095),startup]):Buffer.concat([disconnect,rest(.065),hold,rest(.095),connect]);
});
const reviewPath=process.argv[2];
if(reviewPath){
  const reel=Buffer.concat(cues.flatMap((cue,i)=>i?[rest(.65),cue]:[cue]));
  ff([...raw,'-i','-','-map_metadata','-1','-c:a','pcm_s16le',resolve(reviewPath)],reel);
}else{
  for(const [i,cue] of cues.entries())encode(cue,resolve(audio,`line-hold-0${i+1}.mp3`));
}
