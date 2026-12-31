
import React, {useState, useEffect} from 'react';
import L from 'leaflet';
import {MapContainer, TileLayer, Marker, Popup, Polyline} from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import {
 onAuthStateChanged,
 createUserWithEmailAndPassword,
 signInWithEmailAndPassword,
 signOut
} from 'firebase/auth';
import {doc, onSnapshot, setDoc} from 'firebase/firestore';
import {auth, db, firebaseReady} from './firebase';
import {createRoot} from 'react-dom/client';
import {
 LayoutDashboard, CalendarDays, MapPinned, Utensils, Shirt,
 ListChecks, Wallet, Settings, Plus, MapPin, Clock,
 Navigation, Trash2, Check, ChevronRight, Coffee,
 CloudSun, Sparkles, ExternalLink, X, Save, Menu,
 Route, Heart, BedDouble, LogOut, UserRound
} from 'lucide-react';
import './style.css';

// DỮ LIỆU KHỞI TẠO TRỐNG
const initial = {
 trip: {
  name: '',
  start: '',
  end: '',
  people: 2,
  hotel: '',
  transport: ''
 },
 days: [],
 outfits: [],
 checklist: [],
 expenses: []
};

const money = n =>
 new Intl.NumberFormat('vi-VN').format(Number(n) || 0) + ' ₫';

const dateText = s => {
 if (!s) return 'Chưa thiết lập ngày';
 const d = new Date(s + 'T12:00:00');
 if (Number.isNaN(d.getTime())) return 'Chưa thiết lập ngày';
 return d.toLocaleDateString('vi-VN', {
  weekday: 'long',
  day: '2-digit',
  month: '2-digit',
  year: 'numeric'
 });
};

function App() {
 const [user, setUser] = useState(null);
 const [authReady, setAuthReady] = useState(false);

 useEffect(() => {
  if (!firebaseReady) {
   setAuthReady(true);
   return;
  }

  return onAuthStateChanged(auth, u => {
   setUser(u);
   setAuthReady(true);
  });
 }, []);

 if (!firebaseReady) {
  return (
   <div className="auth-screen">
    <div className="auth-card">
     <div className="brand-mark auth-mark">DL</div>
     <h1>Da Lat Trip Planner</h1>
     <p>Chưa kết nối được cấu hình Firebase.</p>
     <div className="auth-error">
      Vui lòng kiểm tra 6 biến môi trường Firebase trên Vercel.
     </div>
    </div>
   </div>
  );
 }

 if (!authReady) {
  return (
   <div className="auth-screen">
    <div className="auth-card">Đang kết nối tài khoản…</div>
   </div>
  );
 }

 if (!user) return <AuthScreen />;

 return <PlannerApp uid={user.uid} email={user.email || ''} />;
}

function AuthScreen() {
 const [mode, setMode] = useState('login');
 const [email, setEmail] = useState('');
 const [password, setPassword] = useState('');
 const [busy, setBusy] = useState(false);
 const [error, setError] = useState('');

 const submit = async e => {
  e.preventDefault();
  setBusy(true);
  setError('');

  try {
   if (mode === 'signup') {
    await createUserWithEmailAndPassword(auth, email, password);
   } else {
    await signInWithEmailAndPassword(auth, email, password);
   }
  } catch (err) {
   setError(
    err.code === 'auth/email-already-in-use'
     ? 'Email này đã được đăng ký.'
     : err.code === 'auth/invalid-credential'
      ? 'Email hoặc mật khẩu chưa đúng.'
      : err.message
   );
  } finally {
   setBusy(false);
  }
 };

 return (
  <div className="auth-screen">
   <form className="auth-card" onSubmit={submit}>
    <div className="brand-mark auth-mark">DL</div>
    <span className="eyebrow">YOUR PERSONAL TRAVEL JOURNAL</span>
    <h1>Da Lat Trip Planner</h1>
    <p>Đăng nhập để đồng bộ lịch trình trên điện thoại và máy tính.</p>

    <label className="field">
     Email
     <input
      type="email"
      required
      value={email}
      onChange={e => setEmail(e.target.value)}
      placeholder="you@example.com"
     />
    </label>

    <label className="field">
     Mật khẩu
     <input
      type="password"
      required
      minLength="6"
      value={password}
      onChange={e => setPassword(e.target.value)}
      placeholder="Ít nhất 6 ký tự"
     />
    </label>

    {error && <div className="auth-error">{error}</div>}

    <button className="primary auth-submit" disabled={busy}>
     {busy
      ? 'Đang xử lý…'
      : mode === 'signup'
       ? 'Tạo tài khoản'
       : 'Đăng nhập'}
    </button>

    <button
     type="button"
     className="text-btn auth-switch"
     onClick={() => {
      setMode(mode === 'login' ? 'signup' : 'login');
      setError('');
     }}
    >
     {mode === 'login'
      ? 'Chưa có tài khoản? Đăng ký'
      : 'Đã có tài khoản? Đăng nhập'}
    </button>
   </form>
  </div>
 );
}

