import { COMMANDS, classify, parseCommand, speechError } from './logic.js';
export class Receiver {
  constructor(onWord, onStatus, onError, threshold) { Object.assign(this, {onWord,onStatus,onError,threshold}); this.active=false; this.prepared=null; this.local=null; this.recognition=null; this.generation=0; this.preparation=0; this.localStarting=false; this.allowed=COMMANDS; }
  setAllowed(words=COMMANDS) { this.allowed=Object.freeze([...words]); }
  invalidate() { this.prepared=null; ++this.preparation; }
  async prepare(method) {
    this.invalidate(); const attempt=this.preparation;
    if(method==='manual'){this.prepared=method;this.onStatus('Buttons only. Microphone off.');return;}

    if (!globalThis.isSecureContext || !navigator.mediaDevices?.getUserMedia) throw Error('Use HTTPS or localhost with microphone access.');
    if(method!=='local' && !(globalThis.SpeechRecognition || globalThis.webkitSpeechRecognition)) throw Error('Browser speech recognition is not available here. Try the local model.');
    this.onStatus('Checking microphone access...');
    let timer;
    try {
      // Call from the Prepare tap, before model downloads or speech setup. Dispose
      // even a permission response that arrives after a timeout or page restore.
      const request=navigator.mediaDevices.getUserMedia({audio:true}).then(stream=>{
        for(const track of stream.getTracks())track.stop();
        return stream.getAudioTracks().length>0;
      });
      const present=await Promise.race([request,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Microphone permission did not respond. Check Safari website microphone settings and tap Prepare again while parked.')),10000);})]);
      if(!present)throw Error('No microphone is available.');
    }catch(error){
      if(error.name==='NotAllowedError'||error.name==='SecurityError')throw Error('Microphone permission denied. While parked, allow Microphone in the website settings, then tap Prepare again.');
      if(error.name==='NotReadableError'||error.name==='AbortError')throw Error('Microphone is busy or unavailable. While parked, stop other microphone sessions and tap Prepare again.');
      throw error;
    }finally{clearTimeout(timer);}
    if(attempt!==this.preparation)return;
    if (method === 'local') {
      this.onStatus('Loading local word model...');
      const tf=await import('@tensorflow/tfjs'); await tf.ready();
      const module=await import('@tensorflow-models/speech-commands');
      const commands=module.default || module;
      this.local ||= commands.create('BROWSER_FFT','18w');
      await this.local.ensureModelLoaded();
    } else if (method !== 'manual') {
      const API=globalThis.SpeechRecognition || globalThis.webkitSpeechRecognition;
      if (!API) throw Error('Browser speech recognition is not available here. Try the local model.');
      if (method === 'device') {
        if (!('processLocally' in API.prototype) || typeof API.available !== 'function') throw Error('This browser does not expose on-device speech recognition.');
        const state=await API.available({langs:['en-US'],processLocally:true});
        if (state !== 'available') throw Error(`On-device English is ${state}. No pack was installed. Try another method.`);
      }
    }
    if(attempt!==this.preparation)return;
    this.prepared=method; this.onStatus('Receiver ready. Device testing still required.');
  }
  async start(method) {
    if (this.prepared !== method) throw Error('Prepare this receiver first while parked.');
    if(method==='local'&&this.localStarting) throw Error('The last microphone request is still pending. Dismiss any Safari permission prompt while parked, then try again.');
    this.active=true; const generation=++this.generation;
    if (method === 'local') {
      this.localStarting=true;
      try {
        await this.local.listen(result => {
          if (!this.active || generation !== this.generation) return;
          const data=classify(this.local.wordLabels(),Array.from(result.scores),this.threshold(),this.allowed);
          this.onWord(data.word,data);
        },{probabilityThreshold:0,invokeCallbackOnNoiseAndUnknown:true,overlapFactor:.5});
        if (!this.active || generation !== this.generation) { if (this.local.isListening()) await this.local.stopListening(); }
      } catch(error) { if(generation === this.generation) this.active=false; throw error; } finally { this.localStarting=false; }
    }
  }
  listenWindow() {
    if (!this.active || this.prepared === 'local' || this.prepared === 'manual') return;
    const API=globalThis.SpeechRecognition || globalThis.webkitSpeechRecognition;
    const recognition=new API(); this.recognition=recognition;
    const generation=this.generation;
    recognition.lang='en-US'; recognition.continuous=false; recognition.interimResults=false;
    if(this.prepared === 'device') recognition.processLocally=true;
    recognition.onresult=event=>{if(!this.active || generation !== this.generation || this.recognition !== recognition)return; const item=event.results[event.resultIndex]; if(item?.isFinal){const transcript=item[0].transcript; this.onWord(parseCommand(transcript,this.allowed),{top:transcript,score:item[0].confidence});}};
    recognition.onerror=event=>{if(this.active && generation === this.generation && this.recognition === recognition && event.error !== 'aborted')this.onError(speechError(event.error),event.error);};
    recognition.onend=()=>{if(this.active && generation === this.generation && this.recognition === recognition){this.recognition=null;this.onStatus('Browser listening ended. No automatic answer.','browser-ended');}};
    try{recognition.start();}catch(error){this.onError(`Automatic microphone start failed: ${error.message}. Resume only while parked.`);}
  }
  closeWindow(){const recognition=this.recognition; this.recognition=null; recognition?.abort();}
  async stop(){this.active=false; ++this.generation; this.closeWindow(); if(this.local?.isListening())await this.local.stopListening();}
}
