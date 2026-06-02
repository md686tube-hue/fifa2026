import { useState, useEffect, useCallback, useRef } from "react";

/* ══════════════════════════════════════════════════════════
   CONFIG  —  put your football-data.org key in .env.local
   VITE_FD_API_KEY=your_key_here
══════════════════════════════════════════════════════════ */
const FD_KEY  = import.meta.env.VITE_FD_API_KEY || "";
const FD_BASE = "https://api.football-data.org/v4";

/* Free-tier competition codes */
const COMPETITIONS = [
  { code:"PL",   name:"প্রিমিয়ার লিগ",     flag:"🏴󠁧󠁢󠁥󠁮󠁧󠁿", accent:"#a855f7" },
  { code:"PD",   name:"লা লিগা",            flag:"🇪🇸", accent:"#ef4444" },
  { code:"SA",   name:"সিরি আ",             flag:"🇮🇹", accent:"#3b82f6" },
  { code:"BL1",  name:"বুন্দেসলিগা",        flag:"🇩🇪", accent:"#f97316" },
  { code:"FL1",  name:"লিগ ১",              flag:"🇫🇷", accent:"#60a5fa" },
  { code:"CL",   name:"চ্যাম্পিয়নস লিগ",   flag:"🇪🇺", accent:"#818cf8" },
  { code:"PPL",  name:"পর্তুগাল লিগ",       flag:"🇵🇹", accent:"#22c55e" },
  { code:"ELC",  name:"চ্যাম্পিয়নশিপ",     flag:"🏴󠁧󠁢󠁥󠁮󠁧󠁿", accent:"#fb923c" },
  { code:"WC",   name:"বিশ্বকাপ ২০২৬",     flag:"🏆", accent:"#f59e0b" },
];

/* ── Bangladesh Time ── */
const toBD = (utcStr) => {
  if (!utcStr) return { time:"—", date:"—", full:"—" };
  // Parse as UTC then add exactly +6h offset
  const utcMs = Date.parse(utcStr);
  const bdMs  = utcMs + 6 * 3600 * 1000;
  const bd    = new Date(bdMs);
  const days   = ["রবি","সোম","মঙ্গল","বুধ","বৃহস্পতি","শুক্র","শনি"];
  const months = ["জানু","ফেব্রু","মার্চ","এপ্রিল","মে","জুন","জুলাই","আগস্ট","সেপ্টে","অক্টো","নভে","ডিসে"];
  const h = bd.getUTCHours(), m = bd.getUTCMinutes();
  const period = h<6?"রাত":h<12?"সকাল":h<15?"দুপুর":h<18?"বিকেল":h<21?"সন্ধ্যা":"রাত";
  return {
    time : `${period} ${h%12||12}:${String(m).padStart(2,"0")}`,
    date : `${bd.getUTCDate()} ${months[bd.getUTCMonth()]}, ${days[bd.getUTCDay()]}`,
    full : `${bd.getUTCDate()} ${months[bd.getUTCMonth()]} — ${period} ${h%12||12}:${String(m).padStart(2,"0")}`,
  };
};

const bn = n => String(n ?? "").replace(/[0-9]/g, d => "০১২৩৪৫৬৭৮৯"[d]);

/* ── Status labels ── */
const STATUS_LABEL = {
  SCHEDULED   : { label:"আসন্ন",    color:"#0ea5e9"  },
  TIMED       : { label:"আসন্ন",    color:"#0ea5e9"  },
  IN_PLAY     : { label:"লাইভ",     color:"#ef4444"  },
  PAUSED      : { label:"বিরতি",    color:"#f59e0b"  },
  FINISHED    : { label:"শেষ",      color:"#10b981"  },
  POSTPONED   : { label:"স্থগিত",   color:"#94a3b8"  },
  CANCELLED   : { label:"বাতিল",    color:"#ef4444"  },
  SUSPENDED   : { label:"স্থগিত",   color:"#94a3b8"  },
};

const GOAL_TYPE = {
  REGULAR    : "⚽ সাধারণ গোল",
  PENALTY    : "🎯 পেনাল্টি গোল",
  OWN        : "😬 আত্মঘাতী গোল",
  FREE_KICK  : "🌀 ফ্রি-কিক গোল",
};

const CARD_TYPE = {
  YELLOW          : { icon:"🟨", label:"হলুদ কার্ড" },
  YELLOW_RED      : { icon:"🟧", label:"দ্বিতীয় হলুদ / লাল" },
  RED             : { icon:"🟥", label:"লাল কার্ড" },
};

/* ══════════════════════════════════════════════════════════
   GLOBAL CSS
══════════════════════════════════════════════════════════ */
const CSS = `
  @import url('https://fonts.googleapis.com/css2?family=Noto+Sans+Bengali:wght@400;600;700;800;900&family=Bebas+Neue&family=Orbitron:wght@700;900&display=swap');
  *,*::before,*::after{box-sizing:border-box;margin:0;padding:0}
  html{scroll-behavior:smooth}
  body{background:#020810;overscroll-behavior:none}
  ::-webkit-scrollbar{width:4px;height:4px}
  ::-webkit-scrollbar-track{background:#060d1f}
  ::-webkit-scrollbar-thumb{background:linear-gradient(#f59e0b,#ef4444);border-radius:4px}
  .ns::-webkit-scrollbar{display:none}
  @keyframes pulse{0%,100%{opacity:1}50%{opacity:0.4}}
  @keyframes float{0%,100%{transform:translateY(0)}50%{transform:translateY(-8px)}}
  @keyframes fadeUp{from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:translateY(0)}}
  @keyframes spin{to{transform:rotate(360deg)}}
  @keyframes lb{0%,100%{border-color:#ef444455}50%{border-color:#ef4444dd}}
  @keyframes slideIn{from{opacity:0;transform:translateY(-6px)}to{opacity:1;transform:translateY(0)}}
  @keyframes zoomIn{from{opacity:0;transform:scale(0.95)}to{opacity:1;transform:scale(1)}}
  button{cursor:pointer;font-family:inherit;border:none;background:none}
`;

/* ══════════════════════════════════════════════════════════
   FIFA 2026 LOGO
══════════════════════════════════════════════════════════ */
function FifaLogo({ size = 72 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 200 220" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="lg1" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#fbbf24"/><stop offset="100%" stopColor="#d97706"/>
        </linearGradient>
        <linearGradient id="lg2" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#1d4ed8"/><stop offset="100%" stopColor="#1e3a8a"/>
        </linearGradient>
        <filter id="gf"><feGaussianBlur stdDeviation="3" result="b"/><feComposite in="SourceGraphic" in2="b" operator="over"/></filter>
      </defs>
      <text x="100" y="26" textAnchor="middle" fontSize="22" fontWeight="900" fontFamily="Bebas Neue,sans-serif" fill="url(#lg1)" letterSpacing="5">FIFA</text>
      <path d="M55 45 A45 45 0 0 1 145 45" stroke="url(#lg1)" strokeWidth="2.5" fill="none"/>
      <path d="M62 55 Q50 95 62 128 Q78 152 100 155 Q122 152 138 128 Q150 95 138 55 Z" fill="url(#lg1)" filter="url(#gf)"/>
      <path d="M78 63 Q73 92 79 116" stroke="rgba(255,255,255,0.35)" strokeWidth="3" fill="none" strokeLinecap="round"/>
      <path d="M62 72 Q36 75 38 103 Q40 124 62 118" stroke="url(#lg1)" strokeWidth="9" fill="none" strokeLinecap="round"/>
      <path d="M138 72 Q164 75 162 103 Q160 124 138 118" stroke="url(#lg1)" strokeWidth="9" fill="none" strokeLinecap="round"/>
      <text x="100" y="115" textAnchor="middle" fontSize="16" fill="url(#lg2)">★ ★ ★</text>
      <rect x="78" y="155" width="44" height="20" rx="4" fill="url(#lg1)"/>
      <rect x="70" y="171" width="60" height="9" rx="3" fill="#d97706"/>
      <text x="100" y="204" textAnchor="middle" fontSize="18" fontWeight="900" fontFamily="Orbitron,monospace" fill="url(#lg1)" letterSpacing="3">2026</text>
    </svg>
  );
}

/* ══════════════════════════════════════════════════════════
   API HOOK  — fetches today's matches for a competition
══════════════════════════════════════════════════════════ */
function useMatches(compCode) {
  const [matches,   setMatches]   = useState([]);
  const [loading,   setLoading]   = useState(false);
  const [error,     setError]     = useState(null);
  const [lastFetch, setLastFetch] = useState(null);
  const timerRef = useRef(null);

  const fetchMatches = useCallback(async () => {
    if (!compCode) return;
    setLoading(true); setError(null);
    try {
      const today = new Date();
      const yyyy  = today.getUTCFullYear();
      const mm    = String(today.getUTCMonth()+1).padStart(2,"0");
      const dd    = String(today.getUTCDate()).padStart(2,"0");
      const dateFrom = `${yyyy}-${mm}-${dd}`;
      // fetch today + tomorrow
      const tom = new Date(today.getTime() + 86400000);
      const ty  = tom.getUTCFullYear();
      const tm  = String(tom.getUTCMonth()+1).padStart(2,"0");
      const td  = String(tom.getUTCDate()).padStart(2,"0");
      const dateTo = `${ty}-${tm}-${td}`;

      const url = `${FD_BASE}/competitions/${compCode}/matches?dateFrom=${dateFrom}&dateTo=${dateTo}`;
      const res = await fetch(url, { headers:{ "X-Auth-Token": FD_KEY } });
      if (!res.ok) {
        const err = await res.json().catch(()=>({}));
        throw new Error(err.message || `HTTP ${res.status}`);
      }
      const data = await res.json();
      setMatches(data.matches || []);
      setLastFetch(new Date());
    } catch(e) {
      setError(e.message);
    }
    setLoading(false);
  }, [compCode]);

  // fetch now + auto-refresh every 30s if any live match
  useEffect(() => {
    fetchMatches();
    // clear old timer
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = setInterval(fetchMatches, 30000);
    return () => clearInterval(timerRef.current);
  }, [fetchMatches]);

  return { matches, loading, error, lastFetch, refresh: fetchMatches };
}