function PlannerApp({uid, email}) {
 const storageKey = 'dalat-trip-data-' + uid;

 const [data, setData] = useState(initial);
//  const [data, setData] = useState(() => {
//   try {
//    return JSON.parse(localStorage.getItem(storageKey)) || initial;
//   } catch {
//    return initial;
//   }
//  });

 const [page, setPage] = useState('Tổng quan');
 const [activeDay, setActiveDay] = useState(0);
 const [modal, setModal] = useState(null);
 const [mobile, setMobile] = useState(false);
 const [toast, setToast] = useState('');
 const [accountOpen, setAccountOpen] = useState(false);
 const [cloudState, setCloudState] = useState('Đang tải dữ liệu…');
 const [cloudLoaded, setCloudLoaded] = useState(false);

 
 // TẢI DỮ LIỆU TỪ FIREBASE


// TẢI VÀ ĐỒNG BỘ DỮ LIỆU FIREBASE REALTIME
useEffect(() => {
  const ref = doc(db, 'sharedTrips', 'dalat-main');
  let creating = false;

  const unsubscribe = onSnapshot(
    ref,
    async (snap) => {
      try {
        if (snap.exists()) {
          setData(snap.data().payload || initial);
          setCloudState('Đã đồng bộ real-time');
          setCloudLoaded(true);
        } else if (!creating) {
          // Chưa có chuyến đi chung: tạo dữ liệu trống
          creating = true;

          await setDoc(ref, {
            payload: initial,
            updatedAt: Date.now()
          });

          setData(initial);
          setCloudState('Đã tạo chuyến đi chung');
          setCloudLoaded(true);
        }
      } catch (e) {
        setCloudState('Lỗi đồng bộ: ' + e.message);
      }
    },
    (error) => {
      setCloudState('Lỗi Firebase: ' + error.message);
      setCloudLoaded(false);
    }
  );

  return () => unsubscribe();
}, []);

 // TỰ ĐỘNG LƯU LÊN FIREBASE
//  useEffect(() => {
//   if (!uid || !cloudLoaded) return;

//   setCloudState('Đang lưu…');

//   const t = setTimeout(async () => {
//    try {
//     await setDoc(
//      doc(db, 'users', uid, 'trips', 'main'),
//      {
//       payload: data,
//       updatedAt: Date.now()
//      }
//     );

//     setCloudState('Đã đồng bộ Firebase');
//    } catch (e) {
//     setCloudState('Lỗi đồng bộ: ' + e.message);
//    }
//   }, 900);

//   return () => clearTimeout(t);
//  }, [data, uid, cloudLoaded]);

useEffect(() => {
  if (!uid || !cloudLoaded) return;

  setCloudState('Đang lưu…');

  const t = setTimeout(async () => {
    try {
      await setDoc(
        doc(db, 'sharedTrips', 'dalat-main'),
        {
          payload: data,
          updatedAt: Date.now()
        }
      );

      setCloudState('Đã đồng bộ real-time');
    } catch (e) {
      setCloudState('Lỗi đồng bộ: ' + e.message);
    }
  }, 900);

  return () => clearTimeout(t);
}, [data, uid, cloudLoaded]);

 const notify = message => {
  setToast(message);
  setTimeout(() => setToast(''), 2200);
 };

 const updateTrip = (key, value) => {
  setData(d => ({
   ...d,
   trip: {...d.trip, [key]: value}
  }));
 };

 const days = data.days || [];
 const day = days[activeDay] || days[0];

 const updateDay = (id, fn) => {
  if (!day) return;

  setData(d => ({
   ...d,
   days: d.days.map(x =>
    x.id === day.id
     ? {...x, slots: x.slots.map(s => s.id === id ? fn(s) : s)}
     : x
   )
  }));
 };

 const addDay = () => {
  setModal({type: 'newDay'});
 };

 const addSlot = () => {
  if (!day) {
   notify('Hãy thêm ngày trước.');
   return;
  }

  const s = {
   id: 's' + Date.now(),
   start: '14:00',
   end: '16:00',
   kind: 'Tham quan',
   title: 'Khung giờ mới',
   selected: '',
   options: []
  };

  setData(d => ({
   ...d,
   days: d.days.map(x =>
    x.id === day.id
     ? {...x, slots: [...x.slots, s]}
     : x
   )
  }));

  setModal({type: 'slot', slot: s});
 };

 const addOption = slot => setModal({type: 'option', slot});

 const allOptions = days.flatMap(d =>
  d.slots.flatMap(s =>
   s.options.map(o => ({
    ...o,
    selected: o.id === s.selected,
    day: d.date,
    slot: s.start
   }))
  )
 );

 const selectedPlaces = allOptions.filter(o => o.selected);

 const mapUrl = o =>
  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(o.address || o.name)}`;

 const routeUrl = () => {
  const q = selectedPlaces.map(o => o.address || o.name);
  return q.length
   ? `https://www.google.com/maps/dir/${q.map(encodeURIComponent).join('/')}/`
   : 'https://www.google.com/maps/search/?api=1&query=Da+Lat';
 };

 const nav = [
  ['Tổng quan', LayoutDashboard],
  ['Lịch trình', CalendarDays],
  ['Địa điểm & Bản đồ', MapPinned],
  ['Ăn uống', Utensils],
  ['Trang phục', Shirt],
  ['Checklist', ListChecks],
  ['Ngân sách', Wallet]
 ];

 const tripDays = days.length;
 const budget = data.expenses.reduce((a, e) => a + (+e.planned || 0), 0);
 const spent = data.expenses.reduce((a, e) => a + (+e.actual || 0), 0);

 const saveModal = v => {
  if (modal.type === 'newDay') {
   const newDate = v.date;

   if (!newDate) {
    notify('Vui lòng chọn ngày.');
    return;
   }

   setData(d => ({
    ...d,
    trip: {
     ...d.trip,
     start: d.trip.start || newDate,
     end: newDate
    },
    days: [
     ...d.days,
     {
      id: 'd' + Date.now(),
      date: newDate,
      slots: []
     }
    ]
   }));

   setActiveDay(days.length);
  }

  else if (modal.type === 'option' || modal.type === 'editOption') {
   updateDay(modal.slot.id, s => ({
    ...s,
    options: modal.type === 'option'
     ? [...s.options, v]
     : s.options.map(o => o.id === v.id ? v : o),
    selected: s.selected || v.id
   }));
  }

  else if (modal.type === 'slot' || modal.type === 'editSlot') {
   if (!day) return;

   setData(d => ({
    ...d,
    days: d.days.map(x =>
     x.id === day.id
      ? {
       ...x,
       slots: modal.type === 'slot'
        ? x.slots.map(s => s.id === v.id ? v : s)
        : x.slots.map(s => s.id === v.id ? v : s)
      }
      : x
    )
   }));
  }

  else if (modal.type === 'outfit') {
   setData(d => ({...d, outfits: [...d.outfits, v]}));
  }

  else if (modal.type === 'check') {
   setData(d => ({...d, checklist: [...d.checklist, v]}));
  }

  else if (modal.type === 'expense') {
   setData(d => ({...d, expenses: [...d.expenses, v]}));
  }

  else if (modal.type === 'quick') {
   const target = days[activeDay];

   if (!target) {
    notify('Hãy tạo ngày trong Lịch trình trước.');
    setPage('Lịch trình');
    setModal(null);
    return;
   }

   setData(d => ({
    ...d,
    days: d.days.map(x =>
     x.id === target.id
      ? {
       ...x,
       slots: [
        ...x.slots,
        {
         id: 's' + Date.now(),
         start: '12:00',
         end: '13:00',
         kind: modal.kind,
         title: 'Địa điểm mới',
         selected: v.id,
         options: [v]
        }
       ]
      }
      : x
    )
   }));
  }

  else if (modal.type === 'date') {
   setData(d => ({
    ...d,
    days: d.days.map(x =>
     x.id === modal.day.id ? {...x, date: v.date} : x
    )
   }));
  }

  setModal(null);
  notify('Đã lưu thay đổi');
 };

 return (
  <div className="app">
   <aside className={'sidebar ' + (mobile ? 'open' : '')}>
    <div className="brand">
     <div className="brand-mark">DL</div>
     <div>
      <b>Da Lat</b>
      <span>TRIP PLANNER</span>
     </div>
     <button className="close-mobile" onClick={() => setMobile(false)}>
      <X size={18}/>
     </button>
    </div>

    <div className="side-label">WORKSPACE</div>

    <nav>
     {nav.map(([n, I]) => (
      <button
       key={n}
       className={page === n ? 'active' : ''}
       onClick={() => {
        setPage(n);
        setMobile(false);
       }}
      >
       <I size={18}/>
       {n}
      </button>
     ))}
    </nav>

    <div className="side-bottom">
     <div className="mini-trip">
      <div className="mini-icon"><BedDouble size={18}/></div>
      <div>
       <b>My next trip</b>
       <span>Đà Lạt · {tripDays} ngày</span>
      </div>
     </div>

     <div className="account-area">
      <button
       className="profile account-trigger"
       onClick={() => setAccountOpen(!accountOpen)}
      >
       <div className="avatar">
        {(email.charAt(0) || 'U').toUpperCase()}
       </div>
       <div className="profile-info">
        <b>Tài khoản của tôi</b>
        <span>{email}</span>
       </div>
       <Settings size={17}/>
      </button>

      {accountOpen && (
       <div className="account-menu">
        <div className="account-menu-heading">
         <UserRound size={17}/>
         <span>Thông tin tài khoản</span>
        </div>

        <div className="account-email">{email}</div>

        <button
         className="account-logout"
         onClick={async () => {
          try {
           await signOut(auth);
          } catch (e) {
           notify('Không thể đăng xuất: ' + e.message);
          }
         }}
        >
         <LogOut size={16}/>
         Đăng xuất tài khoản
        </button>
       </div>
      )}
     </div>
    </div>
   </aside>

   <main className="main">
    <header className="topbar">
     <button className="hamb" onClick={() => setMobile(true)}>
      <Menu/>
     </button>

     <div className="crumb">
      MY TRAVEL JOURNAL <span>/</span> <b>{page}</b>
     </div>

     <div className="top-actions">
      <span className="today">
       <CloudSun size={16}/> Đà Lạt · Plan your escape
      </span>

      <span className="sync-state">{cloudState}</span>

      <button
       className="round"
       onClick={() => notify(cloudState)}
       title="Trạng thái lưu dữ liệu"
      >
       <Save size={17}/>
      </button>
     </div>
    </header>

    {page === 'Tổng quan' && (
     <Dashboard
      data={data}
      setPage={setPage}
      days={days}
      budget={budget}
      spent={spent}
      dateText={dateText}
     />
    )}

    {page === 'Lịch trình' && (
     <section className="content">
      <PageHead
       eyebrow="YOUR DAILY PLAN"
       title="Lịch trình chuyến đi"
       desc="Sắp xếp thời gian, lưu nhiều phương án và chọn điểm đến phù hợp."
       action={
        <button className="primary" onClick={addDay}>
         <Plus size={16}/> Thêm ngày
        </button>
       }
      />

      {days.length > 0 ? (
       <>
        <div className="day-tabs">
         {days.map((d, i) => (
          <button
           className={i === activeDay ? 'selected' : ''}
           key={d.id}
           onClick={() => setActiveDay(i)}
          >
           <span>NGÀY {i + 1}</span>
           <b>
            {new Date(d.date + 'T12:00:00').toLocaleDateString(
             'vi-VN',
             {day: '2-digit', month: '2-digit'}
            )}
           </b>
          </button>
         ))}
        </div>

        {day && (
         <>
          <div className="day-heading">
           <div>
            <span className="eyebrow">{dateText(day.date)}</span>
            <h2>Hành trình ngày {activeDay + 1}</h2>
           </div>
           <button
            className="outline"
            onClick={() => setModal({type: 'date', day})}
           >
            Đổi ngày
           </button>
          </div>

          <div className="timeline">
           {day.slots.map(s => (
            <div className="timeline-row" key={s.id}>
             <div className="time-col">
              <b>{s.start}</b>
              <span>{s.end}</span>
              <i/>
             </div>

             <div className="slot-card">
              <div className="slot-head">
               <div>
                <span className="tag">{s.kind}</span>
                <h3>{s.title}</h3>
               </div>

               <button
                className="icon-btn danger"
                onClick={() =>
                 setData(d => ({
                  ...d,
                  days: d.days.map(x =>
                   x.id === day.id
                    ? {...x, slots: x.slots.filter(y => y.id !== s.id)}
                    : x
                  )
                 }))
                }
               >
                <Trash2 size={16}/>
               </button>
              </div>

              <div className="option-list">
               <div className="option-caption">
                {s.options.length} phương án · Chọn một địa điểm chính
               </div>

               {s.options.map(o => (
                <div
                 className={'option ' + (s.selected === o.id ? 'chosen' : '')}
                 key={o.id}
                >
                 <button
                  className="select-dot"
                  onClick={() => {
                   updateDay(s.id, x => ({...x, selected: o.id}));
                   notify('Đã chọn ' + o.name);
                  }}
                 >
                  {s.selected === o.id && <Check size={13}/>}
                 </button>

                 <div className="option-info">
                  <b>{o.name}</b>
                  <span>
                   <MapPin size={12}/>
                   {o.address || 'Chưa có địa chỉ'}
                   {o.note ? ' · ' + o.note : ''}
                  </span>
                 </div>

                 <button
                  className="map-link"
                  title="Mở Google Maps"
                  onClick={() => window.open(mapUrl(o), '_blank')}
                 >
                  <Navigation size={15}/>
                 </button>

                 <button
                  className="icon-btn"
                  onClick={() => setModal({type: 'editOption', slot: s, option: o})}
                 >
                  <Settings size={15}/>
                 </button>

                 <button
                  className="icon-btn danger"
                  onClick={() =>
                   updateDay(s.id, x => ({
                    ...x,
                    options: x.options.filter(y => y.id !== o.id),
                    selected: x.selected === o.id
                     ? (x.options.find(y => y.id !== o.id)?.id || '')
                     : x.selected
                   }))
                  }
                 >
                  <X size={15}/>
                 </button>
                </div>
               ))}
              </div>

              <div className="slot-foot">
               <button className="text-btn" onClick={() => addOption(s)}>
                <Plus size={15}/> Thêm phương án địa điểm
               </button>

               <button
                className="text-btn"
                onClick={() => setModal({type: 'editSlot', slot: s})}
               >
                Sửa khung giờ
               </button>
              </div>
             </div>
            </div>
           ))}

           {!day.slots.length && (
            <Empty text="Ngày này chưa có hoạt động. Hãy thêm khung giờ đầu tiên."/>
           )}

           <button className="add-slot" onClick={addSlot}>
            <Plus size={17}/> Thêm khung giờ
           </button>
          </div>
         </>
        )}
       </>
      ) : (
       <div className="empty">
        <CalendarDays size={25}/>
        <span>Chưa có ngày nào. Hãy nhấn “Thêm ngày” để bắt đầu lập lịch trình.</span>
       </div>
      )}
     </section>
    )}

    {page === 'Địa điểm & Bản đồ' && (
     <Places
      data={data}
      selectedPlaces={selectedPlaces}
      mapUrl={mapUrl}
      routeUrl={routeUrl}
      setModal={setModal}
     />
    )}

    {page === 'Ăn uống' && (
     <SimpleList
      title="Ăn uống & cà phê"
      eyebrow="FOOD & DRINK"
      desc="Lưu quán muốn thử và thêm vào lịch trình."
      items={data.days.flatMap(d =>
       d.slots
        .filter(s => s.kind === 'Ăn uống' || s.kind === 'Cà phê')
        .flatMap(s => s.options.map(o => ({
         ...o,
         day: d.date,
         slot: s.start
        })))
      )}
      add={() => {
       if (!days.length) {
        notify('Hãy tạo ngày trong Lịch trình trước.');
        setPage('Lịch trình');
       } else {
        setModal({type: 'quick', kind: 'Ăn uống'});
       }
      }}
      empty="Chưa có quán ăn. Hãy thêm quán bạn muốn ghé."
     />
    )}

    {page === 'Trang phục' && (
     <section className="content">
      <PageHead
       eyebrow="WHAT TO WEAR"
       title="Outfit planner"
       desc="Chuẩn bị trang phục theo ngày, khung giờ và địa điểm chụp ảnh."
       action={
        <button className="primary" onClick={() => setModal({type: 'outfit'})}>
         <Plus size={16}/> Thêm outfit
        </button>
       }
      />

      <div className="outfit-grid">
       {data.outfits.map(o => (
        <div className="outfit-card" key={o.id}>
         <div className="outfit-visual">
          <Shirt size={36}/>
          <span>{o.time}</span>
         </div>

         <div className="outfit-body">
          <span className="eyebrow">{dateText(o.date)}</span>
          <h3>{o.name}</h3>
          <p>{o.note}</p>
          <button
           className="text-btn"
           onClick={() =>
            setData(d => ({
             ...d,
             outfits: d.outfits.filter(x => x.id !== o.id)
            }))
           }
          >
           <Trash2 size={14}/> Xóa outfit
          </button>
         </div>
        </div>
       ))}

       {!data.outfits.length && (
        <Empty text="Chưa có outfit nào. Hãy thêm trang phục cho chuyến đi."/>
       )}
      </div>
     </section>
    )}

    {page === 'Checklist' && (
     <section className="content">
      <PageHead
       eyebrow="GET READY"
       title="Danh sách chuẩn bị"
       desc="Đánh dấu từng món đồ và công việc trước ngày khởi hành."
       action={
        <button className="primary" onClick={() => setModal({type: 'check'})}>
         <Plus size={16}/> Thêm mục
        </button>
       }
      />

      <div className="check-card">
       <div className="progress-line">
        <b>
         {data.checklist.filter(x => x.done).length}/{data.checklist.length} đã hoàn thành
        </b>
        <span>
         {data.checklist.length
          ? Math.round(data.checklist.filter(x => x.done).length / data.checklist.length * 100)
          : 0}%
        </span>
       </div>

       <div className="progress">
        <i
         style={{
          width: (
           data.checklist.length
            ? data.checklist.filter(x => x.done).length / data.checklist.length * 100
            : 0
          ) + '%'
         }}
        />
       </div>

       {data.checklist.map(c => (
        <label className={'check-row ' + (c.done ? 'done' : '')} key={c.id}>
         <input
          type="checkbox"
          checked={c.done}
          onChange={e =>
           setData(d => ({
            ...d,
            checklist: d.checklist.map(x =>
             x.id === c.id ? {...x, done: e.target.checked} : x
            )
           }))
          }
         />
         <span>{c.name}</span>
         <button
          type="button"
          onClick={e => {
           e.preventDefault();
           setData(d => ({
            ...d,
            checklist: d.checklist.filter(x => x.id !== c.id)
           }));
          }}
         >
          <Trash2 size={15}/>
         </button>
        </label>
       ))}

       {!data.checklist.length && (
        <Empty text="Danh sách đang trống. Hãy thêm những thứ cần chuẩn bị."/>
       )}
      </div>
     </section>
    )}

    {page === 'Ngân sách' && (
     <section className="content">
      <PageHead
       eyebrow="TRIP FINANCE"
       title="Ngân sách chuyến đi"
       desc="Theo dõi chi phí dự kiến và chi phí thực tế."
       action={
        <button className="primary" onClick={() => setModal({type: 'expense'})}>
         <Plus size={16}/> Thêm khoản chi
        </button>
       }
      />

      <div className="stats three">
       <Stat label="Dự kiến" value={money(budget)} icon={Wallet}/>
       <Stat label="Đã chi" value={money(spent)} icon={Wallet}/>
       <Stat label="Còn lại" value={money(budget - spent)} icon={Sparkles}/>
      </div>

      <div className="table-card">
       <div className="table-head">
        <b>Chi tiết khoản chi</b>
        <span>{data.expenses.length} khoản</span>
       </div>

       {data.expenses.map(e => (
        <div className="expense-row" key={e.id}>
         <div>
          <b>{e.name}</b>
          <span>{e.category}</span>
         </div>

         <div>
          <small>Dự kiến</small>
          <b>{money(e.planned)}</b>
         </div>

         <div>
          <small>Thực tế</small>
          <input
           type="number"
           value={e.actual}
           onChange={ev =>
            setData(d => ({
             ...d,
             expenses: d.expenses.map(x =>
              x.id === e.id ? {...x, actual: ev.target.value} : x
             )
            }))
           }
          />
         </div>

         <button
          className="icon-btn danger"
          onClick={() =>
           setData(d => ({
            ...d,
            expenses: d.expenses.filter(x => x.id !== e.id)
           }))
          }
         >
          <Trash2 size={15}/>
         </button>
        </div>
       ))}

       {!data.expenses.length && (
        <Empty text="Chưa có khoản chi nào. Hãy thêm ngân sách dự kiến của bạn."/>
       )}
      </div>
     </section>
    )}
   </main>

   {toast && (
    <div className="toast">
     <Check size={16}/>{toast}
    </div>
   )}

   {modal && (
    <Modal
     modal={modal}
     close={() => setModal(null)}
     save={saveModal}
    />
   )}
  </div>
 );
}

