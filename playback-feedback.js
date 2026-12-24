export function speechFeedback(root, badge) {
  let timer;
  function clear(){clearTimeout(timer);delete root.dataset.heard;badge.textContent='';badge.hidden=true;}
  return {clear,heard(word){clear();root.dataset.heard=word;badge.hidden=false;badge.textContent=`Heard: ${word}`;timer=setTimeout(clear,2400);}};
}
