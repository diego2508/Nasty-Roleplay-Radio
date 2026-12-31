const fs = require('node:fs')
const rate=48000, pi=Math.PI, sin=Math.sin
const contact=t=>t<0||t>.029?0:.26*sin(2*pi*1620*t)*Math.exp(-t*84)
let seed = 9847
const noise = () => {
  seed = (seed * 16807) % 2147483647
  return 2 * seed / 2147483647 - 1
}
function band(hz, q) {
  const w = 2*pi*hz/rate, a = sin(w)/(2*q)
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0
  return x => {
    const y = (a*(x-x2) + 2*Math.cos(w)*y1 - (1-a)*y2)/(1+a)
    x2=x1; x1=x; y2=y1; y1=y
    return y
  }
}
const fade = (t,d,inTime,outTime) => Math.max(0,Math.min(1,t/inTime,(d-t)/outTime))
function write(name, duration, level, fn) {
  const count = Math.round(duration*rate)
  const b = Buffer.alloc(44+count*2)
  b.write('RIFF',0); b.writeUInt32LE(b.length-8,4); b.write('WAVEfmt ',8)
  b.writeUInt32LE(16,16); b.writeUInt16LE(1,20); b.writeUInt16LE(1,22)
  b.writeUInt32LE(rate,24); b.writeUInt32LE(rate*2,28)
  b.writeUInt16LE(2,32); b.writeUInt16LE(16,34)
  b.write('data',36); b.writeUInt32LE(count*2,40)
  const samples = Array.from({length:count}, (_,i) => {
    const t=i/rate
    return Math.tanh(fn(t)*1.6)*fade(t,duration,.0005,.003)
  })
  const rms=Math.sqrt(samples.reduce((s,n)=>s+n*n,0)/count)
  const gain = Math.min(level/rms,.84/Math.max(...samples.map(Math.abs)))
  samples.forEach((v,i)=>b.writeInt16LE(Math.round(32767*v*gain),44+2*i))
  fs.writeFileSync('public/'+name+'.wav',b)
  console.log(name,duration,20*Math.log10(gain*rms))
}
const mid = band(1480,2.1), edge = band(3380,1.3), low = band(670,.97)
const click = t => t<0 ? 0 : (sin(2*pi*612*t)+.64*sin(2*pi*1490*t)+noise()*.27)*Math.exp(-t*325)
write('abrir',.073,.143,t=>{
  const n=noise()
  return .47*click(t) + (.76*mid(n)+.32*edge(n)+.55*low(n))*Math.exp(-t*38)
    +contact(t-.003)*.17 + .14*click(t-.021)
})
write('cerrar',.193,.127,t=>{
  const n=noise(), air=.78*mid(n)+.16*edge(n)+.13*low(n)
  const envelope=fade(t-.022,.166,.007,.008)*(.74+.15*sin(t*58)+.08*sin(t*140))
  return .27*click(t)+contact(t)*.32 + envelope*air + .21*click(t-.183)
})
write('entrada',.226,.112,t=>{
  const phase=2*pi*(630*t+212*t*t+60*Math.log(1+Math.exp((t-.05)*42))/7)
  return .18*click(t) + .025*mid(noise())*Math.exp(-t*17)
    + (.28*sin(phase)+.045*sin(2*phase))*fade(t,.224,.011,.113)*Math.exp(-t*6)
})