function PageHead({eyebrow, title, desc, action}) {
 return (
  <div className="page-head">
   <div>
    <span className="eyebrow">{eyebrow}</span>
    <h1>{title}</h1>
    <p>{desc}</p>
   </div>
   {action}
  </div>
 );
}

function Stat({label, value, icon: I}) {
 return (
  <div className="stat">
   <div className="stat-icon"><I size={18}/></div>
   <span>{label}</span>
   <b>{value}</b>
  </div>
 );
}

function Dashboard({data, setPage, days, budget, spent, dateText}) {
 const count = days.reduce(
  (a, d) => a + d.slots.reduce((b, s) => b + s.options.length, 0),
  0
 );

 return (
  <section className="content dashboard">
   <div className="hero">
    <div className="hero-copy">
     <span className="hero-kicker">
      <Sparkles size={14}/> YOUR NEXT ADVENTURE
     </span>
     <h1>Đà Lạt đang<br/><i>chờ bạn khám phá.</i></h1>
     <p>Một hành trình được chuẩn bị thật chỉn chu, để mỗi khoảnh khắc đều đáng nhớ.</p>
     <button className="hero-btn" onClick={() => setPage('Lịch trình')}>
      Xem lịch trình <ChevronRight size={16}/>
     </button>
    </div>

    <div className="hero-stamp">
     DALAT<br/><small>VIET NAM</small><span>✳</span>
    </div>
   </div>

   <div className="welcome-row">
    <div>
     <span className="eyebrow">YOUR TRIP AT A GLANCE</span>
     <h2>Tổng quan chuyến đi</h2>
    </div>

    <span className="date-pill">
     <CalendarDays size={15}/>
     {data.trip.start || 'Chưa chọn ngày đi'}
     {' — '}
     {data.trip.end || 'Chưa chọn ngày về'}
    </span>
   </div>

   <div className="stats">
    <Stat label="Số ngày" value={days.length + ' ngày'} icon={CalendarDays}/>
    <Stat
     label="Khung giờ"
     value={days.reduce((a, d) => a + d.slots.length, 0) + ' khung'}
     icon={Clock}
    />
    <Stat label="Địa điểm đã lưu" value={count + ' địa điểm'} icon={MapPin}/>
    <Stat label="Ngân sách dự kiến" value={money(budget)} icon={Wallet}/>
   </div>

   <div className="dashboard-grid">
    <div className="panel">
     <div className="panel-head">
      <div>
       <span className="eyebrow">UPCOMING PLAN</span>
       <h3>Lịch trình sắp tới</h3>
      </div>
      <button className="text-btn" onClick={() => setPage('Lịch trình')}>
       Xem tất cả <ChevronRight size={14}/>
      </button>
     </div>

     {days.slice(0, 3).map((d, i) => (
      <div className="dash-day" key={d.id}>
       <div className="day-number">0{i + 1}</div>
       <div className="dash-day-info">
        <b>{dateText(d.date)}</b>
        <span>
         {d.slots.length} khung giờ · {d.slots.reduce((a, s) => a + s.options.length, 0)} lựa chọn
        </span>
       </div>
       <ChevronRight size={17}/>
      </div>
     ))}

     {!days.length && (
      <Empty text="Chưa có lịch trình. Hãy thêm ngày để bắt đầu chuyến đi."/>
     )}
    </div>

    <div className="panel map-preview">
     <div className="panel-head">
      <div>
       <span className="eyebrow">EXPLORE THE CITY</span>
       <h3>Bản đồ hành trình</h3>
      </div>
      <MapPinned size={19}/>
     </div>

     <div className="map-art">
      <div className="map-lines"></div>
      <span className="pin pin1"><MapPin/></span>
      <span className="pin pin2"><MapPin/></span>
      <span className="pin pin3"><MapPin/></span>
      <div className="map-label">ĐÀ LẠT</div>
     </div>

     <button
      className="outline full"
      onClick={() => setPage('Địa điểm & Bản đồ')}
     >
      Mở bản đồ & địa điểm <ExternalLink size={15}/>
     </button>
    </div>
   </div>

   <div className="bottom-note">
    <div className="note-icon"><Heart size={18}/></div>
    <div>
     <b>Little details make great memories.</b>
     <span>Đừng quên chuẩn bị outfit và checklist trước ngày đi nhé.</span>
    </div>
    <button className="text-btn" onClick={() => setPage('Trang phục')}>
     Chuẩn bị ngay <ChevronRight size={14}/>
    </button>
   </div>
  </section>
 );
}