/* ══════════════════════════════════════════════════════════
   MATCH DETAIL HOOK  — fetches full match with events
══════════════════════════════════════════════════════════ */
function useMatchDetail(matchId) {
  const [detail,  setDetail]  = useState(null);
  const [loading, setLoading] = useState(false);
  const [error,   setError]   = useState(null);
  const timerRef = useRef(null);

  const fetch_ = useCallback(async () => {
    if (!matchId) return;
    setLoading(true);
    try {
      const res = await fetch(`${FD_BASE}/matches/${matchId}`, {
        headers:{ "X-Auth-Token": FD_KEY }
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      setDetail(data);
      setError(null);
    } catch(e) {
      setError(e.message);
    }
    setLoading(false);
  }, [matchId]);

  useEffect(() => {
    setDetail(null);
    fetch_();
    if (timerRef.current) clearInterval(timerRef.current);
    // refresh live match every 20s
    timerRef.current = setInterval(fetch_, 20000);
    return () => clearInterval(timerRef.current);
  }, [fetch_]);

  return { detail, loading, error, refresh: fetch_ };
}

/* ══════════════════════════════════════════════════════════
   CHIPS & HELPERS
══════════════════════════════════════════════════════════ */
function Chip({ color, children, small }) {
  return (
    <span style={{background:color+"22",color,fontSize:small?9:10,padding:small?"1px 6px":"2px 9px",borderRadius:20,fontWeight:700,whiteSpace:"nowrap"}}>
      {children}
    </span>
  );
}

function Spinner() {
  return <div style={{width:32,height:32,border:"3px solid #1e3a5f",borderTop:"3px solid #f59e0b",borderRadius:"50%",animation:"spin 0.8s linear infinite",margin:"0 auto"}} />;
}

function StatusBadge({ status }) {
  const s = STATUS_LABEL[status] || { label:status, color:"#64748b" };
  const isLive = status === "IN_PLAY" || status === "PAUSED";
  return (
    <span style={{background:s.color+"22",color:s.color,fontSize:10,padding:"2px 9px",borderRadius:20,fontWeight:700,
      animation:isLive?"pulse 1.5s infinite":undefined}}>
      {isLive?"🔴 ":""}{s.label}
    </span>
  );
}

/* ══════════════════════════════════════════════════════════
   MATCH DETAIL MODAL
══════════════════════════════════════════════════════════ */
function MatchDetailModal({ matchId, onClose }) {
  const { detail, loading, error } = useMatchDetail(matchId);
  const isLive = detail && (detail.status === "IN_PLAY" || detail.status === "PAUSED");

  // Group goals by team
  const goals  = detail?.goals  || [];
  const cards  = detail?.bookings || [];
  const subs   = detail?.substitutions || [];

  const homeGoals = goals.filter(g => g.team?.id === detail?.homeTeam?.id);
  const awayGoals = goals.filter(g => g.team?.id === detail?.awayTeam?.id);

  const bd = toBD(detail?.utcDate);

  return (
    <div onClick={e => e.target===e.currentTarget && onClose()}
      style={{position:"fixed",inset:0,background:"rgba(0,0,0,0.92)",zIndex:999,display:"flex",alignItems:"center",justifyContent:"center",padding:16}}>
      <div style={{background:"#0d1b3e",border:"1px solid #1e3a5f",borderRadius:20,width:"100%",maxWidth:520,
        maxHeight:"92vh",overflowY:"auto",animation:"zoomIn 0.22s ease"}}>

        {/* ─── Loading ─── */}
        {loading && !detail && (
          <div style={{padding:48,textAlign:"center"}}>
            <Spinner/>
            <div style={{color:"#60a5fa",fontSize:13,marginTop:12}}>তথ্য লোড হচ্ছে...</div>
          </div>
        )}

        {/* ─── Error ─── */}
        {error && (
          <div style={{padding:32,textAlign:"center"}}>
            <div style={{fontSize:32,marginBottom:8}}>⚠️</div>
            <div style={{color:"#ef4444",fontSize:13}}>{error}</div>
            <button onClick={onClose} style={{marginTop:16,color:"#60a5fa",fontSize:13}}>বন্ধ করুন</button>
          </div>
        )}

        {detail && (
          <>
            {/* ─── Header ─── */}
            <div style={{background:"linear-gradient(135deg,#0a1628,#1e3a5f)",padding:"20px 20px 16px",borderRadius:"20px 20px 0 0",borderBottom:"1px solid #1e3a5f",position:"sticky",top:0,zIndex:10}}>
              <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",marginBottom:10}}>
                <div style={{display:"flex",gap:6,flexWrap:"wrap"}}>
                  <StatusBadge status={detail.status}/>
                  {detail.competition?.name && <Chip color="#3b82f6">{detail.competition.name}</Chip>}
                  {isLive && detail.minute && <Chip color="#ef4444">{bn(detail.minute)}'</Chip>}
                </div>
                <button onClick={onClose} style={{background:"#1e3a5f",color:"#94a3b8",width:30,height:30,borderRadius:"50%",fontSize:16,display:"flex",alignItems:"center",justifyContent:"center"}}>✕</button>
              </div>

              {/* Teams & Score */}
              <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:10}}>
                {/* Home */}
                <div style={{flex:1,textAlign:"center"}}>
                  {detail.homeTeam?.crest && <img src={detail.homeTeam.crest} alt="" style={{width:44,height:44,objectFit:"contain",marginBottom:6}} onError={e=>e.target.style.display="none"}/>}
                  <div style={{color:"#e2e8f0",fontWeight:700,fontSize:13,lineHeight:1.3}}>{detail.homeTeam?.shortName || detail.homeTeam?.name}</div>
                </div>

                {/* Score */}
                <div style={{textAlign:"center",minWidth:90}}>
                  {(detail.status==="FINISHED"||detail.status==="IN_PLAY"||detail.status==="PAUSED") ? (
                    <>
                      <div style={{fontSize:34,fontWeight:900,color:"#f59e0b",fontFamily:"Orbitron,monospace",lineHeight:1}}>
                        {detail.score?.fullTime?.home ?? detail.score?.halfTime?.home ?? 0} — {detail.score?.fullTime?.away ?? detail.score?.halfTime?.away ?? 0}
                      </div>
                      {detail.score?.halfTime?.home != null && detail.status==="FINISHED" && (
                        <div style={{color:"#475569",fontSize:11,marginTop:4}}>
                          হাফটাইম: {detail.score.halfTime.home}–{detail.score.halfTime.away}
                        </div>
                      )}
                      {detail.score?.penalties?.home != null && (
                        <div style={{color:"#f59e0b",fontSize:11,fontWeight:700,marginTop:2}}>
                          পেনাল্টি: {detail.score.penalties.home}–{detail.score.penalties.away}
                        </div>
                      )}
                    </>
                  ) : (
                    <>
                      <div style={{fontSize:13,color:"#334155",fontWeight:700}}>VS</div>
                      <div style={{color:"#f59e0b",fontSize:11,marginTop:4,fontWeight:600}}>{bd.time}</div>
                      <div style={{color:"#64748b",fontSize:10}}>{bd.date}</div>
                    </>
                  )}
                </div>

                {/* Away */}
                <div style={{flex:1,textAlign:"center"}}>
                  {detail.awayTeam?.crest && <img src={detail.awayTeam.crest} alt="" style={{width:44,height:44,objectFit:"contain",marginBottom:6}} onError={e=>e.target.style.display="none"}/>}
                  <div style={{color:"#e2e8f0",fontWeight:700,fontSize:13,lineHeight:1.3}}>{detail.awayTeam?.shortName || detail.awayTeam?.name}</div>
                </div>
              </div>

              {detail.venue && <div style={{textAlign:"center",color:"#475569",fontSize:11}}>📍 {detail.venue}</div>}
              {detail.attendance && <div style={{textAlign:"center",color:"#475569",fontSize:11,marginTop:2}}>👥 {Number(detail.attendance).toLocaleString()} দর্শক</div>}
            </div>

            {/* ─── Body ─── */}
            <div style={{padding:"16px 18px"}}>

              {/* GOALS */}
              {goals.length > 0 && (
                <Section title="⚽ গোল">
                  <div style={{display:"grid",gridTemplateColumns:"1fr 20px 1fr",gap:6}}>
                    {/* Home goals */}
                    <div>
                      {homeGoals.map((g,i) => (
                        <GoalRow key={i} goal={g} side="home"/>
                      ))}
                      {homeGoals.length===0 && <div style={{color:"#334155",fontSize:12,padding:4}}>—</div>}
                    </div>
                    <div style={{background:"#1e3a5f",width:1,margin:"0 auto"}}/>
                    {/* Away goals */}
                    <div>
                      {awayGoals.map((g,i) => (
                        <GoalRow key={i} goal={g} side="away"/>
                      ))}
                      {awayGoals.length===0 && <div style={{color:"#334155",fontSize:12,padding:4,textAlign:"right"}}>—</div>}
                    </div>
                  </div>
                </Section>
              )}

              {/* CARDS */}
              {cards.length > 0 && (
                <Section title="🟨🟥 কার্ড">
                  {cards.map((c,i) => {
                    const ct = CARD_TYPE[c.card] || { icon:"🟨", label:c.card };
                    const isHome = c.homeTeam;
                    return (
                      <div key={i} style={{display:"flex",alignItems:"center",gap:8,padding:"6px 0",borderBottom:i<cards.length-1?"1px solid #0a1628":"none"}}>
                        <span style={{fontSize:18}}>{ct.icon}</span>
                        <div style={{flex:1}}>
                          <div style={{color:"#e2e8f0",fontSize:13,fontWeight:600}}>{c.playerName || c.player?.name || "?"}</div>
                          <div style={{color:"#64748b",fontSize:11}}>{ct.label} · {bn(c.minute)}'</div>
                        </div>
                        <div style={{fontSize:11,color:"#475569",textAlign:"right"}}>
                          {isHome
                            ? (detail.homeTeam?.shortName || detail.homeTeam?.name)
                            : (detail.awayTeam?.shortName || detail.awayTeam?.name)
                          }
                        </div>
                      </div>
                    );
                  })}
                </Section>
              )}

              {/* SUBSTITUTIONS */}
              {subs.length > 0 && (
                <Section title="🔄 খেলোয়াড় পরিবর্তন">
                  {subs.map((s,i) => (
                    <div key={i} style={{display:"flex",alignItems:"center",gap:8,padding:"6px 0",borderBottom:i<subs.length-1?"1px solid #0a1628":"none"}}>
                      <div>
                        <div style={{color:"#4ade80",fontSize:11}}>▲ {s.playerIn?.name || "?"}</div>
                        <div style={{color:"#f87171",fontSize:11}}>▼ {s.playerOut?.name || "?"}</div>
                      </div>
                      <div style={{marginLeft:"auto",color:"#64748b",fontSize:11}}>{bn(s.minute)}'</div>
                    </div>
                  ))}
                </Section>
              )}

              {/* LINEUPS */}
              {detail.homeTeam?.lineup?.length > 0 && (
                <Section title="📋 লাইনআপ">
                  <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:12}}>
                    {/* Home lineup */}
                    <div>
                      <div style={{color:"#60a5fa",fontWeight:700,fontSize:12,marginBottom:8}}>{detail.homeTeam.shortName}</div>
                      {detail.homeTeam.formation && <div style={{color:"#475569",fontSize:11,marginBottom:6}}>গঠন: {detail.homeTeam.formation}</div>}
                      {detail.homeTeam.lineup.map((p,i) => (
                        <div key={i} style={{display:"flex",gap:6,padding:"4px 0",borderBottom:"1px solid #0a1628"}}>
                          <span style={{color:"#475569",fontSize:11,minWidth:20}}>{p.shirtNumber}</span>
                          <span style={{color:"#e2e8f0",fontSize:12}}>{p.name}</span>
                          <span style={{color:"#64748b",fontSize:10,marginLeft:"auto"}}>{translatePos(p.position)}</span>
                        </div>
                      ))}
                    </div>
                    {/* Away lineup */}
                    <div>
                      <div style={{color:"#f97316",fontWeight:700,fontSize:12,marginBottom:8}}>{detail.awayTeam.shortName}</div>
                      {detail.awayTeam.formation && <div style={{color:"#475569",fontSize:11,marginBottom:6}}>গঠন: {detail.awayTeam.formation}</div>}
                      {detail.awayTeam?.lineup?.map((p,i) => (
                        <div key={i} style={{display:"flex",gap:6,padding:"4px 0",borderBottom:"1px solid #0a1628"}}>
                          <span style={{color:"#475569",fontSize:11,minWidth:20}}>{p.shirtNumber}</span>
                          <span style={{color:"#e2e8f0",fontSize:12}}>{p.name}</span>
                          <span style={{color:"#64748b",fontSize:10,marginLeft:"auto"}}>{translatePos(p.position)}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </Section>
              )}

              {/* Referee */}
              {detail.referees?.length > 0 && (
                <div style={{marginTop:12,color:"#475569",fontSize:11,textAlign:"center"}}>
                  🧑‍⚖️ রেফারি: {detail.referees[0].name} ({detail.referees[0].nationality})
                </div>
              )}

              {/* No events yet */}
              {goals.length===0 && cards.length===0 && subs.length===0 && (detail.status==="IN_PLAY"||detail.status==="PAUSED") && (
                <div style={{textAlign:"center",padding:"20px 0",color:"#334155"}}>
                  <div style={{fontSize:36,marginBottom:8,animation:"pulse 2s infinite"}}>⚽</div>
                  <div style={{fontSize:13}}>খেলা চলছে — ইভেন্ট আসামাত্র দেখা যাবে</div>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function Section({ title, children }) {
  return (
    <div style={{marginBottom:16}}>
      <div style={{color:"#f59e0b",fontWeight:700,fontSize:12,marginBottom:8}}>{title}</div>
      <div style={{background:"#060d1f",borderRadius:12,padding:"10px 12px",border:"1px solid #1e3a5f"}}>
        {children}
      </div>
    </div>
  );
}

function GoalRow({ goal, side }) {
  const type = GOAL_TYPE[goal.type] || "⚽";
  const scorer  = goal.scorer?.name  || "?";
  const assist  = goal.assist?.name;
  const minute  = goal.minute;
  const score   = goal.score;
  const right = side === "away";
  return (
    <div style={{display:"flex",flexDirection:"column",alignItems:right?"flex-end":"flex-start",padding:"5px 4px",borderBottom:"1px solid #0a1628"}}>
      <div style={{display:"flex",alignItems:"center",gap:5,flexDirection:right?"row-reverse":"row"}}>
        <span style={{fontSize:14}}>{type.split(" ")[0]}</span>
        <span style={{color:"#e2e8f0",fontSize:13,fontWeight:700}}>{scorer}</span>
        <span style={{color:"#f59e0b",fontSize:11,fontWeight:700}}>{bn(minute)}'</span>
        {score && <span style={{color:"#475569",fontSize:10}}>({score.home}-{score.away})</span>}
      </div>
      {goal.type!=="REGULAR" && (
        <div style={{fontSize:10,color:goal.type==="OWN"?"#f87171":"#818cf8",marginTop:2,textAlign:right?"right":"left"}}>
          {GOAL_TYPE[goal.type]?.split(" ").slice(1).join(" ")}
        </div>
      )}
      {assist && (
        <div style={{fontSize:10,color:"#64748b",marginTop:1,textAlign:right?"right":"left"}}>
          🅰️ {assist}
        </div>
      )}
    </div>
  );
}

function translatePos(pos) {
  const m = { Goalkeeper:"GK", Defender:"DF", Midfielder:"MF", Attacker:"FW" };
  return m[pos] || pos || "";
}

/* ══════════════════════════════════════════════════════════
   MATCH CARD  (list item)
══════════════════════════════════════════════════════════ */
function MatchCard({ match, onClick }) {
  const bd    = toBD(match.utcDate);
  const isLive = match.status === "IN_PLAY" || match.status === "PAUSED";
  const isDone = match.status === "FINISHED";
  const scoreH = match.score?.fullTime?.home ?? match.score?.halfTime?.home;
  const scoreA = match.score?.fullTime?.away ?? match.score?.halfTime?.away;
  const hasScore = scoreH != null;

  return (
    <div onClick={onClick}
      style={{background:isLive?"linear-gradient(135deg,#1a0505,#0f1e35)":"#0f1e35",
        border:`${isLive?"2":"1"}px solid ${isLive?"#ef4444":"#1e3a5f"}`,
        borderRadius:14,padding:"12px 14px",marginBottom:8,cursor:"pointer",
        transition:"all 0.15s",animation:isLive?"lb 2s infinite":undefined}}>

      {/* Top row */}
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:9,flexWrap:"wrap",gap:4}}>
        <div style={{display:"flex",gap:6,flexWrap:"wrap",alignItems:"center"}}>
          <StatusBadge status={match.status}/>
          {isLive && match.minute && <Chip color="#ef4444">{bn(match.minute)}'</Chip>}
          {match.stage && match.stage!=="REGULAR_SEASON" && (
            <Chip color="#64748b" small>{stageLabel(match.stage)}</Chip>
          )}
        </div>
        <div style={{textAlign:"right"}}>
          <div style={{color:"#60a5fa",fontSize:11,fontWeight:600}}>{bd.date}</div>
          <div style={{color:"#f59e0b",fontSize:12,fontWeight:700}}>{bd.time} BST</div>
        </div>
      </div>

      {/* Teams & Score */}
      <div style={{display:"flex",alignItems:"center",gap:8}}>
        {/* Home */}
        <div style={{display:"flex",alignItems:"center",gap:8,flex:1}}>
          {match.homeTeam?.crest && (
            <img src={match.homeTeam.crest} alt="" style={{width:28,height:28,objectFit:"contain",flexShrink:0}} onError={e=>e.target.style.display="none"}/>
          )}
          <span style={{fontSize:13,fontWeight:700,color:"#e2e8f0",lineHeight:1.3}}>{match.homeTeam?.shortName||match.homeTeam?.name}</span>
        </div>

        {/* Score */}
        <div style={{textAlign:"center",minWidth:72,flexShrink:0}}>
          {hasScore
            ? <span style={{fontSize:22,fontWeight:900,color:"#f59e0b",fontFamily:"Orbitron,monospace"}}>{scoreH}–{scoreA}</span>
            : <span style={{fontSize:12,color:"#334155",fontWeight:700}}>VS</span>
          }
        </div>

        {/* Away */}
        <div style={{display:"flex",alignItems:"center",gap:8,flex:1,justifyContent:"flex-end"}}>
          <span style={{fontSize:13,fontWeight:700,color:"#e2e8f0",lineHeight:1.3,textAlign:"right"}}>{match.awayTeam?.shortName||match.awayTeam?.name}</span>
          {match.awayTeam?.crest && (
            <img src={match.awayTeam.crest} alt="" style={{width:28,height:28,objectFit:"contain",flexShrink:0}} onError={e=>e.target.style.display="none"}/>
          )}
        </div>
      </div>

      {/* Goals preview */}
      {isDone && match.goals?.length > 0 && (
        <div style={{marginTop:8,paddingTop:8,borderTop:"1px solid #1e3a5f",display:"flex",flexWrap:"wrap",gap:4}}>
          {match.goals.slice(0,6).map((g,i) => (
            <span key={i} style={{fontSize:11,background:"#0a1628",border:"1px solid #1e3a5f",padding:"2px 8px",borderRadius:20,color:g.type==="OWN"?"#f87171":"#f59e0b"}}>
              {g.type==="OWN"?"😬":"⚽"} {g.scorer?.name?.split(" ").pop()} {bn(g.minute)}'
            </span>
          ))}
        </div>
      )}

      {/* Cards preview */}
      {(isDone||isLive) && match.bookings?.length > 0 && (
        <div style={{marginTop:6,display:"flex",flexWrap:"wrap",gap:4}}>
          {match.bookings.slice(0,4).map((c,i) => (
            <span key={i} style={{fontSize:11,color:c.card==="RED"?"#ef4444":"#f59e0b"}}>
              {CARD_TYPE[c.card]?.icon} {c.playerName?.split(" ").pop()} {bn(c.minute)}'
            </span>
          ))}
        </div>
      )}

      <div style={{marginTop:6,display:"flex",justifyContent:"space-between",alignItems:"center"}}>
        {match.venue ? <span style={{fontSize:10,color:"#334155"}}>📍 {match.venue}</span> : <span/>}
        <span style={{fontSize:11,color:"#3b82f6"}}>বিস্তারিত →</span>
      </div>
    </div>
  );
}

function stageLabel(s) {
  const m = {
    GROUP_STAGE:"গ্রুপ",LAST_16:"রাউন্ড ১৬",QUARTER_FINALS:"QF",
    SEMI_FINALS:"SF",FINAL:"ফাইনাল",ROUND_OF_32:"R32",
    PRELIMINARY_ROUND:"প্রাথমিক",PLAY_OFF_ROUND:"প্লে-অফ",
  };
  return m[s] || s;
}

/* ══════════════════════════════════════════════════════════
   LIVE LEAGUES PAGE
══════════════════════════════════════════════════════════ */
function LivePage() {
  const [selComp,    setSelComp]    = useState(COMPETITIONS[0]);
  const [detailId,   setDetailId]   = useState(null);
  const [filterTab,  setFilterTab]  = useState("সব");
  const { matches, loading, error, lastFetch, refresh } = useMatches(selComp.code);

  const live     = matches.filter(m => m.status==="IN_PLAY"||m.status==="PAUSED");
  const finished = matches.filter(m => m.status==="FINISHED");
  const upcoming = matches.filter(m => m.status==="SCHEDULED"||m.status==="TIMED");

  const tabs = [
    { id:"সব",   count: matches.length },
    { id:"লাইভ", count: live.length },
    { id:"শেষ",  count: finished.length },
    { id:"আসন্ন",count: upcoming.length },
  ];
  const filtered = filterTab==="সব" ? matches
    : filterTab==="লাইভ" ? live
    : filterTab==="শেষ"  ? finished
    : upcoming;

  return (
    <div style={{animation:"fadeUp 0.25s ease"}}>
      {detailId && <MatchDetailModal matchId={detailId} onClose={()=>setDetailId(null)}/>}

      {/* Competition tabs */}
      <div style={{overflowX:"auto",paddingBottom:6,marginBottom:14}} className="ns">
        <div style={{display:"flex",gap:7,width:"max-content"}}>
          {COMPETITIONS.map(c => (
            <button key={c.code} onClick={()=>{setSelComp(c);setFilterTab("সব");}}
              style={{background:selComp.code===c.code?`${c.accent}22`:"#0f1e35",
                border:`1px solid ${selComp.code===c.code?c.accent:"#1e3a5f"}`,
                borderRadius:12,padding:"8px 14px",display:"flex",flexDirection:"column",
                alignItems:"center",gap:3,color:selComp.code===c.code?c.accent:"#64748b",
                minWidth:70,transition:"all 0.2s"}}>
              <span style={{fontSize:20}}>{c.flag}</span>
              <span style={{fontSize:10,fontWeight:selComp.code===c.code?700:400,whiteSpace:"nowrap"}}>{c.name}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Header */}
      <div style={{background:"#0f1e35",border:`1px solid ${selComp.accent}44`,borderRadius:14,padding:"12px 16px",marginBottom:12}}>
        <div style={{display:"flex",alignItems:"center",gap:10,flexWrap:"wrap"}}>
          <span style={{fontSize:28}}>{selComp.flag}</span>
          <div style={{flex:1,minWidth:0}}>
            <div style={{fontSize:14,fontWeight:700,color:selComp.accent}}>{selComp.name}</div>
            <div style={{fontSize:11,color:"#475569"}}>
              {lastFetch ? `আপডেট: ${lastFetch.toLocaleTimeString("bn-BD")} · প্রতি ৩০ সে.` : "লোড হচ্ছে..."}
            </div>
          </div>
          <div style={{display:"flex",gap:8,alignItems:"center"}}>
            {live.length > 0 && (
              <span style={{background:"#ef4444",color:"#fff",fontSize:11,padding:"3px 10px",borderRadius:20,fontWeight:900,animation:"pulse 1.5s infinite"}}>
                🔴 {bn(live.length)} LIVE
              </span>
            )}
            <button onClick={refresh} disabled={loading}
              style={{background:"#1e3a5f",color:"#60a5fa",borderRadius:10,padding:"7px 14px",fontSize:12,opacity:loading?0.5:1,fontWeight:600}}>
              {loading?"...":"🔄"}
            </button>
          </div>
        </div>
      </div>

      {/* Filter tabs */}
      <div style={{display:"flex",gap:6,marginBottom:12,overflowX:"auto",paddingBottom:2}} className="ns">
        {tabs.map(t => (
          <button key={t.id} onClick={()=>setFilterTab(t.id)}
            style={{background:filterTab===t.id?"#f59e0b":"#0f1e35",color:filterTab===t.id?"#0a0f1e":"#94a3b8",
              border:"1px solid "+(filterTab===t.id?"#f59e0b":"#1e3a5f"),borderRadius:20,
              padding:"5px 14px",fontSize:12,fontWeight:filterTab===t.id?700:400,
              whiteSpace:"nowrap",transition:"all 0.2s"}}>
            {t.id} {t.count > 0 && `(${bn(t.count)})`}
          </button>
        ))}
      </div>

      {/* No API key */}
      {!FD_KEY && (
        <div style={{background:"#1a0a00",border:"1px solid #f59e0b44",borderRadius:14,padding:20,textAlign:"center",marginBottom:12}}>
          <div style={{fontSize:24,marginBottom:8}}>🔑</div>
          <div style={{color:"#f59e0b",fontWeight:700,fontSize:14,marginBottom:6}}>API Key প্রয়োজন</div>
          <div style={{color:"#94a3b8",fontSize:12,lineHeight:1.6}}>
            <b>football-data.org</b>-এ গিয়ে ফ্রি account করুন<br/>
            তারপর <b>.env.local</b> ফাইলে লিখুন:<br/>
            <code style={{background:"#060d1f",padding:"4px 8px",borderRadius:6,color:"#4ade80",fontSize:11}}>VITE_FD_API_KEY=your_key_here</code>
          </div>
        </div>
      )}

      {/* Loading */}
      {loading && matches.length===0 && (
        <div style={{textAlign:"center",padding:"50px 0"}}>
          <Spinner/>
          <div style={{color:"#60a5fa",fontSize:13,marginTop:14}}>ম্যাচ লোড হচ্ছে...</div>
        </div>
      )}

      {/* Error */}
      {error && !loading && (
        <div style={{background:"#1a0505",border:"1px solid #ef444444",borderRadius:12,padding:24,textAlign:"center"}}>
          <div style={{fontSize:28,marginBottom:8}}>⚠️</div>
          <div style={{color:"#ef4444",fontSize:13,marginBottom:12}}>{error}</div>
          <div style={{color:"#64748b",fontSize:11,marginBottom:14}}>
            API Key সঠিক আছে কিনা চেক করুন।<br/>
            football-data.org ফ্রি tier-এ rate limit আছে (১০/মিনিট)
          </div>
          <button onClick={refresh} style={{background:"#ef4444",color:"#fff",padding:"8px 20px",borderRadius:10,fontSize:13,fontWeight:700}}>আবার চেষ্টা</button>
        </div>
      )}

      {/* Match list */}
      {!loading && filtered.length === 0 && !error && FD_KEY && (
        <div style={{textAlign:"center",padding:"50px 20px",color:"#334155"}}>
          <div style={{fontSize:48,marginBottom:12}}>📭</div>
          <div style={{fontSize:14,marginBottom:4}}>আজকের জন্য কোনো ম্যাচ নেই</div>
          <div style={{fontSize:12}}>অন্য লিগ বেছে নিন বা কাল আবার চেক করুন</div>
        </div>
      )}

      {filtered.map(m => (
        <MatchCard key={m.id} match={m} onClick={()=>setDetailId(m.id)}/>
      ))}
    </div>
  );
}

/* ══════════════════════════════════════════════════════════
   WC 2026 FIXTURES DATA & SCHEDULE PAGE
══════════════════════════════════════════════════════════ */
const WC_FIXTURES = [
  {id:1,utcDate:"2026-06-11T14:00:00Z",t1:"মেক্সিকো",f1:"🇲🇽",t2:"দ. আফ্রিকা",f2:"🇿🇦",venue:"আজটেকা, মেক্সিকো সিটি",group:"গ্রুপ A"},
  {id:2,utcDate:"2026-06-11T18:00:00Z",t1:"কানাডা",f1:"🇨🇦",t2:"বসনিয়া",f2:"🇧🇦",venue:"BMO ফিল্ড, টরন্টো",group:"গ্রুপ B"},
  {id:3,utcDate:"2026-06-11T22:00:00Z",t1:"যুক্তরাষ্ট্র",f1:"🇺🇸",t2:"প্যারাগুয়ে",f2:"🇵🇾",venue:"SoFi Stadium, LA",group:"গ্রুপ D"},
  {id:4,utcDate:"2026-06-12T20:00:00Z",t1:"ব্রাজিল",f1:"🇧🇷",t2:"মরক্কো",f2:"🇲🇦",venue:"MetLife Stadium, NJ",group:"গ্রুপ C"},
  {id:5,utcDate:"2026-06-12T23:00:00Z",t1:"জার্মানি",f1:"🇩🇪",t2:"কুরাসাও",f2:"🇨🇼",venue:"AT&T Stadium, TX",group:"গ্রুপ E"},
  {id:6,utcDate:"2026-06-13T20:00:00Z",t1:"আর্জেন্টিনা",f1:"🇦🇷",t2:"আলজেরিয়া",f2:"🇩🇿",venue:"AT&T Stadium, TX",group:"গ্রুপ J"},
  {id:7,utcDate:"2026-06-13T23:00:00Z",t1:"স্পেন",f1:"🇪🇸",t2:"কেপ ভার্দে",f2:"🇨🇻",venue:"Rose Bowl, পাসাদেনা",group:"গ্রুপ H"},
  {id:8,utcDate:"2026-06-14T20:00:00Z",t1:"পর্তুগাল",f1:"🇵🇹",t2:"উজবেকিস্তান",f2:"🇺🇿",venue:"Levi's Stadium, SF",group:"গ্রুপ K"},
  {id:9,utcDate:"2026-06-14T23:00:00Z",t1:"ইংল্যান্ড",f1:"🏴󠁧󠁢󠁥󠁮󠁧󠁿",t2:"ক্রোয়েশিয়া",f2:"🇭🇷",venue:"AT&T Stadium, TX",group:"গ্রুপ L"},
  {id:10,utcDate:"2026-06-15T19:00:00Z",t1:"ফ্রান্স",f1:"🇫🇷",t2:"সেনেগাল",f2:"🇸🇳",venue:"MetLife Stadium",group:"গ্রুপ I"},
  {id:11,utcDate:"2026-06-15T22:00:00Z",t1:"নেদারল্যান্ডস",f1:"🇳🇱",t2:"জাপান",f2:"🇯🇵",venue:"Levi's Stadium, SF",group:"গ্রুপ F"},
  {id:12,utcDate:"2026-06-16T01:00:00Z",t1:"বেলজিয়াম",f1:"🇧🇪",t2:"মিশর",f2:"🇪🇬",venue:"Rose Bowl",group:"গ্রুপ G"},
  {id:13,utcDate:"2026-06-16T20:00:00Z",t1:"কোরিয়া",f1:"🇰🇷",t2:"চেকিয়া",f2:"🇨🇿",venue:"SoFi Stadium, LA",group:"গ্রুপ A"},
  {id:14,utcDate:"2026-06-16T23:00:00Z",t1:"সুইজারল্যান্ড",f1:"🇨🇭",t2:"কাতার",f2:"🇶🇦",venue:"BMO Field, Toronto",group:"গ্রুপ B"},
  {id:15,utcDate:"2026-06-17T20:00:00Z",t1:"স্কটল্যান্ড",f1:"🏴󠁧󠁢󠁳󠁣󠁴󠁿",t2:"হাইতি",f2:"🇭🇹",venue:"MetLife Stadium",group:"গ্রুপ C"},
  {id:16,utcDate:"2026-06-17T23:00:00Z",t1:"অস্ট্রেলিয়া",f1:"🇦🇺",t2:"তুর্কিয়ে",f2:"🇹🇷",venue:"AT&T Stadium",group:"গ্রুপ D"},
  {id:17,utcDate:"2026-06-18T20:00:00Z",t1:"কোত দিভোয়ার",f1:"🇨🇮",t2:"ইকুয়েডর",f2:"🇪🇨",venue:"Rose Bowl",group:"গ্রুপ E"},
  {id:18,utcDate:"2026-06-18T23:00:00Z",t1:"তিউনিসিয়া",f1:"🇹🇳",t2:"সুইডেন",f2:"🇸🇪",venue:"Levi's Stadium",group:"গ্রুপ F"},
  {id:68,utcDate:"2026-07-19T22:00:00Z",t1:"ফাইনাল ১",f1:"🏆",t2:"ফাইনাল ২",f2:"🏆",venue:"MetLife Stadium, NJ",group:"ফাইনাল"},
];

// pos: GK=গোলরক্ষক, DF=রক্ষণ, MF=মিডফিল্ড, FW=আক্রমণ
const mkSquad=(gk,df,mf,fw)=>[
  ...gk.map(([n,c])=>({n,c,pos:"GK"})),
  ...df.map(([n,c])=>({n,c,pos:"DF"})),
  ...mf.map(([n,c])=>({n,c,pos:"MF"})),
  ...fw.map(([n,c])=>({n,c,pos:"FW"})),
];

const WC_TEAMS = [
  // ── GROUP A ──
  {name:"মেক্সিকো",en:"Mexico",flag:"🇲🇽",group:"A",squad:mkSquad(
    [["G. Ochoa","Cruz Azul"],["R. Cota","León"],["C. Acevedo","Colorado Rapids"]],
    [["J. Sánchez","Atlético Madrid"],["C. Montes","Espanyol"],["H. Moreno","Tigres"],["Ó. Jiménez","Fulham"],["J. Gallardo","León"],["E. Álvarez","Leeds"],["J. Vázquez","Tigres"]],
    [["E. Herrera","Al-Shabab"],["A. Guardado","Betis"],["C. Rodríguez","Tigres"],["O. Pineda","Seattle Sounders"],["Ó. Rivas","Huesca"],["L. Romo","Cruz Azul"],["F. Antuna","Cruz Azul"]],
    [["H. Lozano","PSV"],["R. Jiménez","Fulham"],["J. Macías","Guadalajara"],["A. Vega","Chivas"],["J. Corona","Sevilla"],["S. Giménez","Feyenoord"]]
  )},
  {name:"দ. আফ্রিকা",en:"South Africa",flag:"🇿🇦",group:"A",squad:mkSquad(
    [["R. Williams","Kaizer Chiefs"],["B. Mothwa","AmaZulu"],["H. Hlatshwayo","SuperSport"]],
    [["L. Sesimani","Pirates"],["T. Mathoho","Kaizer Chiefs"],["S. Modiba","SuperSport"],["T. Xulu","Mamelodi"],["E. Mobbie","Kaizer Chiefs"],["S. Hlanti","Kaizer Chiefs"],["T. Mthethwa","AmaZulu"]],
    [["T. Tau","Brighton"],["K. Dolly","Kaizer Chiefs"],["S. Monyane","Orlando Pirates"],["S. Masebe","Mamelodi"],["E. Zungu","Mamelodi"],["Y. Fortune","Mamelodi"],["G. Mobbie","AmaZulu"]],
    [["P. Mahlangu","Al-Ahli"],["L. Mbethe","Mamelodi"],["V. Letsoalo","Kaizer Chiefs"],["E. Sebe","SuperSport"],["J. Mhlongo","AmaZulu"],["P. Motsepe","SuperSport"]]
  )},
  {name:"কোরিয়া",en:"South Korea",flag:"🇰🇷",group:"A",squad:mkSquad(
    [["Seung-gyu Kim","Ulsan"],["Hyun-woo Jo","Daegu"],["Bum-keun Song","Jeonbuk"]],
    [["Min-jae Kim","Bayern Munich"],["Young-gwon Kim","Ulsan"],["Jin-su Kim","Jeonbuk"],["Tae-hwan Moon","Al-Hilal"],["Kyung-won Kwon","Girondin"],["Hyun-jun Suk","Ulsan"],["Yong Lee","Ulsan"]],
    [["Heung-min Son","Tottenham"],["Jae-sung Lee","Mainz"],["Woo-young Jung","Al-Nassr"],["In-beom Hwang","Yokohama"],["Seong-jin Oh","Gimcheon"],["Jun-ho Oh","Metz"],["Sung-yueng Ki","Retired"]],
    [["Ui-jo Hwang","Nottm Forest"],["Min-hyuk Cho","Zenit"],["Seung-ho Paik","Jeonbuk"],["Gue-sung Cho","Celtic"],["Chang-hoon Kwon","Ulsan"],["Jae-hyun Cho","Al-Duhail"]]
  )},
  {name:"চেকিয়া",en:"Czech Republic",flag:"🇨🇿",group:"A",squad:mkSquad(
    [["T. Vaclík","Olympiacos"],["J. Staněk","Fiorentina"],["M. Heča","Viktoria Plzeň"]],
    [["T. Souček","West Ham"],["D. Zima","Torino"],["L. Holeš","Slavia Praha"],["P. Kadeřábek","Hoffenheim"],["M. Civancic","Slavia Praha"],["O. Čelůstka","Antalyaspor"],["J. Vindra","Slavia Praha"]],
    [["A. Barák","Fiorentina"],["V. Sadílek","Twente"],["M. Jankto","Sparta Praha"],["L. Provod","Slavia Praha"],["M. Charát","Plzeň"],["T. Červ","Slavia Praha"],["D. Jurásek","Hamburger SV"]],
    [["P. Schick","Bayer Leverkusen"],["M. Kuchta","Slavia Praha"],["A. Hlozek","Bayer Leverkusen"],["L. Chytil","Leipzig"],["O. Lingr","Fiorentina"],["V. Sykora","Slavia Praha"]]
  )},

  // ── GROUP B ──
  {name:"কানাডা",en:"Canada",flag:"🇨🇦",group:"B",squad:mkSquad(
    [["M. Crepeau","MLS"],["J. St. Clair","Charlotte FC"],["T. Henry","Impact"]],
    [["A. Davies","Bayern Munich"],["K. Miller","Rangers"],["S. Vitoria","Anderlecht"],["D. Cornelius","Atlanta Utd"],["J. Buchanan","Club Brugge"],["C. Hutton","Motherwell"],["N. Adekugbe","Hatayspor"]],
    [["J. David","Lille"],["T. Aribo","Southampton"],["S. Hoilett","Reading"],["A. Laryea","Toronto FC"],["J. Osorio","Toronto FC"],["I. Koné","Strasbourg"],["R. Tabla","Impact"]],
    [["C. Larin","Valladolid"],["T. Ayo","Vancouver"],["L. Cavallini","TFC"],["D. Eustáquio","Porto"],["L. Godinho","Chicago Fire"],["J. Hamilton","Kansas City"]]
  )},
  {name:"সুইজারল্যান্ড",en:"Switzerland",flag:"🇨🇭",group:"B",squad:mkSquad(
    [["Y. Sommer","Inter Milan"],["P. Mvogo","Lorient"],["F. Racioppi","FCZ"]],
    [["M. Akanji","Man City"],["R. Rodríguez","PSG"],["E. Elvedi","Borussia MG"],["F. Schär","Newcastle"],["S. Stergiou","St. Gallen"],["S. Lotomba","Nice"],["J. Stergiou","Sion"]],
    [["G. Xhaka","Bayer Leverkusen"],["D. Zakaria","Juventus"],["R. Freuler","Nottm Forest"],["X. Shaqiri","Chicago Fire"],["M. Vargas","Augsburg"],["V. Okonkwo","Lugano"],["B. Sow","Eintracht"]],
    [["B. Embolo","Monaco"],["H. Seferović","Benfica"],["N. Okafor","RB Leipzig"],["R. Steffen","Middlesbrough"],["Z. Amdouni","Burnley"],["J. Jashari","Club Brugge"]]
  )},
  {name:"কাতার",en:"Qatar",flag:"🇶🇦",group:"B",squad:mkSquad(
    [["M. Al-Sheeb","Al-Sadd"],["Y. Hassan","Al-Gharafa"],["A. Al-Rawi","Al-Sadd"]],
    [["Pedro Miguel","Al-Duhail"],["T. Salman","Al-Ahli"],["B. Khoukhi","Al-Sadd"],["H. Hatim","Al-Sadd"],["M. Waheed","Al-Arabi"],["A. Salmin","Al-Wakrah"],["K. Al-Ahrak","Al-Rayyan"]],
    [["Akram Afif","Al-Sadd"],["H. Al-Haydos","Al-Sadd"],["A. Boudiaf","Al-Duhail"],["K. Moein","Al-Gharafa"],["M. Asad","Al-Sadd"],["J. Al-Madibo","Al-Duhail"],["A. Hatem","Al-Duhail"]],
    [["A. Almoez","Al-Duhail"],["H. Al-Ahrak","Al-Shamal"],["M. Muntari","Al-Duhail"],["Y. Al-Rawi","Al-Shamal"],["F. Almutaz","Al-Duhail"],["F. Musa","Al-Arabi"]]
  )},
  {name:"বসনিয়া",en:"Bosnia",flag:"🇧🇦",group:"B",squad:mkSquad(
    [["I. Pirić","Sarajevo"],["A. Sehić","Kasımpaşa"],["H. Mulaosmanović","Göztepe"]],
    [["S. Kolašinac","Marseille"],["E. Šunjić","Dynamo Dresden"],["G. Bevab","Al-Tai"],["D. Žunić","Olympiacos"],["M. Kvrzić","Hannover"],["A. Šehi","Fortuna Düsseldorf"],["H. Tahirović","Ajax"]],
    [["M. Pjanić","Sharjah"],["G. Cimirot","Standard Liège"],["D. Višća","Istanbul Başakşehir"],["S. Rostić","Partizan"],["S. Reljić","Admira"],["N. Hujdurović","Velez"],["E. Džeko","Fenerbahçe"]],
    [["E. Džeko","Fenerbahçe"],["E. Husić","Čukarički"],["I. Šunjić","Dinamo Zagreb"],["A. Muharemović","Sarpsborg"],["M. Husejinović","Borac"],["B. Dedić","Sturm Graz"]]
  )},

  // ── GROUP C ──
  {name:"ব্রাজিল",en:"Brazil",flag:"🇧🇷",group:"C",squad:mkSquad(
    [["Alisson","Liverpool"],["Ederson","Man City"],["Weverton","Palmeiras"]],
    [["Danilo","Juventus"],["Éder Militão","Real Madrid"],["Marquinhos","PSG"],["Thiago Silva","Chelsea"],["Alex Sandro","Juventus"],["Alex Telles","Sevilla"],["Bremer","Juventus"]],
    [["Casemiro","Man Utd"],["Lucas Paquetá","West Ham"],["Fabinho","Al-Ittihad"],["Bruno Guimarães","Newcastle"],["Éverton Ribeiro","Flamengo"],["Gerson","Flamengo"],["Raphinha","Barcelona"]],
    [["Neymar","Al-Hilal"],["Vinicius Jr","Real Madrid"],["Rodrygo","Real Madrid"],["Antony","Man Utd"],["Gabriel Martinelli","Arsenal"],["Gabriel Jesus","Arsenal"]]
  )},
  {name:"মরক্কো",en:"Morocco",flag:"🇲🇦",group:"C",squad:mkSquad(
    [["Y. Bono","Sevilla"],["M. Tagnaouti","Wydad"],["A. Zenata","Raja"]],
    [["A. Hakimi","PSG"],["R. Saiss","Besiktas"],["N. Aguerd","West Ham"],["A. Masina","Udinese"],["B. Bounou","Al-Hilal"],["Y. Laabi","Wydad"],["I. Attiyat-Allah","Wydad"]],
    [["S. Amrabat","Man Utd"],["I. Ounahi","Marseille"],["A. Onana","Everton"],["N. Ziyech","Galatasaray"],["A. Ezzalzouli","Real Betis"],["B. Leklaa","Wydad"],["F. Benhaddou","Stade Marocain"]],
    [["Y. En-Nesyri","Fenerbahçe"],["A. Sabiri","Sampdoria"],["A. Harit","Marseille"],["I. Sahraoui","Lillestrom"],["B. En-Nesyri","Málaga"],["Y. Jabrane","Wydad"]]
  )},
  {name:"হাইতি",en:"Haiti",flag:"🇭🇹",group:"C",squad:mkSquad(
    [["J. Charles","Progrès"],["D. Anglade","Impact"],["O. Décembre","Violette"]],
    [["R. Phélissaint","Impact"],["O. Delva","SV Wehen"],["P. Cernier","FC Dallas"],["C. Borgella","Progrès"],["S. Jean-Baptiste","Cleveland"],["R. Pierre","NY Red Bulls"],["J. Désirant","Cavalier"]],
    [["J. Pierre","Austin FC"],["K. Laventure","Charlotte"],["C. Bazile","Nashville"],["Y. Coquelin","Houston Dynamo"],["J. André","Cavalier"],["J. Julmice","Guingamp"],["M. Sauveur","Violette"]],
    [["D. Cantave","Cavalier"],["N. Pierre","Racing Club Haiti"],["J. Germain","Impact"],["S. Ríos","Progrès"],["G. Hyppolite","Cavalier"],["J. Belfort","Austin FC"]]
  )},
  {name:"স্কটল্যান্ড",en:"Scotland",flag:"🏴󠁧󠁢󠁳󠁣󠁴󠁿",group:"C",squad:mkSquad(
    [["A. Gunn","Southampton"],["C. Gordon","Hearts"],["Z. Marshall","QPR"]],
    [["A. Robertson","Liverpool"],["G. Hanley","Norwich"],["K. Tierney","Real Sociedad"],["J. Hendry","Al-Ettifaq"],["L. Taylor","Sheffield Utd"],["D. Snodgrass","Rangers"],["S. McKenna","Forest"]],
    [["S. McTominay","Man Utd"],["C. McGregor","Celtic"],["R. Christie","Bournemouth"],["B. Gilmour","Brighton"],["J. McGinn","Aston Villa"],["S. Turnbull","Celtic"],["L. Ferguson","Benfica"]],
    [["L. Dykes","QPR"],["C. Adams","Southampton"],["K. Nisbet","Hibernian"],["S. McKenna","Forest"],["A. Considine","Aberdeen"],["L. Ferguson","Benfica"]]
  )},

  // ── GROUP D ──
  {name:"যুক্তরাষ্ট্র",en:"USA",flag:"🇺🇸",group:"D",squad:mkSquad(
    [["M. Turner","Arsenal"],["Z. Steffen","Middlesbrough"],["E. Horvath","Club Brugge"]],
    [["S. Dest","AC Milan"],["C. Richards","Crystal Palace"],["M. Ream","Fulham"],["A. Carter-Vickers","Celtic"],["A. Robinson","Fulham"],["J. Scally","Borussia MG"],["D. Moore","Leeds"]],
    [["W. McKennie","Juventus"],["T. Adams","Arsenal"],["Y. Musah","Valencia"],["C. Pulisic","Chelsea"],["G. Reyna","Dortmund"],["B. Aaronson","Leeds"],["L. Acosta","Colorado"]],
    [["J. Sargent","Werder Bremen"],["R. Weah","Juventus"],["F. Adu","Orlando City"],["J. Ferreira","Dallas"],["A. Pepi","Groningen"],["H. Gressel","Portland"]]
  )},
  {name:"প্যারাগুয়ে",en:"Paraguay",flag:"🇵🇾",group:"D",squad:mkSquad(
    [["A. Silva","Olimpia"],["G. Arias","Junior"],["D. Codina","Guaraní"]],
    [["F. Balbuena","Wolverhampton"],["G. Villalba","Olimpia"],["J. Alonso","Cerro Porteño"],["R. Rojas","River Plate"],["P. Gómez","Olimpia"],["O. Romero","Olimpia"],["R. Espinoza","Seattle"]],
    [["M. Almiron","Newcastle"],["D. Villasanti","Guaraní"],["A. Kaku","Red Bulls"],["R. Sanabria","Torino"],["J. Enciso","Brighton"],["O. Alderete","Valencia"],["J. Medina","Club Brugge"]],
    [["Óscar Romero","Independiente"],["A. Sanabria","Torino"],["R. Cardozo","Olimpia"],["B. Valiente","Olimpia"],["J. Presentado","Guaraní"],["C. Segovia","LDU Quito"]]
  )},
  {name:"অস্ট্রেলিয়া",en:"Australia",flag:"🇦🇺",group:"D",squad:mkSquad(
    [["M. Ryan","Real Sociedad"],["D. Vukovic","Genk"],["J. Redmayne","Sydney FC"]],
    [["M. Atkinson","Wellington"],["H. Souttar","Stoke City"],["K. Rowles","Hearts"],["M. Degenek","Columbus"],["N. D'Agostino","Melbourne City"],["A. Elsey","Girona"],["R. Strain","Brisbane"]],
    [["A. Hrustic","Hellas Verona"],["M. Leckie","Melbourne City"],["J. Irvine","Everton"],["R. McGree","Middlesbrough"],["C. Goodwin","Adelaide"],["K. Zullo","Melbourne Victory"],["B. Wright","Ipswich Town"]],
    [["M. Duke","Al-Wahda"],["M. Boyle","Hibernian"],["R. Baccus","St. Johnstone"],["J. Nisbet","Hibs"],["C. Cavallo","Brisbane"],["T. Nabbout","Urawa Red"]]
  )},
  {name:"তুর্কিয়ে",en:"Turkey",flag:"🇹🇷",group:"D",squad:mkSquad(
    [["Altay Bayındır","Man Utd"],["Mert Günok","Beşiktaş"],["Uğurcan Çakır","Trabzonspor"]],
    [["Zeki Çelik","Roma"],["Merih Demiral","Al-Qadsiah"],["Abdülkerim Bardakçı","Galatasaray"],["Ferdi Kadıoğlu","Brighton"],["Samet Akaydın","Fenerbahçe"],["Mert Müldür","Udinese"],["Çağlar Söyüncü","Atlético"]],
    [["Hakan Çalhanoğlu","Inter Milan"],["Salih Özcan","Dortmund"],["Kaan Ayhan","Galatasaray"],["Arda Güler","Real Madrid"],["Kerem Aktürkoğlu","Galatasaray"],["Orkun Kökçü","Benfica"],["Barış Alper Yılmaz","Galatasaray"]],
    [["Burak Yılmaz","Karagümrük"],["Serdar Dursun","Darmstadt"],["Cenk Tosun","Beşiktaş"],["Yusuf Yazıcı","LOSC Lille"],["Kenan Yıldız","Juventus"],["Güven Yalçın","Süper Lig"]]
  )},

  // ── GROUP E ──
  {name:"জার্মানি",en:"Germany",flag:"🇩🇪",group:"E",squad:mkSquad(
    [["Manuel Neuer","Bayern Munich"],["Marc-André ter Stegen","Barcelona"],["Kevin Trapp","Eintracht"]],
    [["Joshua Kimmich","Bayern Munich"],["Antonio Rüdiger","Real Madrid"],["Matthias Ginter","Freiburg"],["David Raum","Leipzig"],["Nico Schlotterbeck","Dortmund"],["Thilo Kehrer","Monaco"],["Benjamin Henrichs","Leipzig"]],
    [["İlkay Gündoğan","Barcelona"],["Leon Goretzka","Bayern Munich"],["Kai Havertz","Arsenal"],["Leroy Sané","Bayern Munich"],["Jonas Hofmann","Bayern Munich"],["Jamal Musiala","Bayern Munich"],["Florian Wirtz","Bayer Leverkusen"]],
    [["Thomas Müller","Bayern Munich"],["Serge Gnabry","Bayern Munich"],["Niclas Füllkrug","Dortmund"],["Timo Werner","Spurs"],["Karim Adeyemi","Dortmund"],["Kevin Schade","Brentford"]]
  )},
  {name:"কুরাসাও",en:"Curaçao",flag:"🇨🇼",group:"E",squad:mkSquad(
    [["E. Mulder","Sparta Rotterdam"],["J. Hato","Ajax"],["D. Lia","SC Curacao"]],
    [["R. Snijders","Feyenoord"],["C. Davelaar","Hibernian"],["V. van den Berg","Preston"],["E. Botteghin","Rotterdam"],["J. Flemming","Sparta"],["E. Wuytens","Antwerp"],["K. van Breda","Den Bosch"]],
    [["J. Clasie","Club Brugge"],["Q. Promes","Spartak Moscow"],["L. Fer","Feyenoord"],["I. Seedorf","AC Milan"],["R. Janssen","Spurs"],["J. Boetius","Leipzig"],["E. Slory","NEC"]],
    [["P. Overmars","SBV Excelsior"],["M. Martina","Stoke City"],["C. Bacuna","Rangers"],["J. Bacuna","Huddersfield"],["K. Pinas","Almere City"],["R. Brouwers","Sparta Rotterdam"]]
  )},
  {name:"কোত দিভোয়ার",en:"Ivory Coast",flag:"🇨🇮",group:"E",squad:mkSquad(
    [["Y. Fofana","LOSC"],["G. Sangare","Strasbourg"],["A. Ouattara","Stade d'Abidjan"]],
    [["S. Aurier","Villarreal"],["W. Bailly","Man Utd"],["E. Diallo","Lens"],["A. Gosso","Stade Abidjan"],["B. Coulibaly","Nantes"],["H. Ahii","Rennes"],["S. Bah","Strasbourg"]],
    [["F. Kessié","Barcelona"],["J. Gradel","Sivasspor"],["G. Zaha","Crystal Palace"],["I. Sangaré","PSV"],["J. Koné","SC Freiburg"],["S. Fofana","Leicester"],["C. Bamba","Luton"]],
    [["S. Haller","Ajax"],["N. Pépé","Arsenal"],["G. Zaha","Crystal Palace"],["I. Koné","Shakhtar"],["A. Diallo","Arsenal"],["W. Zaha","Galatasaray"]]
  )},
  {name:"ইকুয়েডর",en:"Ecuador",flag:"🇪🇨",group:"E",squad:mkSquad(
    [["A. Domínguez","Independiente"],["H. Galíndez","Athlético Club"],["M. Campana","LDU"]],
    [["P. Preciado","Granada"],["R. Arboleda","São Paulo"],["X. Arreaga","Seattle"],["J. Hincapié","Leverkusen"],["A. Cifuentes","New York City"],["D. Palacios","Leverkusen"],["S. Vaca","Independiente"]],
    [["C. Gruezo","Dallas"],["Á. Caicedo","Brighton"],["K. Rodríguez","Barcelona SC"],["J. Plata","Seattle"],["J. Sarmiento","Anderlecht"],["G. Corozo","Aucas"],["M. Méndez","Real Sociedad"]],
    [["E. Valencia","LDU Quito"],["J. Caicedo","Chelsea"],["Gonzalo Plata","Sporting CP"],["J. Cabeza","Independiente"],["D. Rueda","Barcelona SC"],["F. Torres","Shakhtar"]]
  )},

  // ── GROUP F ──
  {name:"নেদারল্যান্ডস",en:"Netherlands",flag:"🇳🇱",group:"F",squad:mkSquad(
    [["Jasper Cillessen","NEC"],["Remko Pasveer","Ajax"],["Mark Flekken","Freiburg"]],
    [["Virgil van Dijk","Liverpool"],["Matthijs de Ligt","Bayern Munich"],["Daley Blind","Ajax"],["Denzel Dumfries","Inter Milan"],["Nathan Aké","Man City"],["Stefan de Vrij","Inter Milan"],["Tyrell Malacia","Man Utd"]],
    [["Frenkie de Jong","Barcelona"],["Georginio Wijnaldum","PSG"],["Davy Klaassen","Ajax"],["Teun Koopmeiners","Atalanta"],["Marten de Roon","Atalanta"],["Guus Til","Feyenoord"],["Ryan Gravenberch","Bayern Munich"]],
    [["Memphis Depay","Atlético Madrid"],["Cody Gakpo","PSV"],["Steven Berghuis","Ajax"],["Wout Weghorst","Burnley"],["Noa Lang","Club Brugge"],["Donyell Malen","Dortmund"]]
  )},
  {name:"জাপান",en:"Japan",flag:"🇯🇵",group:"F",squad:mkSquad(
    [["Shuichi Gonda","Shimizu"],["Eiji Kawashima","Strasbourg"],["Kosei Tani","Shonan Bellmare"]],
    [["Hiroki Sakai","Urawa"],["Maya Yoshida","Sampdoria"],["Ko Itakura","Borussia MG"],["Yuto Nagatomo","FC Tokyo"],["Shogo Taniguchi","Kawasaki"],["Miki Yamane","Kawasaki"],["Takehiro Tomiyasu","Arsenal"]],
    [["Wataru Endo","Stuttgart"],["Gaku Shibasaki","Leganes"],["Hidemasa Morita","Sporting CP"],["Junya Ito","Reims"],["Daichi Kamada","Eintracht"],["Ao Tanaka","Fortuna Düsseldorf"],["Kaoru Mitoma","Brighton"]],
    [["Ritsu Doan","PSV"],["Takumi Minamino","Monaco"],["Ayase Ueda","Cercle Brugge"],["Koki Ogawa","Wolfsburg"],["Kyogo Furuhashi","Celtic"],["Yuya Osako","Vissel Kobe"]]
  )},
  {name:"তিউনিসিয়া",en:"Tunisia",flag:"🇹🇳",group:"F",squad:mkSquad(
    [["A. Dahmen","Montpellier"],["B. Hassen","Valenciennes"],["M. Ben Chérifia","Espérance"]],
    [["M. Talbi","Crotone"],["Y. Meriah","Espérance"],["D. Bronn","Galatasaray"],["A. Drager","Middlesbrough"],["W. Ifa","Espérance"],["R. Chaalali","Espérance"],["H. Laïfa","CS Sfaxien"]],
    [["E. Khazri","Montpellier"],["H. Msakni","Lekhwiya"],["S. Ben Romdhane","Fenerbahçe"],["A. Laidouni","FC Emmen"],["M. Ben Hamida","Espérance"],["N. Skhiri","Eintracht"],["F. Ben Romdhane","Nantes"]],
    [["Y. Msakni","Al Ahli"],["A. Abdi","Watford"],["I. Slimane","Espérance"],["H. Jaziri","Sivasspor"],["A. Tka","Club Africain"],["Z. El Houni","Espérance"]]
  )},
  {name:"সুইডেন",en:"Sweden",flag:"🇸🇪",group:"F",squad:mkSquad(
    [["Robin Olsen","Aston Villa"],["Karl-Johan Johnsson","Guingamp"],["Andreas Linde","Molde"]],
    [["Mikael Lustig","Celtic"],["Victor Lindelöf","Man Utd"],["Marcus Danielson","Djurgårdens"],["Ludwig Augustinsson","Sevilla"],["Filip Helander","Rangers"],["Emil Krafth","Newcastle"],["Joakim Nilsson","Arnhem"]],
    [["Albin Ekdal","Sampdoria"],["Dejan Kulusevski","Juventus"],["Emil Forsberg","Leipzig"],["Viktor Claesson","Krasnodar"],["Kristoffer Olsson","Anderlecht"],["Jesper Karlsson","AZ"],["Mattias Svanberg","Wolfsburg"]],
    [["Alexander Isak","Real Sociedad"],["Zlatan Ibrahimović","AC Milan"],["Marcus Berg","Al-Khor"],["Robin Quaison","Palermo"],["Jordan Larsson","Spartak"],["Linus Wahlqvist","NEC"]]
  )},

  // ── GROUP G ──
  {name:"বেলজিয়াম",en:"Belgium",flag:"🇧🇪",group:"G",squad:mkSquad(
    [["Thibaut Courtois","Real Madrid"],["Simon Mignolet","Club Brugge"],["Koen Casteels","Wolfsburg"]],
    [["Toby Alderweireld","Al-Duhail"],["Jan Vertonghen","Anderlecht"],["Thomas Meunier","Dortmund"],["Arthur Theate","Rennes"],["Zeno Debast","Sporting CP"],["Timothy Castagne","Leicester"],["Brandon Mechele","Club Brugge"]],
    [["Kevin De Bruyne","Man City"],["Axel Witsel","Atlético Madrid"],["Youri Tielemans","Aston Villa"],["Hans Vanaken","Club Brugge"],["Leandro Trossard","Arsenal"],["Charles De Ketelaere","Atalanta"],["Amadou Onana","Everton"]],
    [["Romelu Lukaku","Inter Milan"],["Eden Hazard","Real Madrid"],["Dries Mertens","Galatasaray"],["Lois Openda","Lens"],["Jérémy Doku","Rennes"],["Loïs Openda","Lens"]]
  )},
  {name:"মিশর",en:"Egypt",flag:"🇪🇬",group:"G",squad:mkSquad(
    [["Mohamed El-Shenawy","Al-Ahly"],["Ahmed Abou Gabal","Zamalek"],["Mohamed Sobhi","Pyramids"]],
    [["Ahmed Hegazy","Al-Ittihad"],["Omar Kamal","Al-Ahly"],["Ahmed Fatouh","Al-Ahly"],["Akram Tawfik","Al-Ahly"],["Mohamed Abdel Monem","Pyramids"],["Ramy Rabia","Zamalek"],["Badr Benoun","AS FAR"]],
    [["Tarek Hamed","Zamalek"],["Mohamed Elneny","Arsenal"],["Hamdi Fathi","Al-Ahly"],["Omar Marmoush","Wolfsburg"],["Ramadan Sobhi","Pyramids"],["Ahmed Sayed Zizo","Al-Ahly"],["Emam Ashour","Al-Qadsiah"]],
    [["Mohamed Salah","Liverpool"],["Marwan Hamdy","Al-Ahly"],["Mostafa Mohamed","Nantes"],["Trezeguet","Trabzonspor"],["Ahmed Abdelkader","Al-Masry"],["Mahmoud Hassan","Istanbul Başakşehir"]]
  )},
  {name:"ইরান",en:"Iran",flag:"🇮🇷",group:"G",squad:mkSquad(
    [["Alireza Beiranvand","Antwerp"],["Hossein Hosseini","Sepahan"],["Payam Niazmand","Esteghlal"]],
    [["Sadegh Moharrami","Dinamo Zagreb"],["Majid Hosseini","Kayserispor"],["Morteza Pouraliganji","Al-Gharafa"],["Ehsan Hajsafi","Olympiacos"],["Milad Mohammadi","AEK Athens"],["Abolfazl Jalali","Persepolis"],["Ramin Rezaeian","Al-Ahli"]],
    [["Saeid Ezatolahi","Anzhi"],["Ahmad Noorollahi","Persepolis"],["Alireza Jahanbakhsh","Feyenoord"],["Ali Gholizadeh","Charleroi"],["Saman Ghoddos","Brentford"],["Karim Ansarifard","Nottm Forest"],["Vahid Amiri","Persepolis"]],
    [["Mehdi Taremi","Porto"],["Sardar Azmoun","Bayer Leverkusen"],["Allahyar Sayyadmanesh","Eastbourne"],["Reza Ghoochannejhad","VVV-Venlo"],["Kaveh Rezaei","Club Brugge"],["Ali Karimi","Bayern Munich"]]
  )},
  {name:"নিউজিল্যান্ড",en:"New Zealand",flag:"🇳🇿",group:"G",squad:mkSquad(
    [["Stefan Marinovic","Vancouver"],["Max Crocombe","Rapid Wien"],["Oli Sail","Colorado Rapids"]],
    [["Tommy Smith","Stoke City"],["Winston Reid","Brentford"],["Michael Boxall","Minnesota Utd"],["Tim Payne","Wellington Phoenix"],["Liberato Cacace","Empoli"],["Nando Pijnaker","Dundee"],["Cameron Devlin","Hearts"]],
    [["Ryan Thomas","PEC Zwolle"],["Elijah Just","Vikingur"],["Moses Dyer","Strömsgodset"],["Clayton Lewis","Malmö"],["Alex Greive","Auckland City"],["Louis Fenton","Wellington Phoenix"],["Dane Ingham","Heart of Midlothian"]],
    [["Chris Wood","Nottm Forest"],["Kosta Barbarouses","Seattle"],["Sarpreet Singh","Jahn Regensburg"],["Callan Elliot","Wellington Phoenix"],["Marko Stamenic","FC Copenhagen"],["Ben Old","Randers"]]
  )},

  // ── GROUP H ──
  {name:"স্পেন",en:"Spain",flag:"🇪🇸",group:"H",squad:mkSquad(
    [["Unai Simón","Athletic Club"],["David Raya","Arsenal"],["Robert Sánchez","Brighton"]],
    [["Dani Carvajal","Real Madrid"],["Aymeric Laporte","Man City"],["Rodri","Man City"],["Jordi Alba","Barcelona"],["Hugo Guillamón","Valencia"],["Eric García","Barcelona"],["Alejandro Balde","Barcelona"]],
    [["Pedri","Barcelona"],["Gavi","Barcelona"],["Carlos Soler","PSG"],["Koke","Atlético Madrid"],["Marco Asensio","PSG"],["Mikel Merino","Real Sociedad"],["Nico Williams","Athletic Club"]],
    [["Álvaro Morata","Atlético Madrid"],["Ferrán Torres","Barcelona"],["Ansu Fati","Barcelona"],["Dani Olmo","Leipzig"],["Joselu","Real Madrid"],["Mikel Oyarzabal","Real Sociedad"]]
  )},
  {name:"কেপ ভার্দে",en:"Cape Verde",flag:"🇨🇻",group:"H",squad:mkSquad(
    [["K. Mendes","Rayo Vallecano"],["V. Andrade","Feirense"],["L. Lima","CD Feirense"]],
    [["R. Lima","Vitória SC"],["O. Tavares","Benfica"],["A. Fernandes","Vitória Guimarães"],["E. Costa","Paços de Ferreira"],["I. Lopes","Arouca"],["D. Almeida","GD Chaves"],["M. Varela","Feirense"]],
    [["G. Tavares","Arsenal"],["W. Semedo","Club Brugge"],["J. Loiodice","Toulouse"],["D. Hopffer Almada","Man City"],["F. Vicente","Wolverhampton"],["K. Fernandes","Udinese"],["J. Andrade","Portimonense"]],
    [["J. Lopes","Amiens"],["K. Varela","Benfica"],["R. Almada","CD Nacional"],["T. Djaló","Porto"],["V. Neves","Nacional"],["R. Andrade","Feirense"]]
  )},
  {name:"সৌদি আরব",en:"Saudi Arabia",flag:"🇸🇦",group:"H",squad:mkSquad(
    [["Mohammed Al-Owais","Al-Hilal"],["Fawaz Al-Qarni","Al-Qadsiah"],["Yasser Al-Mosailem","Al-Nassr"]],
    [["Saud Abdulhamid","Al-Hilal"],["Ali Al-Bulayhi","Al-Hilal"],["Abdulelah Al-Amri","Al-Nassr"],["Hassan Tambakti","Al-Hilal"],["Sultan Al-Ghandi","Al-Taawon"],["Mohammad Al-Burayk","Al-Hilal"],["Saleh Al-Shehri","Al-Hilal"]],
    [["Salem Al-Dawsari","Al-Hilal"],["Riyadh Sharahili","Al-Ahli"],["Sami Al-Najei","Al-Nassr"],["Mohammed Kanno","Al-Hilal"],["Ali Al-Hassan","Al-Qadsiah"],["Nasser Al-Dawsari","Al-Hilal"],["Abdulrahman Al-Aboud","Al-Ittifaq"]],
    [["Firas Al-Buraikan","Al-Fateh"],["Hattan Bahebri","Al-Hilal"],["Saleh Al-Shehri","Al-Hilal"],["Abdullah Al-Hamdan","Al-Hilal"],["Moustafa Al-Bassas","Montpellier"],["Omar Khribin","Al-Hilal"]]
  )},
  {name:"উরুগুয়ে",en:"Uruguay",flag:"🇺🇾",group:"H",squad:mkSquad(
    [["S. Rochet","Independiente"],["M. Muslera","Galatasaray"],["A. Pereira","Nacional"]],
    [["R. Araujo","Barcelona"],["J. Giménez","Atlético Madrid"],["M. Olivera","Napoli"],["S. Coates","Sporting CP"],["F. Machado","Benfica"],["J. Varela","Fenerbahçe"],["R. Torres","Villarreal"]],
    [["L. Torreira","Galatasaray"],["F. Valverde","Real Madrid"],["R. Bentancur","Tottenham"],["G. De Arrascaeta","Flamengo"],["M. Ugarte","PSG"],["A. Canobbio","Watford"],["N. Nández","Cagliari"]],
    [["L. Suárez","Inter Miami"],["D. Núñez","Liverpool"],["E. Cavani","Valencia"],["M. Gómez","Rayo Vallecano"],["F. Torres","Monaco"],["J. Torres","Boca Juniors"]]
  )},

  // ── GROUP I ──
  {name:"ফ্রান্স",en:"France",flag:"🇫🇷",group:"I",squad:mkSquad(
    [["Hugo Lloris","Tottenham"],["Steve Mandanda","Rennes"],["Alphonse Areola","West Ham"]],
    [["Benjamin Pavard","Bayern Munich"],["Raphaël Varane","Man Utd"],["Presnel Kimpembe","PSG"],["Théo Hernández","AC Milan"],["Lucas Hernández","Bayern Munich"],["William Saliba","Arsenal"],["Jonathan Clauss","Marseille"]],
    [["N'Golo Kanté","Chelsea"],["Aurélien Tchouaméni","Real Madrid"],["Adrien Rabiot","Juventus"],["Antoine Griezmann","Atlético Madrid"],["Kingsley Coman","Bayern Munich"],["Christopher Nkunku","Leipzig"],["Youssouf Fofana","Monaco"]],
    [["Kylian Mbappé","PSG"],["Olivier Giroud","AC Milan"],["Marcus Thuram","Mönchengladbach"],["Randal Kolo Muani","Eintracht"],["Ousmane Dembélé","Barcelona"],["Camavinga","Real Madrid"]]
  )},
  {name:"সেনেগাল",en:"Senegal",flag:"🇸🇳",group:"I",squad:mkSquad(
    [["Édouard Mendy","Chelsea"],["Alfred Gomis","Rennes"],["Seny Dieng","Middlesbrough"]],
    [["Kalidou Koulibaly","Chelsea"],["Abdou Diallo","Leipzig"],["Youssouf Sabaly","Real Betis"],["Ismail Jakobs","Monaco"],["Formose Mendy","Nantes"],["Saliou Ciss","Nancy"],["Fodé Ballo-Touré","AC Milan"]],
    [["Idrissa Gueye","Everton"],["Cheikhou Kouyaté","Crystal Palace"],["Nampalys Mendy","Leicester"],["Pape Matar Sarr","Tottenham"],["Moussa Niakhaté","Nottm Forest"],["Krepin Diatta","Monaco"],["Habib Diallo","Strasbourg"]],
    [["Sadio Mané","Bayern Munich"],["Ismaila Sarr","Watford"],["Boulaye Dia","Salernitana"],["Nicolas Jackson","Chelsea"],["Iliman Ndiaye","Marseille"],["Mamadou Loum","Middlesbrough"]]
  )},
  {name:"নরওয়ে",en:"Norway",flag:"🇳🇴",group:"I",squad:mkSquad(
    [["Ørjan Nyland","Brentford"],["Sondre Rossbach","Bodø/Glimt"],["Matz Sels","Nottm Forest"]],
    [["Omar Elabdellaoui","Galatasaray"],["Stefan Strandberg","Rubin Kazan"],["Leo Skiri Østigård","Napoli"],["Birger Meling","Nantes"],["Stian Rode Gregersen","Aarhus"],["Kristoffer Ajer","Brentford"],["Fredrik Bjørkan","Bodø/Glimt"]],
    [["Morten Thorsby","Sampdoria"],["Mathias Normann","Norwich"],["Fredrik Aursnes","Feyenoord"],["Alexander Sørloth","RB Leipzig"],["Sander Berge","Burnley"],["Stefan Johansen","QPR"],["Markus Henriksen","Tromsø"]],
    [["Erling Haaland","Man City"],["Joshua King","Watford"],["Ola Solbakken","Bodø/Glimt"],["Kristian Thorstvedt","Sassuolo"],["Jackob Laursen","Silkeborg"],["Havard Nielsen","Greuther Fürth"]]
  )},
  {name:"ইরাক",en:"Iraq",flag:"🇮🇶",group:"I",squad:mkSquad(
    [["Jalal Hassan","Al-Zawraa"],["Mohammed Hameed","Al-Quwa Al-Jawiya"],["Doraid Radhi","Al-Naft"]],
    [["Ali Adnan","Udinese"],["Saad Abdul Amir","Al-Zawraa"],["Wisam Ali","Al-Quwa"],["Hussein Ali","Al-Naft"],["Rebin Sulaka","AIK"],["Awder Jawhar","Al-Quwa"],["Tariq Ali","Al-Quwa"]],
    [["Amjad Attwan","Al-Quwa Al-Jawiya"],["Alaa Abbas","Al-Zawraa"],["Safaa Hadi","Al-Zawraa"],["Justin Meram","Columbus Crew"],["Ahmed Yasin","Hull City"],["Hammid Ahmed","Erbil"],["Bassim Abbas","Al-Karkh"]],
    [["Mohanad Ali","Al-Quwa Al-Jawiya"],["Saad Natiq","Al-Shorta"],["Amir Al-Ammari","Erbil"],["Karrar Jassim","Al-Zawraa"],["Ahmed Ibrahim","Al-Najaf"],["Omar Khribin","Al-Hilal"]]
  )},

  // ── GROUP J ──
  {name:"আর্জেন্টিনা",en:"Argentina",flag:"🇦🇷",group:"J",squad:mkSquad(
    [["Emiliano Martínez","Aston Villa"],["Gerónimo Rulli","Ajax"],["Franco Armani","River Plate"]],
    [["Nahuel Molina","Atlético Madrid"],["Cristian Romero","Tottenham"],["Lisandro Martínez","Man Utd"],["Nicolás Otamendi","Benfica"],["Nicolás Tagliafico","Lyon"],["Marcos Acuña","Sevilla"],["Germán Pezzella","Real Betis"]],
    [["Rodrigo De Paul","Atlético Madrid"],["Leandro Paredes","Juventus"],["Alexis Mac Allister","Brighton"],["Enzo Fernández","Benfica"],["Giovani Lo Celso","Villarreal"],["Exequiel Palacios","Leverkusen"],["Guido Rodríguez","Real Betis"]],
    [["Lionel Messi","Inter Miami"],["Lautaro Martínez","Inter Milan"],["Ángel Di María","Juventus"],["Paulo Dybala","Roma"],["Julián Álvarez","Man City"],["Alejandro Garnacho","Man Utd"]]
  )},
  {name:"আলজেরিয়া",en:"Algeria",flag:"🇩🇿",group:"J",squad:mkSquad(
    [["Raïs M'Bolhi","Al-Ettifaq"],["Alexandre Oukidja","Metz"],["Youcef Gaouaoui","USM Alger"]],
    [["Aissa Mandi","Villarreal"],["Djamel Benlamri","Lyon"],["Ramy Bensebaini","Mönchengladbach"],["Mehdi Zeffane","Rennes"],["Abdelkader Bedrane","Olympique Médéa"],["Mohamed Fares","Torino"],["Réda Halaimia","USM Alger"]],
    [["Ismaël Bennacer","AC Milan"],["Sofiane Feghouli","Galatasaray"],["Adlène Guedioura","Nottm Forest"],["Haris Belkebla","Brest"],["Riyad Mahrez","Man City"],["Nabil Bentaleb","Newcastle"],["Hicham Boudaoui","Nice"]],
    [["Baghdad Bounedjah","Al-Sadd"],["Islam Slimani","Monaco"],["Youcef Belaïli","Brest"],["Sofiane Bendebka","USM Alger"],["Amir Sayoud","USM Alger"],["Andy Delort","Nice"]]
  )},
  {name:"অস্ট্রিয়া",en:"Austria",flag:"🇦🇹",group:"J",squad:mkSquad(
    [["Alexander Schlager","LASK"],["Patrick Pentz","Anderlecht"],["Daniel Bachmann","Watford"]],
    [["Stefan Posch","Hoffenheim"],["Gernot Trauner","Feyenoord"],["David Alaba","Real Madrid"],["Phillipp Mwene","Mainz"],["Philipp Lienhart","Freiburg"],["Marco Friedl","Werder Bremen"],["Andreas Weimann","Bristol City"]],
    [["Konrad Laimer","Bayern Munich"],["Florian Grillitsch","Ajax"],["Marcel Sabitzer","Bayern Munich"],["Valentino Lazaro","Torino"],["Xaver Schlager","Wolfsburg"],["Nicolas Seiwald","RB Salzburg"],["Christoph Baumgartner","Hoffenheim"]],
    [["Marko Arnautovic","Inter Milan"],["Sasa Kalajdzic","Stuttgart"],["Michael Gregoritsch","Freiburg"],["Ercan Kara","Rapid Wien"],["Patrick Wimmer","Wolfsburg"],["Husein Balic","LASK"]]
  )},
  {name:"জর্ডান",en:"Jordan",flag:"🇯🇴",group:"J",squad:mkSquad(
    [["Yazeed Abas","Al-Wihdat"],["Mahmoud Shuqeir","Al-Wehdat"],["Amer Shafi","Nottm Forest"]],
    [["Yazan Al-Naimat","Al-Faisaly"],["Mahmoud Shuqeir","Al-Wehdat"],["Belal Khaled","Al-Ramtha"],["Mohammad Ahmad","Ittihad Irbid"],["Khaled Al-Sahawneh","Al-Wihdat"],["Mahmoud Almardi","Al-Jazeera"],["Musa Atiyat","Al-Wihdat"]],
    [["Baha' Faisal","Al-Wihdat"],["Nour Mansour","Al-Jazeera"],["Musa Adnane","Al-Faisaly"],["Ahmad Hayel","Al-Wihdat"],["Odai Al-Saify","Al-Jazeera"],["Yousef Musa","Al-Ramtha"],["Hashem Rosan","Al-Wihdat"]],
    [["Mousa Al-Taamari","Montpellier"],["Ahmad Ibrahim","Al-Wihdat"],["Ehsan Haddad","Al-Faisaly"],["Mohammad Al-Khalili","Al-Wihdat"],["Islam Batran","Pyramids"],["Yazan Abu Aisheh","Al-Jazeera"]]
  )},

  // ── GROUP K ──
  {name:"পর্তুগাল",en:"Portugal",flag:"🇵🇹",group:"K",squad:mkSquad(
    [["Rui Patrício","Roma"],["José Sá","Wolves"],["Diogo Costa","Porto"]],
    [["João Cancelo","Barcelona"],["Rúben Dias","Man City"],["Pepe","Porto"],["Nuno Mendes","PSG"],["Danilo Pereira","PSG"],["Gonçalo Inácio","Sporting CP"],["Diogo Dalot","Man Utd"]],
    [["Bruno Fernandes","Man Utd"],["Bernardo Silva","Man City"],["João Moutinho","Wolves"],["Vitinha","PSG"],["Matheus Nunes","Sporting CP"],["Otávio","Porto"],["João Palhinha","Fulham"]],
    [["Cristiano Ronaldo","Al-Nassr"],["Gonçalo Ramos","Benfica"],["Rafael Leão","AC Milan"],["João Félix","Chelsea"],["André Silva","Leipzig"],["Diogo Jota","Liverpool"]]
  )},
  {name:"উজবেকিস্তান",en:"Uzbekistan",flag:"🇺🇿",group:"K",squad:mkSquad(
    [["Abduvohid Nishonov","Pakhtakor"],["Timur Shamsiyev","Lokomotiv T"],["Ismoil Ergashev","Pakhtakor"]],
    [["Khurshid Makhmudov","Pakhtakor"],["Jasurbek Yakhshiboyev","Pakhtakor"],["Sherzod Nasrullayev","Lokomotiv"],["Odil Ahmedov","Pakhtakor"],["Nodir Tursunov","Bunyodkor"],["Farrukh Tashkentov","Pakhtakor"],["Jahongir Sidikov","Navbahor"]],
    [["Otabek Shukurov","Pakhtakor"],["Jamshid Iskanderov","Pakhtakor"],["Dostonbek Khamdamov","Pakhtakor"],["Bobur Abdixoliqov","Bunyodkor"],["Jaloliddin Masharipov","Pakhtakor"],["Doston Orinov","Nasaf"],["Abbosbek Fayzullayev","Red Bull Salzburg"]],
    [["Eldor Shomurodov","Roma"],["Aziz Ganiev","Pakhtakor"],["Akbar Isoqov","Bunyodkor"],["Husan Kholmatov","AGMK"],["Shamsiddin Karimov","Pakhtakor"],["Ilhomjon Hamrobekov","Nasaf"]]
  )},
  {name:"কলম্বিয়া",en:"Colombia",flag:"🇨🇴",group:"K",squad:mkSquad(
    [["David Ospina","Al-Nassr"],["Kevin Mier","Udinese"],["Camilo Vargas","Atlas"]],
    [["Santiago Arias","Leverkusen"],["Davinson Sánchez","Tottenham"],["Yerri Mina","Everton"],["Johan Mojica","Elche"],["Stefan Medina","Monterrey"],["Jhon Lucumí","Bologna"],["William Tesillo","León"]],
    [["Wilmar Barrios","Zenit"],["Juan Cuadrado","Juventus"],["Mateus Uribe","Porto"],["James Rodríguez","Everton"],["Luis Díaz","Porto"],["Sebastián Villa","Boca Juniors"],["Daniel Muñoz","Genk"]],
    [["Radamel Falcao","Rayo Vallecano"],["Rafael Santos Borré","Eintracht"],["Miguel Borja","River Plate"],["Duván Zapata","Atalanta"],["Jhon Córdoba","Krasnodar"],["Jhon Jáder Durán","Aston Villa"]]
  )},
  {name:"কঙ্গো DR",en:"DR Congo",flag:"🇨🇩",group:"K",squad:mkSquad(
    [["Joël Kiassumbua","Beerschot"],["Lionel Mpasi","TP Mazembe"],["Jonas Losomba","AS V.Club"]],
    [["Chancel Mbemba","Porto"],["Marcel Tisserand","Fenerbahçe"],["Merveille Bostadi","Anderlecht"],["Arthur Masuaku","West Ham"],["Nonda Ilunga","TP Mazembe"],["Christian Luyindama","Galatasaray"],["Issa Kabongo","Standard Liège"]],
    [["Neeskens Kebano","Fulham"],["Cédric Bakambu","Marseille"],["Yannick Bolasie","Middlesbrough"],["Paul-José M'poku","Standard Liège"],["Edo Kayembe","Watford"],["Gaël Kakuta","Lens"],["Jordan Lukaku","Anderlecht"]],
    [["Dieumerci Mbokani","Club Brugge"],["Britt Assombalonga","Middlesbrough"],["Christian Kabongo","Osmanlıspor"],["Jonathan Bolingi","Oud-Heverlee"],["Jean-Marc Makusu","TP Mazembe"],["Diosnel Campos","Lugano"]]
  )},

  // ── GROUP L ──
  {name:"ইংল্যান্ড",en:"England",flag:"🏴󠁧󠁢󠁥󠁮󠁧󠁿",group:"L",squad:mkSquad(
    [["Jordan Pickford","Everton"],["Nick Pope","Newcastle"],["Aaron Ramsdale","Arsenal"]],
    [["Trent Alexander-Arnold","Liverpool"],["Harry Maguire","Man Utd"],["John Stones","Man City"],["Luke Shaw","Man Utd"],["Kieran Trippier","Newcastle"],["Ben White","Arsenal"],["Marc Guéhi","Crystal Palace"]],
    [["Declan Rice","West Ham"],["Jude Bellingham","Real Madrid"],["Mason Mount","Chelsea"],["Phil Foden","Man City"],["Kalvin Phillips","Leeds"],["Jordan Henderson","Liverpool"],["James Ward-Prowse","Southampton"]],
    [["Harry Kane","Bayern Munich"],["Raheem Sterling","Chelsea"],["Marcus Rashford","Man Utd"],["Bukayo Saka","Arsenal"],["Jack Grealish","Man City"],["Callum Wilson","Newcastle"]]
  )},
  {name:"ক্রোয়েশিয়া",en:"Croatia",flag:"🇭🇷",group:"L",squad:mkSquad(
    [["Dominik Livaković","Dinamo Zagreb"],["Ivica Ivušić","Osijek"],["Simon Sluga","Luton Town"]],
    [["Šime Vrsaljko","Atlético Madrid"],["Dejan Lovren","Zenit"],["Joško Gvardiol","Leipzig"],["Borna Sosa","Stuttgart"],["Josip Juranović","Celtic"],["Duje Ćaleta-Car","Marseille"],["Borna Barisić","Rangers"]],
    [["Luka Modrić","Real Madrid"],["Mateo Kovačić","Man City"],["Marcelo Brozović","Inter Milan"],["Ivan Perišić","Tottenham"],["Mario Pašalić","Atalanta"],["Lovro Majer","Stade Rennais"],["Nikola Vlašić","West Ham"]],
    [["Andrej Kramarić","Hoffenheim"],["Bruno Petković","Dinamo Zagreb"],["Ante Budimir","Osasuna"],["Mislav Oršić","Celtic"],["Marko Livaja","Hajduk Split"],["Josip Brekalo","Wolfsburg"]]
  )},
  {name:"ঘানা",en:"Ghana",flag:"🇬🇭",group:"L",squad:mkSquad(
    [["Lawrence Ati-Zigi","St. Gallen"],["Richard Ofori","Maritzburg"],["Razak Abalora","FK Čukarički"]],
    [["Tariqe Fosu","Stoke City"],["Alexander Djiku","Strasbourg"],["Daniel Amartey","Leicester"],["Gideon Mensah","Bordeaux"],["Abdul Baba Rahman","Schalke"],["Joseph Aidoo","Celta Vigo"],["Kasim Nuhu","Young Boys"]],
    [["Thomas Partey","Arsenal"],["Iddrisu Baba","Mallorca"],["Mohammed Kudus","Ajax"],["André Ayew","Al Sadd"],["Jordan Ayew","Crystal Palace"],["Daniel-Kofi Kyereh","St. Pauli"],["Salis Abdul Samed","Lens"]],
    [["Antoine Semenyo","Bristol City"],["Inaki Williams","Athletic Club"],["Richmond Boakye-Yiadom","Slovan"],["Kamaldeen Sulemana","Stade Rennais"],["Osman Bukari","FK Roter Stern"],["Emmanuel Gyasi","Spezia"]]
  )},
  {name:"পানামা",en:"Panama",flag:"🇵🇦",group:"L",squad:mkSquad(
    [["Luis Mejía","Independiente"],["José Calderón","Municipal"],["Orlando Mosquera","Chorrillo"]],
    [["Azmahar Ariano","Chorrillo"],["Eric Davis","Municipal"],["Fidel Escobar","New England"],["Harold Cummings","Columbus Crew"],["Édgar Yoel Bárcenas","Al-Ittifaq"],["Andrés Andrade","Independiente"],["Michael Murillo","Anderlecht"]],
    [["Armando Cooper","Olimpia"],["Alberto Quintero","Universitario"],["Anibal Godoy","Nashville"],["Adalberto Carrasquilla","Real Salt Lake"],["César Blackman","Deportivo Cali"],["José Fajardo","Atlanta Utd"],["Aníbal Godoy","Nashville"]],
    [["Rolando Blackburn","Nacional"],["Adolfo Machado","Houston Dynamo"],["Gabriel Torres","Al-Kuwait"],["Ismael Díaz","Porto"],["José Fajardo","Atlanta Utd"],["Cecilio Waterman","Most Boys"]]
  )},
];

function WcFixtureCard({ m }) {
  const bd = toBD(m.utcDate);
  const now = Date.now(), mt = new Date(m.utcDate).getTime();
  const isLive = now >= mt && now < mt + 105*60000;
  const isPast = now > mt + 105*60000;
  return (
    <div style={{background:"#0f1e35",border:`${isLive?"2":"1"}px solid ${isLive?"#ef4444":"#1e3a5f"}`,borderRadius:14,padding:"12px 14px",marginBottom:8,animation:isLive?"lb 2s infinite":undefined}}>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:9,flexWrap:"wrap",gap:4}}>
        <div style={{display:"flex",gap:6,flexWrap:"wrap"}}>
          <Chip color="#3b82f6">{m.group}</Chip>
          {isLive && <span style={{background:"#ef4444",color:"#fff",fontSize:10,padding:"2px 9px",borderRadius:20,fontWeight:700,animation:"pulse 1.5s infinite"}}>🔴 LIVE</span>}
          {isPast && <Chip color="#475569">✅ অনুষ্ঠিত</Chip>}
          {!isLive && !isPast && <Chip color="#0ea5e9">⏳ আসন্ন</Chip>}
        </div>
        <div style={{textAlign:"right"}}>
          <div style={{color:"#60a5fa",fontSize:11,fontWeight:600}}>{bd.date}</div>
          <div style={{color:"#f59e0b",fontSize:12,fontWeight:700}}>{bd.time} BST</div>
        </div>
      </div>
      <div style={{display:"flex",alignItems:"center",gap:8}}>
        <div style={{display:"flex",alignItems:"center",gap:8,flex:1}}>
          <span style={{fontSize:26}}>{m.f1}</span>
          <span style={{fontSize:13,fontWeight:700,color:"#e2e8f0"}}>{m.t1}</span>
        </div>
        <div style={{minWidth:44,textAlign:"center",fontSize:12,color:"#334155",fontWeight:700}}>VS</div>
        <div style={{display:"flex",alignItems:"center",gap:8,flex:1,justifyContent:"flex-end"}}>
          <span style={{fontSize:13,fontWeight:700,color:"#e2e8f0",textAlign:"right"}}>{m.t2}</span>
          <span style={{fontSize:26}}>{m.f2}</span>
        </div>
      </div>
      <div style={{marginTop:6,fontSize:11,color:"#334155"}}>📍 {m.venue}</div>
    </div>
  );
}

function SchedulePage() {
  const [grp, setGrp] = useState("সব");
  const groups = ["সব","A","B","C","D","E","F","G","H","I","J","K","L"];
  const filtered = grp==="সব" ? WC_FIXTURES : WC_FIXTURES.filter(m=>m.group===`গ্রুপ ${grp}`||m.group===grp);
  return (
    <div style={{animation:"fadeUp 0.25s ease"}}>
      <div style={{overflowX:"auto",paddingBottom:4,marginBottom:14}} className="ns">
        <div style={{display:"flex",gap:6,width:"max-content"}}>
          {groups.map(g=>(
            <button key={g} onClick={()=>setGrp(g)}
              style={{background:grp===g?"#f59e0b":"#0f1e35",color:grp===g?"#0a0f1e":"#94a3b8",
                border:"1px solid "+(grp===g?"#f59e0b":"#1e3a5f"),borderRadius:10,
                padding:"7px 13px",fontSize:13,fontWeight:700,transition:"all 0.2s"}}>
              {g}
            </button>
          ))}
        </div>
      </div>
      {filtered.map(m=><WcFixtureCard key={m.id} m={m}/>)}
    </div>
  );
}

const POS_COLOR = { GK:"#f59e0b", DF:"#3b82f6", MF:"#10b981", FW:"#ef4444" };
const POS_LABEL = { GK:"গোলরক্ষক", DF:"রক্ষণ", MF:"মিডফিল্ড", FW:"আক্রমণ" };

function SquadModal({ team, onClose }) {
  const [posFilter, setPosFilter] = useState("সব");
  const positions = ["সব","GK","DF","MF","FW"];
  const filtered = posFilter==="সব" ? team.squad : team.squad.filter(p=>p.pos===posFilter);
  return (
    <div onClick={e=>e.target===e.currentTarget&&onClose()}
      style={{position:"fixed",inset:0,background:"rgba(0,0,0,0.93)",zIndex:999,display:"flex",alignItems:"flex-end",justifyContent:"center",padding:"0"}}>
      <div style={{background:"#0d1b3e",border:"1px solid #1e3a5f",borderRadius:"20px 20px 0 0",width:"100%",maxWidth:520,maxHeight:"88vh",overflowY:"auto",animation:"zoomIn 0.2s ease"}}>
        {/* Header */}
        <div style={{background:"linear-gradient(135deg,#0a1628,#1e3a5f)",padding:"16px 18px 12px",position:"sticky",top:0,zIndex:10,borderBottom:"1px solid #1e3a5f"}}>
          <div style={{display:"flex",alignItems:"center",gap:12,marginBottom:10}}>
            <span style={{fontSize:36}}>{team.flag}</span>
            <div style={{flex:1}}>
              <div style={{color:"#f59e0b",fontWeight:900,fontSize:16}}>{team.name}</div>
              <div style={{color:"#475569",fontSize:12}}>{team.en} · গ্রুপ {team.group} · {bn(team.squad?.length||0)} জন</div>
            </div>
            <button onClick={onClose} style={{background:"#1e3a5f",color:"#94a3b8",width:32,height:32,borderRadius:"50%",fontSize:16,display:"flex",alignItems:"center",justifyContent:"center"}}>✕</button>
          </div>
          {/* Position filter */}
          <div style={{display:"flex",gap:6,overflowX:"auto"}} className="ns">
            {positions.map(p=>(
              <button key={p} onClick={()=>setPosFilter(p)}
                style={{background:posFilter===p?(POS_COLOR[p]||"#f59e0b"):"#0a1628",
                  color:posFilter===p?"#fff":"#64748b",
                  border:"1px solid "+(posFilter===p?(POS_COLOR[p]||"#f59e0b"):"#1e3a5f"),
                  borderRadius:20,padding:"4px 12px",fontSize:11,fontWeight:700,whiteSpace:"nowrap",transition:"all 0.2s"}}>
                {p==="সব"?"সব খেলোয়াড়":POS_LABEL[p]}
                {p!=="সব"&&<span style={{marginLeft:4,opacity:0.8}}>{bn(team.squad.filter(x=>x.pos===p).length)}</span>}
              </button>
            ))}
          </div>
        </div>
        {/* Player list */}
        <div style={{padding:"10px 14px 20px"}}>
          {["GK","DF","MF","FW"].map(pos=>{
            const players = filtered.filter(p=>p.pos===pos);
            if(!players.length) return null;
            return (
              <div key={pos} style={{marginBottom:12}}>
                <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:6}}>
                  <span style={{background:POS_COLOR[pos]+"22",color:POS_COLOR[pos],fontSize:10,padding:"2px 10px",borderRadius:20,fontWeight:900}}>{POS_LABEL[pos]}</span>
                  <div style={{flex:1,height:1,background:"#1e3a5f"}}/>
                  <span style={{color:"#334155",fontSize:10}}>{bn(players.length)} জন</span>
                </div>
                {players.map((p,i)=>(
                  <div key={i} style={{display:"flex",alignItems:"center",gap:10,padding:"7px 8px",borderRadius:8,background:i%2?"rgba(255,255,255,0.02)":"transparent",marginBottom:2}}>
                    <span style={{background:POS_COLOR[pos]+"18",color:POS_COLOR[pos],fontSize:9,fontWeight:900,padding:"2px 6px",borderRadius:6,minWidth:24,textAlign:"center"}}>{pos}</span>
                    <div style={{flex:1,minWidth:0}}>
                      <div style={{color:"#e2e8f0",fontSize:13,fontWeight:600,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{p.n}</div>
                      <div style={{color:"#475569",fontSize:10,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{p.c}</div>
                    </div>
                  </div>
                ))}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function GroupsPage() {
  const [g, setG] = useState("A");
  const [selTeam, setSelTeam] = useState(null);
  const grps = "ABCDEFGHIJKL".split("");
  const teams = WC_TEAMS.filter(t=>t.group===g);
  return (
    <div style={{animation:"fadeUp 0.25s ease"}}>
      {selTeam && <SquadModal team={selTeam} onClose={()=>setSelTeam(null)}/>}
      <div style={{overflowX:"auto",paddingBottom:4,marginBottom:14}} className="ns">
        <div style={{display:"flex",gap:6,width:"max-content"}}>
          {grps.map(gr=>(
            <button key={gr} onClick={()=>setG(gr)}
              style={{background:g===gr?"#f59e0b":"#0f1e35",color:g===gr?"#0a0f1e":"#94a3b8",
                border:"1px solid "+(g===gr?"#f59e0b":"#1e3a5f"),borderRadius:10,
                padding:"8px 14px",fontSize:14,fontWeight:700,minWidth:42,transition:"all 0.2s"}}>
              {gr}
            </button>
          ))}
        </div>
      </div>
      <div style={{background:"#0f1e35",border:"1px solid #1e3a5f",borderRadius:14,overflow:"hidden"}}>
        <div style={{padding:"12px 16px",borderBottom:"1px solid #1e3a5f",display:"flex",justifyContent:"space-between",alignItems:"center"}}>
          <span style={{color:"#f59e0b",fontWeight:700}}>গ্রুপ {g} — {bn(teams.length)} দল</span>
          <span style={{color:"#475569",fontSize:11}}>দল ট্যাপ করুন → স্কোয়াড</span>
        </div>
        {teams.map((t,i)=>(
          <div key={i} onClick={()=>setSelTeam(t)} style={{display:"flex",alignItems:"center",gap:12,padding:"13px 16px",borderBottom:i<teams.length-1?"1px solid #0a1628":"none",background:i%2?"rgba(255,255,255,0.02)":"transparent",cursor:"pointer",transition:"background 0.15s"}}>
            <span style={{fontSize:30}}>{t.flag}</span>
            <div style={{flex:1}}>
              <div style={{color:"#e2e8f0",fontWeight:700}}>{t.name}</div>
              <div style={{color:"#475569",fontSize:11}}>{t.en}</div>
            </div>
            <div style={{display:"flex",gap:4,alignItems:"center"}}>
              {["GK","DF","MF","FW"].map(pos=>(
                <span key={pos} style={{background:POS_COLOR[pos]+"18",color:POS_COLOR[pos],fontSize:9,padding:"1px 5px",borderRadius:4,fontWeight:700}}>
                  {pos} {bn(t.squad?.filter(p=>p.pos===pos).length||0)}
                </span>
              ))}
              <span style={{color:"#3b82f6",fontSize:12,marginLeft:4}}>→</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ══════════════════════════════════════════════════════════
   HISTORY PAGE
══════════════════════════════════════════════════════════ */
const HISTORY = [
  {year:"২০২২",host:"কাতার",winner:"আর্জেন্টিনা",wf:"🇦🇷",runner:"ফ্রান্স",rf:"🇫🇷",score:"৩-৩ (পেনাল্টি ৪-২)",scorer:"এমবাপে (৮)",golden:"মেসি"},
  {year:"২০১৮",host:"রাশিয়া",winner:"ফ্রান্স",wf:"🇫🇷",runner:"ক্রোয়েশিয়া",rf:"🇭🇷",score:"৪-২",scorer:"কেইন (৬)",golden:"মড্রিচ"},
  {year:"২০১৪",host:"ব্রাজিল",winner:"জার্মানি",wf:"🇩🇪",runner:"আর্জেন্টিনা",rf:"🇦🇷",score:"১-০",scorer:"মুলার (৫)",golden:"মেসি"},
  {year:"২০১০",host:"দ. আফ্রিকা",winner:"স্পেন",wf:"🇪🇸",runner:"নেদারল্যান্ডস",rf:"🇳🇱",score:"১-০",scorer:"ফোরলান (৫)",golden:"ফোরলান"},
  {year:"২০০৬",host:"জার্মানি",winner:"ইতালি",wf:"🇮🇹",runner:"ফ্রান্স",rf:"🇫🇷",score:"১-১ (পেনাল্টি)",scorer:"ক্লোসে (৫)",golden:"জিদান"},
  {year:"২০০২",host:"কোরিয়া/জাপান",winner:"ব্রাজিল",wf:"🇧🇷",runner:"জার্মানি",rf:"🇩🇪",score:"২-০",scorer:"রোনালদো (৮)",golden:"অলিভার কান"},
  {year:"১৯৯৮",host:"ফ্রান্স",winner:"ফ্রান্স",wf:"🇫🇷",runner:"ব্রাজিল",rf:"🇧🇷",score:"৩-০",scorer:"সুকার (৬)",golden:"রোনালদো"},
  {year:"১৯৯৪",host:"যুক্তরাষ্ট্র",winner:"ব্রাজিল",wf:"🇧🇷",runner:"ইতালি",rf:"🇮🇹",score:"০-০ (পেনাল্টি)",scorer:"রোমারিও (৬)",golden:"রোমারিও"},
];

function HistoryPage() {
  const [sel, setSel] = useState(null);
  return (
    <div style={{animation:"fadeUp 0.25s ease"}}>
      <div style={{color:"#f59e0b",fontWeight:700,fontSize:15,marginBottom:14}}>📖 বিশ্বকাপের ইতিহাস</div>
      {HISTORY.map((h,i)=>(
        <div key={i} onClick={()=>setSel(sel===i?null:i)}
          style={{background:"#0f1e35",border:`1px solid ${sel===i?"#f59e0b":"#1e3a5f"}`,borderRadius:14,padding:"14px 16px",marginBottom:8,cursor:"pointer",transition:"all 0.2s"}}>
          <div style={{display:"flex",alignItems:"center",gap:12}}>
            <div style={{background:"#060d1f",borderRadius:10,padding:"6px 10px",minWidth:54,textAlign:"center"}}>
              <div style={{color:"#f59e0b",fontWeight:900,fontSize:13,fontFamily:"Orbitron,monospace"}}>{h.year}</div>
            </div>
            <div style={{flex:1}}>
              <div style={{display:"flex",alignItems:"center",gap:6,flexWrap:"wrap",marginBottom:3}}>
                <span style={{fontSize:18}}>{h.wf}</span>
                <span style={{color:"#10b981",fontWeight:700,fontSize:14}}>{h.winner}</span>
                <span style={{color:"#64748b",fontSize:12}}>বনাম</span>
                <span style={{fontSize:18}}>{h.rf}</span>
                <span style={{color:"#94a3b8",fontSize:13}}>{h.runner}</span>
              </div>
              <div style={{color:"#f59e0b",fontWeight:700,fontSize:13}}>{h.score}</div>
            </div>
            <span style={{color:"#334155",fontSize:14}}>{sel===i?"▲":"▼"}</span>
          </div>
          {sel===i && (
            <div style={{marginTop:12,paddingTop:12,borderTop:"1px solid #1e3a5f",display:"grid",gridTemplateColumns:"1fr 1fr",gap:8,animation:"fadeUp 0.2s ease"}}>
              {[["🏟️ আয়োজক",h.host,"#e2e8f0"],["⚽ শীর্ষ গোলদাতা",h.scorer,"#e2e8f0"],["🏅 গোল্ডেন বল",h.golden,"#f59e0b"]].map(([lbl,val,col],j)=>(
                <div key={j} style={{background:"#060d1f",borderRadius:8,padding:"8px 10px",gridColumn:j===2?"1/-1":undefined}}>
                  <div style={{fontSize:10,color:"#64748b",marginBottom:3}}>{lbl}</div>
                  <div style={{fontSize:13,fontWeight:700,color:col}}>{val}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

/* ══════════════════════════════════════════════════════════
   HOME PAGE
══════════════════════════════════════════════════════════ */
function Countdown() {
  const [diff, setDiff] = useState(0);
  useEffect(()=>{
    const target=new Date("2026-06-11T14:00:00Z").getTime();
    const tick=()=>setDiff(Math.max(0,target-Date.now()));
    tick(); const t=setInterval(tick,1000); return()=>clearInterval(t);
  },[]);
  if(diff<=0) return <div style={{color:"#10b981",fontWeight:700,textAlign:"center"}}>🎉 বিশ্বকাপ শুরু হয়েছে!</div>;
  const d=Math.floor(diff/86400000),h=Math.floor(diff%86400000/3600000),m=Math.floor(diff%3600000/60000),s=Math.floor(diff%60000/1000);
  return (
    <div style={{display:"flex",gap:8,justifyContent:"center",flexWrap:"wrap"}}>
      {[[bn(d),"দিন"],[bn(h),"ঘণ্টা"],[bn(m),"মিনিট"],[bn(s),"সেকেন্ড"]].map(([v,l])=>(
        <div key={l} style={{background:"#060d1f",border:"1px solid #1e3a5f",borderRadius:10,padding:"8px 14px",textAlign:"center",minWidth:62}}>
          <div style={{fontSize:22,fontWeight:900,color:"#f59e0b",fontFamily:"Orbitron,monospace"}}>{v}</div>
          <div style={{fontSize:10,color:"#64748b"}}>{l}</div>
        </div>
      ))}
    </div>
  );
}

const PHOTOS=[
  {url:"https://upload.wikimedia.org/wikipedia/commons/thumb/e/e9/Argentina_win_the_FIFA_World_Cup_Qatar_2022_%28cropped%29.jpg/480px-Argentina_win_the_FIFA_World_Cup_Qatar_2022_%28cropped%29.jpg",cap:"🇦🇷 আর্জেন্টিনা ২০২২ চ্যাম্পিয়ন"},
  {url:"https://upload.wikimedia.org/wikipedia/commons/thumb/2/28/2022_FIFA_World_Cup_final%2C_Argentina_v_France_-_20221218_-_Kylian_Mbapp%C3%A9_scores_penalty.jpg/480px-2022_FIFA_World_Cup_final%2C_Argentina_v_France_-_20221218_-_Kylian_Mbapp%C3%A9_scores_penalty.jpg",cap:"২০২২ ফাইনাল — এমবাপের পেনাল্টি গোল"},
  {url:"https://upload.wikimedia.org/wikipedia/commons/thumb/5/5c/2018_FIFA_World_Cup_Final_-_France_v_Croatia_%2841%29.jpg/480px-2018_FIFA_World_Cup_Final_-_France_v_Croatia_%2841%29.jpg",cap:"২০১৮ ফাইনাল — ফ্রান্স বনাম ক্রোয়েশিয়া"},
  {url:"https://upload.wikimedia.org/wikipedia/commons/thumb/e/e7/Germany_win_the_FIFA_World_Cup%21_%2814827091424%29.jpg/480px-Germany_win_the_FIFA_World_Cup%21_%2814827091424%29.jpg",cap:"🇩🇪 জার্মানি ২০১৪ চ্যাম্পিয়ন"},
];

function Gallery() {
  const [cur,setCur]=useState(0);
  const [err,setErr]=useState({});
  useEffect(()=>{const t=setInterval(()=>setCur(p=>(p+1)%PHOTOS.length),4500);return()=>clearInterval(t);},[]);
  return (
    <div style={{borderRadius:16,overflow:"hidden",background:"#0a1628",border:"1px solid #1e3a5f"}}>
      <div style={{position:"relative",height:180}}>
        {PHOTOS.map((p,i)=>(
          <div key={i} style={{position:"absolute",inset:0,opacity:i===cur?1:0,transition:"opacity 1s ease"}}>
            {!err[i]
              ?<img src={p.url} alt={p.cap} onError={()=>setErr(e=>({...e,[i]:true}))} style={{width:"100%",height:"100%",objectFit:"cover",filter:"brightness(0.75)"}}/>
              :<div style={{width:"100%",height:"100%",display:"flex",alignItems:"center",justifyContent:"center",background:"linear-gradient(135deg,#0a1628,#1e3a5f)",fontSize:56}}>⚽</div>
            }
            <div style={{position:"absolute",bottom:0,left:0,right:0,padding:"8px 14px",background:"linear-gradient(transparent,rgba(0,0,0,0.88))",color:"#fbbf24",fontSize:12,fontWeight:600}}>{p.cap}</div>
          </div>
        ))}
      </div>
      <div style={{display:"flex",justifyContent:"center",gap:6,padding:8}}>
        {PHOTOS.map((_,i)=><button key={i} onClick={()=>setCur(i)} style={{width:i===cur?20:8,height:8,borderRadius:4,background:i===cur?"#f59e0b":"#1e3a5f",transition:"all 0.3s",padding:0}}/>)}
      </div>
    </div>
  );
}

function Ticker() {
  const items=["🏆 ফিফা বিশ্বকাপ ২০২৬ — ১১ জুন থেকে শুরু","⚽ ৪৮ দল · ১০৪ ম্যাচ · ৩ আয়োজক দেশ","🇦🇷 বর্তমান চ্যাম্পিয়ন: আর্জেন্টিনা","📍 ফাইনাল: ১৯ জুলাই — MetLife Stadium, NJ","🇧🇩 সব সময় BST (UTC+6) · 🔴 লাইভ ট্যাবে সব লিগের স্কোর"];
  const [i,setI]=useState(0);
  useEffect(()=>{const t=setInterval(()=>setI(p=>(p+1)%items.length),4000);return()=>clearInterval(t);},[]);
  return (
    <div style={{background:"rgba(245,158,11,0.07)",borderBottom:"1px solid rgba(245,158,11,0.12)",padding:"5px 16px",display:"flex",alignItems:"center",gap:10,overflow:"hidden"}}>
      <span style={{background:"#ef4444",color:"#fff",fontSize:9,fontWeight:900,padding:"2px 6px",borderRadius:3,whiteSpace:"nowrap",animation:"pulse 1.5s infinite",flexShrink:0}}>LIVE</span>
      <span style={{fontSize:12,color:"#fbbf24",animation:"slideIn 0.3s ease",whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{items[i]}</span>
    </div>
  );
}

function HomePage({ onGoLive }) {
  const now=Date.now(), wcStart=new Date("2026-06-11T14:00:00Z").getTime();
  const wcActive=now>=wcStart && now<=new Date("2026-07-19T23:59:00Z").getTime();
  const nextMatch=WC_FIXTURES.find(m=>new Date(m.utcDate).getTime()>now);

  return (
    <div style={{animation:"fadeUp 0.25s ease"}}>
      {/* Hero */}
      <div style={{background:"linear-gradient(135deg,#0a1628,#1e3a5f 60%,#0d1b3e)",borderRadius:20,padding:"24px 20px",marginBottom:16,textAlign:"center",border:"1px solid #1e3a5f",position:"relative",overflow:"hidden"}}>
        <div style={{position:"absolute",inset:0,backgroundImage:"radial-gradient(circle at 20% 50%,#f59e0b11,transparent 60%),radial-gradient(circle at 80% 50%,#3b82f611,transparent 60%)"}}/>
        <div style={{position:"relative"}}>
          <div style={{display:"flex",justifyContent:"center",marginBottom:14,animation:"float 4s ease-in-out infinite"}}><FifaLogo size={96}/></div>
          <div style={{fontSize:24,fontWeight:900,color:"#f59e0b",fontFamily:"Bebas Neue,sans-serif",letterSpacing:4,lineHeight:1.1}}>FIFA WORLD CUP 2026</div>
          <div style={{fontSize:14,color:"#93c5fd",fontWeight:600,marginTop:4}}>ফিফা বিশ্বকাপ ২০২৬</div>
          <div style={{fontSize:12,color:"#64748b",marginTop:2}}>যুক্তরাষ্ট্র · কানাডা · মেক্সিকো · ১১ জুন — ১৯ জুলাই</div>
        </div>
      </div>

      {/* WC live banner */}
      {wcActive && (
        <div style={{background:"linear-gradient(135deg,#1a0505,#1e3a5f)",border:"2px solid #ef4444",borderRadius:16,padding:"14px 16px",marginBottom:16,animation:"lb 2s infinite"}}>
          <div style={{display:"flex",alignItems:"center",gap:10,flexWrap:"wrap"}}>
            <span style={{background:"#ef4444",color:"#fff",fontSize:11,padding:"3px 10px",borderRadius:20,fontWeight:900,animation:"pulse 1.5s infinite"}}>🔴 LIVE</span>
            <div style={{flex:1}}>
              <div style={{color:"#fbbf24",fontWeight:700,fontSize:14}}>বিশ্বকাপ এখন চলছে!</div>
              <div style={{color:"#94a3b8",fontSize:12}}>লাইভ স্কোর দেখতে 🔴 লাইভ ট্যাব-এ যান</div>
            </div>
            <button onClick={onGoLive} style={{background:"#ef4444",color:"#fff",padding:"8px 16px",borderRadius:10,fontSize:12,fontWeight:700}}>লাইভ →</button>
          </div>
        </div>
      )}

      {/* Countdown */}
      {!wcActive && now<wcStart && (
        <div style={{background:"#0f1e35",border:"1px solid #1e3a5f",borderRadius:16,padding:"16px",marginBottom:16}}>
          <div style={{color:"#f59e0b",fontWeight:700,fontSize:13,textAlign:"center",marginBottom:12}}>⏱️ বিশ্বকাপ শুরু হতে আর মাত্র</div>
          <Countdown/>
        </div>
      )}

      {/* Next WC match */}
      {nextMatch && !wcActive && (
        <div style={{marginBottom:16}}>
          <div style={{color:"#f59e0b",fontWeight:700,fontSize:13,marginBottom:10}}>📅 পরবর্তী বিশ্বকাপ ম্যাচ</div>
          <WcFixtureCard m={nextMatch}/>
        </div>
      )}

      {/* Photo gallery */}
      <div style={{marginBottom:16}}>
        <div style={{color:"#f59e0b",fontWeight:700,fontSize:13,marginBottom:10}}>📸 স্মরণীয় মুহূর্ত</div>
        <Gallery/>
      </div>

      {/* Live promo */}
      <button onClick={onGoLive} style={{width:"100%",background:"linear-gradient(135deg,#0f2d52,#1e3a5f)",border:"1px solid #3b82f6",borderRadius:16,padding:"16px",marginBottom:16,display:"flex",alignItems:"center",gap:12,textAlign:"left"}}>
        <span style={{fontSize:32}}>🌐</span>
        <div style={{flex:1}}>
          <div style={{color:"#60a5fa",fontWeight:700,fontSize:14}}>লাইভ লিগ স্কোর →</div>
          <div style={{color:"#94a3b8",fontSize:12,marginTop:2}}>EPL · La Liga · Serie A · Bundesliga · UCL এবং আরো</div>
          <div style={{color:"#475569",fontSize:11,marginTop:2}}>গোল · কার্ড · লাইনআপ · খেলোয়াড় পরিবর্তন সব তথ্য</div>
        </div>
        <span style={{color:"#60a5fa",fontSize:22,flexShrink:0}}>→</span>
      </button>

      {/* Champions grid */}
      <div>
        <div style={{color:"#f59e0b",fontWeight:700,fontSize:13,marginBottom:10}}>🏆 সর্বোচ্চ বিশ্বকাপ বিজয়ী</div>
        <div style={{display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:8}}>
          {[["🇧🇷","ব্রাজিল",5],["🇩🇪","জার্মানি",4],["🇮🇹","ইতালি",4],["🇦🇷","আর্জেন্টিনা",3],["🇫🇷","ফ্রান্স",2],["🇺🇾","উরুগুয়ে",2],["🏴󠁧󠁢󠁥󠁮󠁧󠁿","ইংল্যান্ড",1],["🇪🇸","স্পেন",1]].map(([f,c,w])=>(
            <div key={c} style={{background:"#0f1e35",border:"1px solid #1e3a5f",borderRadius:12,padding:"10px 6px",textAlign:"center"}}>
              <div style={{fontSize:24}}>{f}</div>
              <div style={{fontSize:10,color:"#e2e8f0",fontWeight:600,marginTop:3}}>{c}</div>
              <div style={{fontSize:11,fontWeight:900,color:"#f59e0b"}}>{w}× 🏆</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ══════════════════════════════════════════════════════════
   TABS & MAIN APP
══════════════════════════════════════════════════════════ */
const TABS=[
  {id:"home",    icon:"🏠", label:"হোম"},
  {id:"live",    icon:"🔴", label:"লাইভ"},
  {id:"schedule",icon:"📅", label:"সূচি"},
  {id:"groups",  icon:"🗂️",label:"গ্রুপ"},
  {id:"history", icon:"📖", label:"ইতিহাস"},
];

export default function App() {
  const [tab, setTab] = useState("home");
  return (
    <div style={{fontFamily:"'Noto Sans Bengali',sans-serif",background:"#020810",minHeight:"100vh",color:"#e2e8f0",maxWidth:680,margin:"0 auto"}}>
      <style>{CSS}</style>

      {/* HEADER */}
      <header style={{background:"linear-gradient(180deg,#05101f,#0d1b3e)",borderBottom:"2px solid #f59e0b",position:"sticky",top:0,zIndex:200,boxShadow:"0 4px 32px rgba(0,0,0,0.8)"}}>
        <div style={{display:"flex",alignItems:"center",gap:12,padding:"10px 16px 0"}}>
          <div style={{animation:"float 4s ease-in-out infinite",flexShrink:0}}><FifaLogo size={50}/></div>
          <div style={{flex:1,minWidth:0}}>
            <div style={{fontSize:16,fontWeight:900,color:"#f59e0b",fontFamily:"Bebas Neue,sans-serif",letterSpacing:3,lineHeight:1.1}}>FIFA WORLD CUP 2026</div>
            <div style={{fontSize:11,color:"#60a5fa",marginTop:1}}>যুক্তরাষ্ট্র · কানাডা · মেক্সিকো</div>
            <div style={{fontSize:10,color:"#64748b"}}>🇧🇩 BST (UTC+6) · football-data.org</div>
          </div>
          <div style={{background:"linear-gradient(135deg,#f59e0b,#d97706)",color:"#0a0f1e",padding:"5px 10px",borderRadius:20,fontSize:10,fontWeight:900,textAlign:"center",lineHeight:1.5,flexShrink:0}}>🇧🇩<br/>বাংলা</div>
        </div>
        <Ticker/>
        <nav style={{display:"flex",overflowX:"auto",background:"rgba(0,0,0,0.35)"}} className="ns">
          {TABS.map(t=>(
            <button key={t.id} onClick={()=>setTab(t.id)}
              style={{flex:1,minWidth:56,background:tab===t.id?"linear-gradient(180deg,#f59e0b,#d97706)":"transparent",color:tab===t.id?"#0a0f1e":"#64748b",padding:"9px 0",display:"flex",flexDirection:"column",alignItems:"center",gap:1,fontSize:10,fontWeight:tab===t.id?700:400,transition:"all 0.2s",position:"relative"}}>
              <span style={{fontSize:15}}>{t.icon}</span>
              <span>{t.label}</span>
              {t.id==="live"&&tab!=="live"&&(
                <span style={{position:"absolute",top:4,right:"calc(50% - 22px)",background:"#ef4444",color:"#fff",borderRadius:20,padding:"1px 5px",fontSize:8,fontWeight:900,animation:"pulse 2s infinite"}}>LIVE</span>
              )}
            </button>
          ))}
        </nav>
      </header>

      <main style={{padding:"1rem 0.8rem 5.5rem"}}>
        {tab==="home"     && <HomePage onGoLive={()=>setTab("live")}/>}
        {tab==="live"     && <LivePage/>}
        {tab==="schedule" && <SchedulePage/>}
        {tab==="groups"   && <GroupsPage/>}
        {tab==="history"  && <HistoryPage/>}
      </main>

      {/* Bottom nav */}
      <nav style={{position:"fixed",bottom:0,left:"50%",transform:"translateX(-50%)",width:"100%",maxWidth:680,background:"#05101f",borderTop:"1px solid #1e3a5f",display:"flex",zIndex:200,boxShadow:"0 -4px 24px rgba(0,0,0,0.8)"}}>
        {TABS.map(t=>(
          <button key={t.id} onClick={()=>setTab(t.id)}
            style={{flex:1,background:"transparent",color:tab===t.id?"#f59e0b":"#334155",padding:"10px 0",display:"flex",flexDirection:"column",alignItems:"center",gap:2,fontSize:9,transition:"color 0.2s",position:"relative"}}>
            {tab===t.id&&<span style={{position:"absolute",top:0,left:"50%",transform:"translateX(-50%)",width:28,height:3,background:"#f59e0b",borderRadius:"0 0 4px 4px"}}/>}
            <span style={{fontSize:19}}>{t.icon}</span>
            <span style={{fontWeight:tab===t.id?700:400}}>{t.label}</span>
          </button>
        ))}
      </nav>

      <footer style={{borderTop:"1px solid #0a1628",padding:"1rem",textAlign:"center",color:"#1e3a5f",fontSize:11,marginBottom:60}}>
        ⚽ FIFA World Cup 2026 বাংলা · Powered by football-data.org · 🇧🇩 BST
      </footer>
    </div>
  );
}
