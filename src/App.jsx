import React, { useState, useEffect, useRef } from 'react';

const SHEET_ID = "1HYPYCVjFMIZk4A3Cyihd1l-Y9lg-wlSzXutniatOQvU";
const GID = "721718183";
const CSV_URL = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/gviz/tq?tqx=out:csv&gid=${GID}`;

const TH_MO = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
const DAY_MS = 86400000;
const DAY_WIDTH = 32;
const ROW_HEIGHT = 48;

const CAT_COLORS = [
  { bg: '#f59e0b', text: '#b45309' },
  { bg: '#10b981', text: '#047857' },
  { bg: '#6366f1', text: '#4338ca' },
  { bg: '#ec4899', text: '#be185d' },
  { bg: '#0ea5e9', text: '#0369a1' }
];

const formatThaiDate = (date) => {
  if (!date) return '';
  return `${date.getDate()} ${TH_MO[date.getMonth()]} ${date.getFullYear()}`;
};

const parseYMD = (s) => {
  if (!s) return null;
  let m = s.match(/(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})/);
  if (m) return new Date(+m[1], +m[2] - 1, +m[3]);
  m = s.match(/(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{4})/);
  if (m) return new Date(+m[3], +m[2] - 1, +m[1]);
  return null;
};

const parseDateCell = (s) => {
  if (!s) return null;
  let parts = s.split(/→|->|\s[–—]\s|\s-\s/);
  let a = parseYMD(parts[0]);
  let b = parts.length > 1 ? parseYMD(parts[1]) : a;
  if (!a && b) a = b;
  if (a && !b) b = a;
  if (!a || !b) return null;
  return a > b ? { start: b, end: a } : { start: a, end: b };
};

const parseCSV = (text) => {
  const rows = [];
  let i = 0, f = '', row = [], q = false;
  while (i < text.length) {
    const c = text[i];
    if (q) {
      if (c === '"') { if (text[i + 1] === '"') { f += '"'; i += 2; continue; } q = false; i++; continue; }
      f += c; i++; continue;
    }
    if (c === '"') { q = true; i++; continue; }
    if (c === ',') { row.push(f); f = ''; i++; continue; }
    if (c === '\r') { i++; continue; }
    if (c === '\n') { row.push(f); rows.push(row); row = []; f = ''; i++; continue; }
    f += c; i++;
  }
  if (f.length || row.length) { row.push(f); rows.push(row); }
  return rows;
};

export default function App() {
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedTask, setSelectedTask] = useState(null);
  const [collapsedCats, setCollapsedCats] = useState(new Set());

  const leftListRef = useRef(null);
  const rightGridRef = useRef(null);
  const rightHeaderRef = useRef(null);

  useEffect(() => {
    fetch(CSV_URL)
        .then(res => res.text())
        .then(text => {
          const rows = parseCSV(text);
          if (rows.length < 2) return;

          const header = rows[0].map(h => String(h).trim().toLowerCase());
          const ci = header.findIndex(h => h.includes('ประเภท'));
          const ni = header.findIndex(h => h.includes('งาน'));
          const di = header.findIndex(h => h.includes('date') || h.includes('วันที่'));

          let parsedTasks = [];
          let idCounter = 0;

          for (let r = 1; r < rows.length; r++) {
            const row = rows[r];
            if (!row || !row[ni]) continue;

            const dr = parseDateCell(row[di]);
            if (!dr) continue;

            parsedTasks.push({
              id: idCounter++,
              cat: row[ci >= 0 ? ci : 0] || 'ทั่วไป',
              name: row[ni >= 0 ? ni : 1],
              start: dr.start,
              end: dr.end,
              duration: Math.round((dr.end - dr.start) / DAY_MS) + 1
            });
          }

          setTasks(parsedTasks);
          setLoading(false);
        })
        .catch(err => {
          console.error("Failed to load data:", err);
          setLoading(false);
        });
  }, []);

  const handleRightScroll = () => {
    if (leftListRef.current && rightGridRef.current) {
      leftListRef.current.scrollTop = rightGridRef.current.scrollTop;
    }
    if (rightHeaderRef.current && rightGridRef.current) {
      rightHeaderRef.current.scrollLeft = rightGridRef.current.scrollLeft;
    }
  };

  const handleLeftScroll = () => {
    if (rightGridRef.current && leftListRef.current) {
      rightGridRef.current.scrollTop = leftListRef.current.scrollTop;
    }
  };

  const toggleCat = (catName) => {
    setCollapsedCats(prev => {
      const newSet = new Set(prev);
      if (newSet.has(catName)) newSet.delete(catName);
      else newSet.add(catName);
      return newSet;
    });
  };

  if (loading) return <div className="p-10 text-center text-gray-500 font-medium">กำลังโหลดข้อมูลแผนงาน...</div>;
  if (tasks.length === 0) return <div className="p-10 text-center text-red-500 font-medium">ไม่พบข้อมูล หรือรูปแบบวันที่ไม่ถูกต้อง</div>;

  const catMap = new Map();
  tasks.forEach(t => {
    if (!catMap.has(t.cat)) catMap.set(t.cat, []);
    catMap.get(t.cat).push(t);
  });

  let catColorIndex = 0;
  const colorOf = {};
  catMap.forEach((_, catName) => {
    colorOf[catName] = CAT_COLORS[catColorIndex % CAT_COLORS.length];
    catColorIndex++;
  });

  const visibleTasks = tasks.filter(t => !collapsedCats.has(t.cat));

  const activeDateMap = new Map();
  visibleTasks.forEach(t => {
    let current = new Date(t.start.getTime());
    while (current <= t.end) {
      activeDateMap.set(current.getTime(), new Date(current.getTime()));
      current.setDate(current.getDate() + 1);
    }
  });

  const activeDates = Array.from(activeDateMap.values()).sort((a, b) => a - b);
  const totalDays = activeDates.length;
  const gridWidth = totalDays * DAY_WIDTH;
  const leftPanelWidth = 340;

  const displayList = [];
  let rowIdx = 0;
  catMap.forEach((tasksInCat, catName) => {
    const isCollapsed = collapsedCats.has(catName);
    displayList.push({ type: 'cat', name: catName, color: colorOf[catName], rowIdx: rowIdx++, isCollapsed });

    if (!isCollapsed) {
      tasksInCat.forEach(t => {
        t.color = colorOf[catName];
        displayList.push({ type: 'task', task: t, rowIdx: rowIdx++ });
      });
    }
  });

  const daysHeader = [];
  const monthsHeader = [];
  let currentMonthStartIdx = 0;

  for (let i = 0; i < activeDates.length; i++) {
    const d = activeDates[i];
    const isLast = i === activeDates.length - 1;
    const nextD = isLast ? null : activeDates[i + 1];

    daysHeader.push(
        <div key={`day-${i}`} className="flex items-center justify-center text-[11px] border-r border-gray-200 shrink-0 text-gray-600 bg-white" style={{ width: DAY_WIDTH }}>
          {d.getDate()}
        </div>
    );

    if (isLast || d.getMonth() !== nextD.getMonth()) {
      const span = i - currentMonthStartIdx + 1;
      monthsHeader.push(
          <div key={`mo-${i}`} className="flex items-center pl-3 text-[12px] font-bold text-gray-800 border-r border-gray-200 shrink-0 truncate bg-gray-50" style={{ width: span * DAY_WIDTH }}>
            {TH_MO[d.getMonth()]} {d.getFullYear()}
          </div>
      );
      currentMonthStartIdx = i + 1;
    }
  }

  return (
      <div className="h-screen w-full bg-[#f8fafc] p-4 md:p-8 box-border overflow-hidden flex flex-col font-sans text-gray-800">

        <style>{`
        .no-scrollbar::-webkit-scrollbar { display: none; }
        .no-scrollbar { -ms-overflow-style: none; scrollbar-width: none; }
      `}</style>

        {/* จุดแก้ไขที่ 1 และ 2: เปลี่ยนชื่อหัวข้อหลักของหน้าเว็บ */}
        <div className="mb-4 px-2 shrink-0">
          <h1 className="text-2xl font-bold text-gray-900">🗓️ แผนผังระยะเวลาการทำงาน</h1>
          <p className="text-sm text-gray-500 mt-1">Gantt Chart</p>
        </div>

        <div className="bg-white border border-gray-300 shadow-sm rounded-xl overflow-hidden relative flex-1 flex flex-row">

          <div className="w-[340px] flex flex-col shrink-0 border-r-2 border-gray-300 relative z-20 shadow-[4px_0_15px_rgba(0,0,0,0.05)] bg-white">
            <div className="h-[70px] shrink-0 border-b-2 border-gray-200 flex items-center px-4 text-xs font-bold text-gray-500 tracking-wider uppercase bg-white">
              รายการงาน (Tasks)
            </div>

            <div className="flex-1 overflow-y-auto overflow-x-hidden no-scrollbar"
                 ref={leftListRef}
                 onScroll={handleLeftScroll}>
              <div className="flex flex-col">
                {displayList.map((item, i) => {
                  if (item.type === 'cat') {
                    return (
                        <div key={`cat-${i}`}
                             onClick={() => toggleCat(item.name)}
                             className="flex items-center justify-between h-[48px] px-4 bg-gray-100 border-b border-gray-200 font-bold text-[13px] text-gray-700 cursor-pointer hover:bg-gray-200 transition-colors select-none shrink-0">
                          <div className="flex items-center overflow-hidden">
                            <div className="w-2.5 h-2.5 rounded-full mr-3 shrink-0 shadow-sm" style={{ backgroundColor: item.color.bg }}></div>
                            <span className="truncate">{item.name}</span>
                          </div>
                          <span className="text-gray-400 text-xs ml-2 shrink-0">
                        {item.isCollapsed ? '▼' : '▲'}
                      </span>
                        </div>
                    );
                  }
                  const { task } = item;
                  const isEvenRow = item.rowIdx % 2 === 0;
                  return (
                      <div key={`task-${task.id}`}
                           onClick={() => setSelectedTask(task)}
                           className={`flex items-center h-[48px] px-4 border-b border-gray-100 hover:bg-blue-50 transition-colors cursor-pointer group shrink-0 ${isEvenRow ? 'bg-white' : 'bg-gray-50/50'}`}>
                        <span className="truncate text-[13px] text-gray-600 group-hover:text-gray-900 transition-colors pl-5">{task.name}</span>
                      </div>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="flex-1 flex flex-col overflow-hidden bg-white">
            {activeDates.length === 0 && (
                <div className="flex items-center justify-center h-full w-full text-gray-400 text-sm bg-gray-50/50">
                  ซ่อนงานทั้งหมดอยู่
                </div>
            )}

            {activeDates.length > 0 && (
                <>
                  <div className="h-[70px] shrink-0 border-b-2 border-gray-200 overflow-hidden flex flex-col bg-white"
                       ref={rightHeaderRef}>
                    <div className="flex h-9 w-max border-b border-gray-200">{monthsHeader}</div>
                    <div className="flex h-8 w-max">{daysHeader}</div>
                  </div>

                  <div className="flex-1 overflow-auto"
                       ref={rightGridRef}
                       onScroll={handleRightScroll}>

                    <div className="relative" style={{ width: gridWidth, height: displayList.length * ROW_HEIGHT }}>
                      {displayList.map((item, i) => {
                        const isEvenRow = item.rowIdx % 2 === 0;
                        return (
                            <div key={`bg-row-${i}`}
                                 className={`absolute w-full border-b border-gray-100 pointer-events-none ${isEvenRow ? 'bg-transparent' : 'bg-slate-50/50'}`}
                                 style={{ top: i * ROW_HEIGHT, height: ROW_HEIGHT }}>
                            </div>
                        );
                      })}

                      <div className="absolute top-0 left-0 bottom-0 pointer-events-none flex" style={{ width: gridWidth }}>
                        {activeDates.map((_, i) => (
                            <div key={`grid-col-${i}`} className="h-full border-r border-gray-100 shrink-0 bg-transparent" style={{ width: DAY_WIDTH }} />
                        ))}
                      </div>

                      {displayList.filter(item => item.type === 'task').map((item) => {
                        const { task } = item;
                        const startIdx = activeDates.findIndex(d => d.getTime() === task.start.getTime());
                        if (startIdx === -1) return null;

                        const spanCount = activeDates.filter(d => d >= task.start && d <= task.end).length;
                        const startX = startIdx * DAY_WIDTH;
                        const width = spanCount * DAY_WIDTH;
                        const topY = item.rowIdx * ROW_HEIGHT + 10;

                        return (
                            <div key={`bar-${task.id}`}
                                 title={task.name}
                                 onClick={() => setSelectedTask(task)}
                                 className="absolute h-[28px] rounded-md shadow-sm cursor-pointer hover:shadow-md hover:brightness-110 z-10 transition-all border border-black/5"
                                 style={{ left: startX + 2, width: width - 4, top: topY, backgroundColor: task.color.bg }}>
                            </div>
                        );
                      })}
                    </div>
                  </div>
                </>
            )}
          </div>
        </div>

        {selectedTask && (
            <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-in fade-in duration-200" onClick={() => setSelectedTask(null)}>
              <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden" onClick={e => e.stopPropagation()}>
                <div className="px-6 py-4 border-b border-gray-100 flex justify-between items-start" style={{ borderTop: `4px solid ${selectedTask.color.bg}` }}>
                  <div>
                <span className="inline-block px-2.5 py-1 rounded-full text-[11px] font-bold mb-2" style={{ backgroundColor: `${selectedTask.color.bg}20`, color: selectedTask.color.text }}>
                  {selectedTask.cat}
                </span>
                    <h3 className="text-lg font-bold text-gray-900 leading-tight">{selectedTask.name}</h3>
                  </div>
                  <button onClick={() => setSelectedTask(null)} className="text-gray-400 hover:text-gray-700 bg-gray-50 hover:bg-gray-100 rounded-full p-1.5 transition-colors">
                    <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
                  </button>
                </div>
                <div className="p-6 space-y-5">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="bg-gray-50 p-3 rounded-xl border border-gray-200">
                      <p className="text-[11px] font-bold text-gray-400 uppercase tracking-wider mb-1">📅 วันที่เริ่ม</p>
                      <p className="text-sm font-semibold text-gray-800">{formatThaiDate(selectedTask.start)}</p>
                    </div>
                    <div className="bg-gray-50 p-3 rounded-xl border border-gray-200">
                      <p className="text-[11px] font-bold text-gray-400 uppercase tracking-wider mb-1">🏁 วันที่สิ้นสุด</p>
                      <p className="text-sm font-semibold text-gray-800">{formatThaiDate(selectedTask.end)}</p>
                    </div>
                  </div>
                  <div className="bg-blue-50/50 border border-blue-200 p-4 rounded-xl flex items-center justify-between">
                    <span className="text-sm font-medium text-blue-800">⏱️ จำนวนวันที่ทำงานรวม</span>
                    <span className="text-lg font-bold text-blue-600">{selectedTask.duration} วัน</span>
                  </div>
                </div>
                <div className="px-6 py-4 bg-gray-50 border-t border-gray-100 flex justify-end">
                  <button onClick={() => setSelectedTask(null)} className="px-5 py-2 bg-white border border-gray-300 text-gray-700 text-sm font-bold rounded-lg hover:bg-gray-100 hover:border-gray-400 transition-colors shadow-sm">
                    ปิดหน้าต่าง
                  </button>
                </div>
              </div>
            </div>
        )}

      </div>
  );
}