function Places({data, selectedPlaces, mapUrl, setModal}) {
 const [selectedDay, setSelectedDay] = useState(data.days[0]?.date || '');

 useEffect(() => {
  if (!data.days.some(d => d.date === selectedDay)) {
   setSelectedDay(data.days[0]?.date || '');
  }
 }, [data.days, selectedDay]);

 const dayPlaces = selectedPlaces.filter(p => p.day === selectedDay);

 const dayRoute = () => {
  const q = dayPlaces.map(o => o.address || o.name);
  return q.length
   ? `https://www.google.com/maps/dir/${q.map(encodeURIComponent).join('/')}/`
   : 'https://www.google.com/maps/search/?api=1&query=Da+Lat';
 };

 return (
  <section className="content">
   <PageHead
    eyebrow="EXPLORE & NAVIGATE"
    title="Địa điểm & bản đồ"
    desc="Bản đồ Đà Lạt, tuyến đường và thời gian di chuyển giữa các điểm đã chọn."
    action={
     <button
      className="primary"
      onClick={() => {
       if (!data.days.length) {
        setModal({type: 'newDay'});
       } else {
        setModal({type: 'quick', kind: 'Tham quan'});
       }
      }}
     >
      <Plus size={16}/> Thêm địa điểm
     </button>
    }
   />

   <div className="map-day-filter">
    <label>
     Chọn ngày xem bản đồ
     <select
      value={selectedDay}
      onChange={e => setSelectedDay(e.target.value)}
     >
      {data.days.map((d, i) => (
       <option key={d.id} value={d.date}>
        Ngày {i + 1} · {d.date}
       </option>
      ))}
     </select>
    </label>
   </div>

   <div className="map-layout">
    <div className="map-panel">
     <GoogleMapView places={dayPlaces}/>

     <div className="map-actions">
      <a
       className="primary link-button"
       href={dayRoute()}
       target="_blank"
       rel="noreferrer"
      >
       <Route size={16}/> Mở tuyến đường trong Google Maps
      </a>
      <span>Tuyến đường chỉ gồm các phương án chính đã chọn.</span>
     </div>
    </div>

    <div className="places-panel">
     <div className="panel-head">
      <div>
       <span className="eyebrow">SELECTED STOPS</span>
       <h3>Điểm đến trong lịch trình</h3>
      </div>
      <span className="count-badge">{dayPlaces.length}</span>
     </div>

     {dayPlaces.length
      ? dayPlaces.map((p, i) => (
       <div className="place-row" key={p.id}>
        <div className="place-index">{i + 1}</div>
        <div>
         <b>{p.name}</b>
         <span>{p.day} · {p.slot} · {p.address}</span>
         <a href={mapUrl(p)} target="_blank" rel="noreferrer">
          Mở vị trí <ExternalLink size={12}/>
         </a>
        </div>
       </div>
      ))
      : <Empty text="Chưa có địa điểm được chọn trong lịch trình."/>
     }

     <div className="map-tip">
      <Navigation size={16}/>
      <span>Thêm địa chỉ cụ thể cho từng địa điểm để bản đồ định vị chính xác hơn.</span>
     </div>
    </div>
   </div>
  </section>
 );
}

