import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";

const STEPS = [
  { msg: "Authenticating credentials…",   pct: 20  },
  { msg: "Connecting to threat database…", pct: 40  },
  { msg: "Loading ML detection model…",    pct: 60  },
  { msg: "Calibrating RF classifier…",     pct: 80  },
  { msg: "System ready. Launching…",       pct: 100 },
];

export default function Loading() {
  const canvasRef = useRef();
  const navigate  = useNavigate();
  const [step,    setStep]    = useState(0);
  const [pct,     setPct]     = useState(0);
  const [done,    setDone]    = useState(false);

  /* Step ticker */
  useEffect(() => {
    let i = 0;
    const tick = () => {
      if (i >= STEPS.length) { setDone(true); setTimeout(() => navigate("/dashboard"), 600); return; }
      setStep(i);
      const target = STEPS[i].pct;
      let current  = i === 0 ? 0 : STEPS[i-1].pct;
      const interval = setInterval(() => {
        current += 1;
        setPct(current);
        if (current >= target) { clearInterval(interval); i++; setTimeout(tick, 320); }
      }, 18);
    };
    tick();
  }, [navigate]);

  /* Radar canvas */
  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx    = canvas.getContext("2d");
    let W = canvas.width  = window.innerWidth;
    let H = canvas.height = window.innerHeight;
    let angle = 0, blips = [], raf;

    const onResize = () => { W = canvas.width = window.innerWidth; H = canvas.height = window.innerHeight; };
    window.addEventListener("resize", onResize);

    function draw() {
      const cx = W/2, cy = H/2;
      const R  = Math.min(W,H) * 0.38;
      ctx.fillStyle = "#060610";
      ctx.fillRect(0,0,W,H);

      // Grid lines
      ctx.strokeStyle="rgba(255,30,30,0.05)"; ctx.lineWidth=1;
      for(let x=0;x<W;x+=40){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,H);ctx.stroke();}
      for(let y=0;y<H;y+=40){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(W,y);ctx.stroke();}

      // Rings
      [0.3,0.55,0.8,1.0].forEach(f => {
        ctx.beginPath(); ctx.arc(cx,cy,R*f,0,Math.PI*2);
        ctx.strokeStyle=`rgba(255,30,30,${0.06+f*0.08})`; ctx.lineWidth=1.5; ctx.stroke();
      });

      // Cross
      ctx.strokeStyle="rgba(255,30,30,0.12)"; ctx.lineWidth=1;
      ctx.beginPath(); ctx.moveTo(cx-R*1.2,cy); ctx.lineTo(cx+R*1.2,cy); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx,cy-R*1.2); ctx.lineTo(cx,cy+R*1.2); ctx.stroke();

      // Sweep trail
      for(let i=0;i<80;i++){
        const a=angle-(i/80)*1.8;
        ctx.beginPath(); ctx.moveTo(cx,cy); ctx.arc(cx,cy,R,a,a+0.025); ctx.closePath();
        ctx.fillStyle=`rgba(255,20,20,${(1-i/80)*0.25})`; ctx.fill();
      }
      ctx.beginPath(); ctx.moveTo(cx,cy); ctx.lineTo(cx+Math.cos(angle)*R,cy+Math.sin(angle)*R);
      ctx.strokeStyle="rgba(255,60,60,0.8)"; ctx.lineWidth=2; ctx.stroke();

      // Center
      ctx.beginPath(); ctx.arc(cx,cy,5,0,Math.PI*2);
      ctx.fillStyle="#ff2222"; ctx.shadowColor="#ff0000"; ctx.shadowBlur=20; ctx.fill(); ctx.shadowBlur=0;

      // Blips
      blips = blips.filter(b => {
        b.life -= 0.008; if(b.life<=0) return false;
        ctx.beginPath(); ctx.arc(b.x,b.y,b.threat?5:3,0,Math.PI*2);
        ctx.fillStyle=b.threat?`rgba(255,30,30,${b.life})`:`rgba(150,220,255,${b.life*0.9})`;
        ctx.shadowColor=b.threat?"#ff0000":"#88ccff"; ctx.shadowBlur=14*b.life;
        ctx.fill(); ctx.shadowBlur=0; return true;
      });
      angle=(angle+0.018)%(Math.PI*2);
      if(Math.random()<0.08){
        const r=20+Math.random()*R*0.95;
        const a=angle+(Math.random()*0.15-0.075);
        blips.push({x:cx+Math.cos(a)*r,y:cy+Math.sin(a)*r,life:1.0,threat:Math.random()<0.3});
      }
      raf = requestAnimationFrame(draw);
    }
    draw();
    return () => { window.removeEventListener("resize",onResize); cancelAnimationFrame(raf); };
  }, []);

  return (
    <div style={S.page}>
      <canvas ref={canvasRef} style={S.canvas}/>
      <div style={S.center}>
        {/* Pulsing logo */}
        <div style={{...S.logoRing, animation:"pulse 2s ease-in-out infinite"}}>
          <div style={S.logoInner}>
            <span style={{fontSize:"2.8rem"}}>🔗</span>
          </div>
        </div>

        <h1 style={S.title}>URL Shield</h1>
        <p style={S.sub}>Malicious URL Detection System</p>

        {/* Progress bar */}
        <div style={S.barWrap}>
          <div style={{...S.barFill, width:`${pct}%`}}/>
          <div style={{...S.barGlow, width:`${pct}%`}}/>
        </div>

        <div style={S.stepMsg}>
          {STEPS[step]?.msg}
        </div>

        <div style={S.pctText}>{pct}%</div>

        {/* Scanlines text */}
        <div style={S.scanlines}>
          {["THREAT DATABASE: ONLINE","ML MODEL: LOADED","RF CLASSIFIER: READY","KNN DEFENSE: ACTIVE"].map((t,i) => (
            <div key={i} style={{...S.scanLine, opacity: pct >= (i+1)*20 ? 1 : 0.15, transition:"opacity 0.5s" }}>
              <span style={{ color: pct >= (i+1)*20 ? "#22ff66" : "#444" }}>■</span> {t}
            </div>
          ))}
        </div>
      </div>

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Share+Tech+Mono&display=swap');
        @keyframes pulse {
          0%,100% { box-shadow: 0 0 0 0 rgba(255,0,0,0.4), 0 0 30px rgba(255,0,0,0.3); }
          50%      { box-shadow: 0 0 0 16px rgba(255,0,0,0), 0 0 50px rgba(255,0,0,0.5); }
        }
        @keyframes blink { 0%,100%{opacity:1} 50%{opacity:0} }
      `}</style>
    </div>
  );
}

const S = {
  page    : { position:"relative", display:"flex", justifyContent:"center", alignItems:"center", minHeight:"100vh", background:"#060610", fontFamily:"'Share Tech Mono', monospace" },
  canvas  : { position:"fixed", top:0, left:0, zIndex:0, opacity:0.5 },
  center  : { position:"relative", zIndex:2, textAlign:"center", width:380, maxWidth:"90vw" },
  logoRing: { width:90, height:90, borderRadius:"50%", border:"2px solid #cc0000", display:"flex", justifyContent:"center", alignItems:"center", margin:"0 auto 20px", background:"rgba(204,0,0,0.08)" },
  logoInner:{ display:"flex", justifyContent:"center", alignItems:"center" },
  title   : { color:"#ff2222", fontSize:"1.8rem", letterSpacing:3, margin:"0 0 6px", fontWeight:"normal" },
  sub     : { color:"#555", fontSize:"0.75rem", letterSpacing:2, marginBottom:32 },
  barWrap : { position:"relative", height:4, background:"#0c0c1a", borderRadius:2, margin:"0 0 14px", overflow:"hidden" },
  barFill : { position:"absolute", top:0, left:0, height:"100%", background:"#cc0000", borderRadius:2, transition:"width 0.1s linear" },
  barGlow : { position:"absolute", top:-2, left:0, height:8, background:"rgba(255,0,0,0.3)", borderRadius:4, filter:"blur(4px)", transition:"width 0.1s linear" },
  stepMsg : { color:"#888", fontSize:"0.78rem", letterSpacing:1, marginBottom:6, minHeight:18 },
  pctText : { color:"#cc0000", fontSize:"1.4rem", letterSpacing:2, marginBottom:28 },
  scanlines:{ textAlign:"left", background:"rgba(0,0,0,0.4)", border:"1px solid #1a1a2e", borderRadius:6, padding:"10px 14px", display:"flex", flexDirection:"column", gap:5 },
  scanLine : { fontSize:"0.68rem", color:"#555", letterSpacing:1, display:"flex", alignItems:"center", gap:8, transition:"opacity 0.5s" },
};
