import {useState, useEffect} from 'react'
import {sendKey, uploadReport} from './log'
import './placement.css'

const tests = import.meta.glob<string>('../../courses/*.placement.md',{query:'?raw', import:'default',eager:true})
export const assessments = Object.entries(tests).map(([path,source])=>{
  const [header,...lines]=source.trim().split(/\r?\n/)
  const [title,unknownLabel]=header.slice(2).split('|')
  let last=''
  const items=lines.filter(Boolean).map(line=>{
    const [skill,scene,prompt,key,...options]=line.split('|')
    if(scene!=='=') last=scene
    return {skill,scene:last,prompt,expected:options[Number(key)-1],options}
  })
  return {id:path.split('/').at(-1)!.split('.')[0], title,unknownLabel,items}
})
type Answer={text?:string, help?:boolean, plays?:number, unavailable?:boolean}
type Draft={index:number, answers:Answer[], finished?:string}
export function Placement({test}:{test:typeof assessments[number]}){
  const {items,title,id}=test
  const storage='academy:placement:v2:'+id
  const [draft,set]=useState<Draft>(()=>{
    try{return JSON.parse(localStorage.getItem(storage) || 'null') ?? {index:-1,answers:[]}}
    catch{return {index:-1,answers:[]}}
  })
  const [warning,warn]=useState(false)
  const [message,status]=useState('')
  const [reviewing,review] = useState(false)
  const [busy,sending]=useState(false)
  const {index,answers,finished}=draft
  const q=items[index], a=answers[index]||{}
  const audio=q?.scene.startsWith('~')
  function save(next:Draft){
    set(next)
    try{localStorage.setItem(storage,JSON.stringify(next));warn(false)}catch{warn(true)}
  }
  function update(change:Answer){
    const copy=answers.slice()
    copy[index]={...a,...change}
    save({...draft,answers:copy})
  }
  useEffect(()=>{
    window.scrollTo(0,0)
    return ()=>window.speechSynthesis?.cancel()
  },[index])
  function play(){
    const synth=window.speechSynthesis
    const voices=synth?.getVoices()||[]
    const voice=voices.find(v=>/^(he|iw)(-|$)/i.test(v.lang))
    if(!synth || (!voice && voices.length)) {status('No Hebrew voice found. Add a Hebrew system voice or skip this item.');return}
    synth.cancel()
    const speech=new SpeechSynthesisUtterance(q.scene.slice(1))
    speech.lang='he-IL'
    if(voice) speech.voice=voice
    speech.onerror=e=>{if(!['canceled','interrupted'].includes(e.error)) status('Playback failed. Try again or mark audio unavailable.')}
    synth.speak(speech)
    update({plays:(a.plays||0)+1,unavailable:false})
  }
  function move(i:number){
    status('')
    save({...draft,index:i})
  }
  const entries=items.map((item,i)=>{
    const answer=answers[i]||{}
    const unknown=!!item.expected && !!test.unknownLabel && answer.text===test.unknownLabel
    return {...item,...answer,unknown,correct:item.expected && answer.text && !unknown ? item.expected===answer.text:null}
  })
  const report=JSON.stringify({id,version:2,finished,entries},null,2)
  const count=entries.filter(x=>x.text?.trim()).length
  async function share(){
    const file=new File([report],id+'-placement.json',{type:'application/json'})
    if(navigator.canShare?.({files:[file]})){
      try{await navigator.share({files:[file]});return}catch(e){if((e as Error).name==='AbortError')return}
    }
    const link=document.createElement('a')
    link.href=URL.createObjectURL(file)
    link.download=file.name
    link.click()
    setTimeout(()=>URL.revokeObjectURL(link.href),30000)
  }
  return <main className="page placement" dir="ltr" lang="en">
    <a href="#/">‹ Academy</a>
    <h1>{title}</h1>
    {warning && <p role="alert">Storage unavailable. Keep this page open and export when done.</p>}
    {index<0 ? <>
      <h2>Find your starting point</h2>
      <p>{items.length} questions · 30–40 minutes · No timer</p>
      <p>Read everyday messages, listen to short clips and write in Hebrew. You can take breaks and return on this device.</p>
      <p>Try on your own first. If you use translation or spelling suggestions, tick the help box. Please type without dictation. Choose <bdi>{test.unknownLabel}</bdi> if you don’t know. Skip to leave a question blank.</p>
      <p>Your answers stay in this browser until you choose to share them with Yair for course planning. No microphone needed.</p>
      <button className="primary" onClick={()=>move(0)}>Start →</button>
    </> : q ? <>
      <strong>{q.skill} · {index+1} of {items.length}</strong>
      <progress value={index+1} max={items.length}/>
      {audio ? <>
        <button onClick={play}>▶ {a.plays?'Replay':'Listen'} · Hebrew audio</button>
        <label><input type="checkbox" checked={!!a.unavailable} onChange={e=>update({unavailable:e.target.checked})}/> Audio unavailable</label>
      </> : <div className="scene" dir="rtl" lang="he">{q.scene.split(' / ').map(t=><div key={t}>{t}</div>)}</div>}
      <h2 dir="auto">{q.prompt}</h2>
      {q.options.length?q.options.map(o=><button key={o} dir="rtl" lang="he" aria-pressed={a.text===o} onClick={()=>update({text:a.text===o?'':o})}>{o}</button>):
        <textarea key={index} aria-label="Hebrew answer" lang="he" dir="rtl" autoCorrect="off" spellCheck={false} rows={5} value={a.text||''} onChange={e=>update({text:e.target.value})}/>}
      <label><input type="checkbox" checked={!!a.help} onChange={e=>update({help:e.target.checked})}/> I used translation or typing help</label>
      <div className="steps"><button onClick={()=>move(index-1)}>Back</button><button className="primary" onClick={()=>move(index+1)}>{!a.text?.trim()?'Skip':index===items.length-1?'Review':'Next'} →</button></div>
      {reviewing && <button onClick={()=>move(items.length)}>Return to review</button>}
    </> : !finished ? <>
      <h2>Review · {count} of {items.length} answered</h2>
      <p>Tap a number to edit. A dash means skipped. Finishing locks your answers on this device.</p>
      <div className="grid">{entries.map((x,i)=><button key={i} onClick={()=>{review(true);move(i)}}>{i+1}{x.text?.trim()?'':' –'}</button>)}</div>
      <button disabled={!count} className="primary" onClick={()=>{save({...draft,finished:new Date().toISOString()});window.scrollTo(0,0)}}>Finish & see results</button>
    </> : <>
      <h2>כל הכבוד! · {count} answers</h2>
      <p>Multiple choice · Answers with help are included.</p>
      {[...new Set(items.filter(x=>x.expected).map(x=>x.skill))].map(skill=>{
        const group=entries.filter(x=>x.skill===skill && x.expected)
        return <p key={skill}><strong>{skill}</strong><br/>{group.filter(x=>x.correct).length} correct · {group.filter(x=>x.correct===false).length} incorrect · {group.filter(x=>x.unknown).length} unsure · {group.filter(x=>!x.text).length} skipped</p>
      })}
      <p>Spelling, editing and writing need individual review. Share your answers and help flags with Yair to plan your course.</p>
      {sendKey() && <button disabled={busy} className="primary" onClick={async()=>{
        sending(true)
        try{status((await uploadReport(report,'placement')).ok?'Sent to Yair’s private repository.':'Could not send. Share the file instead.')}finally{sending(false)}
      }}>Send answers to Yair</button>}
      <button onClick={share}>Share or save answers</button>
    </>}
    <p role="status">{message}</p>
  </main>
}