function GoogleMapView({places}) {
 const [status, setStatus] = useState('Đang tải bản đồ Đà Lạt...');
 const [route, setRoute] = useState([]);
 const [summary, setSummary] = useState(null);

 const valid = places.filter(p =>
  p.lat !== undefined &&
  p.lat !== null &&
  p.lat !== '' &&
  p.lng !== undefined &&
  p.lng !== null &&
  p.lng !== '' &&
  Number.isFinite(Number(p.lat)) &&
  Number.isFinite(Number(p.lng))
 );

 const center = [11.9404, 108.4583];

 useEffect(() => {
  let cancelled = false;
  const controller = new AbortController();

  async function getRoute() {
   setRoute([]);
   setSummary(null);

   if (valid.length < 2) {
    setStatus(
     valid.length === 1
      ? 'Đã hiển thị địa điểm có tọa độ. Cần ít nhất 2 điểm để vẽ tuyến đường.'
      : 'Bản đồ toàn thành phố Đà Lạt đã sẵn sàng. Chưa có địa điểm nào có tọa độ.'
    );
    return;
   }

   try {
    const coordinates = valid
     .map(p => `${Number(p.lng)},${Number(p.lat)}`)
     .join(';');

    const url =
     `https://router.project-osrm.org/route/v1/driving/${coordinates}?overview=full&geometries=geojson&steps=false`;

    const response = await fetch(url, {signal: controller.signal});

    if (!response.ok) throw new Error('Không lấy được tuyến đường');

    const resultData = await response.json();

    if (resultData.code !== 'Ok' || !resultData.routes?.length) {
     throw new Error('Không tìm thấy tuyến đường');
    }

    const result = resultData.routes[0];

    if (!cancelled) {
     setRoute(result.geometry.coordinates.map(c => [c[1], c[0]]));
     setSummary({
      distance: (result.distance / 1000).toFixed(1),
      duration: Math.round(result.duration / 60)
     });
     setStatus('Đã hiển thị tuyến đường giữa các địa điểm.');
    }
   } catch (error) {
    if (!cancelled && error.name !== 'AbortError') {
     setStatus('Bản đồ vẫn hiển thị, nhưng chưa lấy được tuyến đường. Bạn có thể thử lại sau.');
    }
   }
  }

  getRoute();

  return () => {
   cancelled = true;
   controller.abort();
  };
 }, [places]);

 const markerIcon = L.divIcon({
  className: 'dalat-marker',
  html: '<div class="dalat-marker-inner">●</div>',
  iconSize: [30, 36],
  iconAnchor: [15, 32],
  popupAnchor: [0, -30]
 });

 return (
  <>
   <div className="google-map">
    <MapContainer
     center={center}
     zoom={12}
     scrollWheelZoom={true}
     className="dalat-leaflet-map"
    >
     <TileLayer
      attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
      url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
     />

     {valid.map((p, i) => (
      <Marker
       key={p.id || i}
       position={[Number(p.lat), Number(p.lng)]}
       icon={markerIcon}
      >
       <Popup>
        <strong>{p.name}</strong>
        <br/>
        {p.address || 'Đà Lạt'}
       </Popup>
      </Marker>
     ))}

     {route.length > 1 && (
      <Polyline
       positions={route}
       pathOptions={{
        color: '#76543d',
        weight: 5,
        opacity: 0.85
       }}
      />
     )}
    </MapContainer>
   </div>

   <div className="map-status">{status}</div>

   {summary && (
    <div className="route-summary">
     <b>Tuyến đường dự kiến</b>
     <div className="route-leg">
      <span>Tổng quãng đường</span>
      <b>{summary.distance} km</b>
     </div>
     <div className="route-leg">
      <span>Thời gian di chuyển</span>
      <b>{summary.duration} phút</b>
     </div>
    </div>
   )}
  </>
 );
}

function SimpleList({title, eyebrow, desc, items, add, empty}) {
 return (
  <section className="content">
   <PageHead
    eyebrow={eyebrow}
    title={title}
    desc={desc}
    action={
     <button className="primary" onClick={add}>
      <Plus size={16}/> Thêm quán
     </button>
    }
   />

   <div className="simple-grid">
    {items.map(o => (
     <div className="simple-card" key={o.id}>
      <div className="food-icon"><Coffee size={25}/></div>
      <div>
       <b>{o.name}</b>
       <span>{o.address || 'Chưa có địa chỉ'}</span>
       <small>{o.day} · {o.slot}</small>
      </div>
     </div>
    ))}

    {!items.length && <Empty text={empty}/>}
   </div>
  </section>
 );
}

function Empty({text}) {
 return (
  <div className="empty">
   <MapPin size={23}/>
   <span>{text}</span>
  </div>
 );
}

function Modal({modal, close, save}) {
 const [v, setV] = useState(() =>
  modal.option ? {...modal.option} :
  modal.slot ? {...modal.slot} :
  {}
 );

 const [name, setName] = useState(modal.option?.name || '');
 const [address, setAddress] = useState(modal.option?.address || '');
 const [note, setNote] = useState(modal.option?.note || '');

 const field = (label, key, type = 'text') => (
  <label className="field">
   {label}
   <input
    type={type}
    value={v[key] ?? ''}
    onChange={e => setV(x => ({...x, [key]: e.target.value}))}
   />
  </label>
 );

 const submit = e => {
  e.preventDefault();

  if (modal.type === 'newDay') {
   save({date: v.date});
  }

  else if (modal.type === 'option' || modal.type === 'editOption') {
   save({
    id: v.id || 'p' + Date.now(),
    name,
    address,
    note
   });
  }

  else if (modal.type === 'slot' || modal.type === 'editSlot') {
   save({...v, title: v.title || 'Khung giờ mới'});
  }

  else if (modal.type === 'outfit') {
   save({
    id: 'o' + Date.now(),
    date: v.date || '',
    time: v.time || 'Buổi sáng',
    name: v.name,
    note: v.note
   });
  }

  else if (modal.type === 'check') {
   save({id: 'c' + Date.now(), name: v.name, done: false});
  }

  else if (modal.type === 'expense') {
   save({
    id: 'e' + Date.now(),
    name: v.name,
    category: v.category || 'Khác',
    planned: +v.planned || 0,
    actual: +v.actual || 0
   });
  }

  else if (modal.type === 'quick') {
   save({
    id: 'p' + Date.now(),
    name,
    address,
    note
   });
  }

  else if (modal.type === 'date') {
   save({date: v.date});
  }
 };

 const title = {
  newDay: 'Thêm ngày cho chuyến đi',
  option: 'Thêm phương án địa điểm',
  editOption: 'Chỉnh sửa địa điểm',
  slot: 'Thêm khung giờ',
  editSlot: 'Chỉnh sửa khung giờ',
  outfit: 'Thêm outfit',
  check: 'Thêm mục checklist',
  expense: 'Thêm khoản chi',
  quick: 'Thêm địa điểm',
  date: 'Đổi ngày'
 }[modal.type];

 return (
  <div
   className="modal-backdrop"
   onMouseDown={e => e.target === e.currentTarget && close()}
  >
   <form className="modal" onSubmit={submit}>
    <div className="modal-head">
     <div>
      <span className="eyebrow">TRIP PLANNER</span>
      <h2>{title}</h2>
     </div>
     <button type="button" className="round" onClick={close}>
      <X size={17}/>
     </button>
    </div>

    {modal.type === 'newDay' && (
     field('Chọn ngày', 'date', 'date')
    )}

    {(modal.type === 'option' ||
      modal.type === 'editOption' ||
      modal.type === 'quick') && (
     <>
      <label className="field">
       Tên địa điểm / quán
       <input
        required
        value={name || v.name || ''}
        onChange={e => setName(e.target.value)}
       />
      </label>

      <label className="field">
       Địa chỉ
       <input
        value={address || v.address || ''}
        onChange={e => setAddress(e.target.value)}
       />
      </label>

      <label className="field">
       Ghi chú
       <input
        value={note || v.note || ''}
        onChange={e => setNote(e.target.value)}
       />
      </label>
     </>
    )}

    {(modal.type === 'slot' || modal.type === 'editSlot') && (
     <>
      {field('Tiêu đề', 'title')}
      {field('Bắt đầu', 'start', 'time')}
      {field('Kết thúc', 'end', 'time')}

      <label className="field">
       Loại hoạt động
       <select
        value={v.kind || 'Tham quan'}
        onChange={e => setV(x => ({...x, kind: e.target.value}))}
       >
        <option>Tham quan</option>
        <option>Ăn uống</option>
        <option>Cà phê</option>
        <option>Nghỉ ngơi</option>
        <option>Di chuyển</option>
       </select>
      </label>
     </>
    )}

    {modal.type === 'outfit' && (
     <>
      {field('Ngày', 'date', 'date')}
      {field('Thời điểm', 'time')}
      {field('Trang phục', 'name')}
      {field('Phụ kiện / ghi chú', 'note')}
     </>
    )}

    {modal.type === 'check' && field('Nội dung cần chuẩn bị', 'name')}

    {modal.type === 'expense' && (
     <>
      {field('Tên khoản chi', 'name')}

      <label className="field">
       Danh mục
       <select
        value={v.category || 'Khác'}
        onChange={e => setV(x => ({...x, category: e.target.value}))}
       >
        <option>Lưu trú</option>
        <option>Di chuyển</option>
        <option>Ăn uống</option>
        <option>Vé tham quan</option>
        <option>Mua sắm</option>
        <option>Khác</option>
       </select>
      </label>

      {field('Dự kiến (VNĐ)', 'planned', 'number')}
      {field('Thực tế (VNĐ)', 'actual', 'number')}
     </>
    )}

    {modal.type === 'date' && field('Ngày', 'date', 'date')}

    <div className="modal-actions">
     <button type="button" className="outline" onClick={close}>
      Hủy
     </button>

     <button className="primary" type="submit">
      <Save size={15}/> Lưu thông tin
     </button>
    </div>
   </form>
  </div>
 );
}

createRoot(document.getElementById('root')).render(<App/>);
