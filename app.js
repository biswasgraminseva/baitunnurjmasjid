const API_URL = "https://script.google.com/macros/s/AKfycbzQsneq4JVekCXSghchkgEPwB1ceDUoXWaU4p_OkCEMshuW5KzCvpfvQXTCBbDaDMF0/exec";
let publicAccountRows = [];

function escapeHTML(str) {
  return String(str || '')
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function showSection(sectionId) {
  const sections = document.querySelectorAll('.tab-section');
  sections.forEach(sec => {
    sec.style.display = (sec.id === sectionId) ? 'block' : 'none';
  });

  const links = document.querySelectorAll('nav a[data-section]');
  links.forEach(link => {
    if (link.getAttribute('data-section') === sectionId) {
      link.classList.add('active');
    } else {
      link.classList.remove('active');
    }
  });

  if (sectionId === 'accounts') {
    loadPublicAccounts();
  }
}

function openSection(event, sectionId) {
  if (event) event.preventDefault();
  showSection(sectionId);
  history.replaceState(null, '', '#' + sectionId);
}

async function sendToSheet(payload) {
  try {
    await fetch(API_URL, {
      method: "POST",
      mode: "no-cors",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(payload)
    });
    return true;
  } catch (err) {
    console.error("Sheet submission error:", err);
    alert("নেটওয়ার্ক সমস্যার কারণে তথ্য পাঠানো যায়নি। আবার চেষ্টা করুন।");
    return false;
  }
}

async function submitComplaint(e) {
  e.preventDefault();
  const ok = await sendToSheet({
    type: "complaint",
    name: document.getElementById('c-name').value.trim(),
    phone: document.getElementById('c-phone').value.trim(),
    msg: document.getElementById('c-msg').value.trim()
  });
  if (ok) {
    alert("অভিযোগ জমা হয়েছে। মসজিদ কমিটি দেখে উত্তর দেবে।");
    e.target.reset();
  }
}

async function submitAdvice(e) {
  e.preventDefault();
  const ok = await sendToSheet({
    type: "advice",
    name: document.getElementById('a-name').value.trim(),
    msg: document.getElementById('a-msg').value.trim()
  });
  if (ok) {
    alert("পরামর্শ জমা হয়েছে। জাযাকাল্লাহ।");
    e.target.reset();
  }
}

async function submitDeathCert(e) {
  e.preventDefault();
  const d = {
    type: "death",
    deadName: document.getElementById('d-name').value.trim(),
    father: document.getElementById('d-father').value.trim(),
    age: document.getElementById('d-age').value.trim(),
    date: document.getElementById('d-date').value,
    applicant: document.getElementById('d-applicant').value.trim(),
    phone: document.getElementById('d-phone').value.trim()
  };

  const ok = await sendToSheet(d);
  if (ok) {
    alert("জানাজা আবেদন জমা হয়েছে। মসজিদ কমিটি এটি যাচাই করবে।");
    e.target.reset();
  }
}

function normalizeAccountRecord(item) {
  const rawType = String(item.Type || item.type || '').toLowerCase();
  const isIncome = rawType.includes('income') || rawType.includes('আয়') || rawType.includes('আয়');
  const amount = Number(item.Amount ?? item.amount ?? 0) || 0;
  return {
    date: item.Date || item.date || item.Timestamp || '',
    category: isIncome ? 'আয়' : 'ব্যয়',
    isIncome,
    title: item.Title || item.title || item.Description || item.Particulars || '',
    amount
  };
}

async function loadPublicAccounts() {
  const listEl = document.getElementById('public-accounts-list');
  if (listEl) listEl.innerText = "হিসাব লোড হচ্ছে...";

  try {
    const res = await fetch(API_URL + "?type=accounts");
    if (!res.ok) throw new Error("Accounts fetch failed");
    const data = await res.json();
    const rows = Array.isArray(data) ? data.map(normalizeAccountRecord) : [];
    publicAccountRows = rows;

    let totalIncome = 0;
    let totalExpense = 0;
    rows.forEach(r => {
      if (r.isIncome) totalIncome += r.amount;
      else totalExpense += r.amount;
    });
    const balance = totalIncome - totalExpense;

    const incEl = document.getElementById('public-total-income');
    const expEl = document.getElementById('public-total-expense');
    const balEl = document.getElementById('public-balance');

    if (incEl) incEl.innerText = `₹${totalIncome.toLocaleString('en-IN')}`;
    if (expEl) expEl.innerText = `₹${totalExpense.toLocaleString('en-IN')}`;
    if (balEl) balEl.innerText = `₹${balance.toLocaleString('en-IN')}`;

    if (listEl) {
      if (!rows.length) {
        listEl.innerHTML = `<p class="notice">এখনও কোনো আয় বা ব্যয়ের হিসাব যুক্ত করা হয়নি।</p>`;
      } else {
        listEl.innerHTML = rows.map(r => `
          <div class="notice" style="border-left-color:${r.isIncome ? '#27ae60' : '#e74c3c'};">
            <b>${escapeHTML(r.category)}</b> — ${escapeHTML(r.title)}<br>
            <span>পরিমাণ: <b>₹${Number(r.amount).toLocaleString('en-IN')}</b></span> |
            <small>${escapeHTML(r.date)}</small>
          </div>
        `).join('');
      }
    }
  } catch (err) {
    console.error("Public accounts error:", err);
    if (listEl) {
      listEl.innerHTML = `<p style="color:#c0392b;">হিসাব লোড করা যায়নি। অনুগ্রহ করে পরে আবার চেষ্টা করুন।</p>`;
    }
  }
}

function downloadAccountsExcel() {
  if (!publicAccountRows.length) {
    alert("ডাউনলোড করার মতো কোনো হিসাবের তথ্য নেই।");
    return;
  }

  let totalIncome = 0;
  let totalExpense = 0;
  publicAccountRows.forEach(r => {
    if (r.isIncome) totalIncome += r.amount;
    else totalExpense += r.amount;
  });

  const csvRows = [
    ["তারিখ", "ধরন", "বিবরণ", "টাকার পরিমাণ"],
    ...publicAccountRows.map(r => [r.date, r.category, r.title, r.amount]),
    [],
    ["মোট আয়", totalIncome],
    ["মোট ব্যয়", totalExpense],
    ["বর্তমান স্থিতি", totalIncome - totalExpense]
  ];

  const csvContent = csvRows
    .map(row => row.map(cell => `"${String(cell ?? '').replace(/"/g, '""')}"`).join(","))
    .join("\n");

  const blob = new Blob(["\uFEFF" + csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.setAttribute("download", "PBNJ_Masjid_Accounts.csv");
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

async function loadPrayerTimes() {
  const today = new Date();
  const el = document.getElementById('today-date');
  if (el) {
    el.innerText = today.toLocaleDateString('bn-IN', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    });
  }

  const dd = String(today.getDate()).padStart(2, '0');
  const mm = String(today.getMonth() + 1).padStart(2, '0');
  const yyyy = today.getFullYear();
  const url = `https://api.aladhan.com/v1/timings/${dd}-${mm}-${yyyy}?latitude=22.66&longitude=88.89&method=1`;

  const box = document.getElementById('prayer-cards');
  const np = document.getElementById('next-prayer');

  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error("API response error");
    const data = await res.json();
    const t = data.data.timings;

    const cleanTime = (tm) => String(tm || '').split(' ')[0];

    const prayers = [
      { name: "ফজর", time: cleanTime(t.Fajr), icon: "🌅", color: "#4a90e2" },
      { name: "সূর্যোদয়", time: cleanTime(t.Sunrise), icon: "☀️", color: "#f39c12" },
      { name: "যোহর", time: cleanTime(t.Dhuhr), icon: "🌞", color: "#e67e22" },
      { name: "আসর", time: cleanTime(t.Asr), icon: "🌤️", color: "#27ae60" },
      { name: "মাগরিব / ইফতার", time: cleanTime(t.Maghrib), icon: "🌇", color: "#e74c3c" },
      { name: "এশা", time: cleanTime(t.Isha), icon: "🌙", color: "#2c3e50" },
      { name: "সেহরি শেষ", time: cleanTime(t.Imsak), icon: "🌙", color: "#8e44ad" },
      { name: "জুম্মা", time: "১২:৩০", icon: "🕌", color: "#0b6b3a" },
    ];

    if (box) {
      box.innerHTML = prayers.map(p => `
        <div style="background:#fff; border:1px solid #eee; border-left:5px solid ${p.color}; padding:12px; border-radius:10px;">
          <div style="font-size:22px;">${p.icon}</div>
          <div style="font-size:14px; color:#555;">${p.name}</div>
          <div style="font-size:20px; font-weight:bold; color:#0b6b3a;">${p.time}</div>
        </div>
      `).join('');
    }

    const now = new Date();
    const toMin = (s) => {
      const [h, m] = cleanTime(s).split(':');
      return parseInt(h, 10) * 60 + parseInt(m, 10);
    };
    const nowMin = now.getHours() * 60 + now.getMinutes();
    let next = "সব নামাজ শেষ - আগামীকাল ফজর";
    const order = [
      ["ফজর", cleanTime(t.Fajr)],
      ["যোহর", cleanTime(t.Dhuhr)],
      ["আসর", cleanTime(t.Asr)],
      ["মাগরিব", cleanTime(t.Maghrib)],
      ["এশা", cleanTime(t.Isha)]
    ];

    for (let [n, tm] of order) {
      if (toMin(tm) > nowMin) {
        next = `${n} - ${tm}`;
        break;
      }
    }
    if (np) np.innerText = next;
  } catch (e) {
    console.error("Prayer time fetch error:", e);
    if (box) box.innerHTML = `<p style="grid-column:span 2; color:#c0392b; text-align:center;">সময়সূচী লোড করা যায়নি। রিফ্রেশ বাটনে চাপ দিন।</p>`;
    if (np) np.innerText = "লোড ব্যর্থ হয়েছে";
  }
}

document.addEventListener('DOMContentLoaded', () => {
  const hashId = (window.location.hash || '').replace('#', '');
  const validIds = ['history', 'rules', 'donation', 'notice', 'timetable', 'accounts', 'death', 'complaint', 'advice'];
  showSection(validIds.includes(hashId) ? hashId : 'history');
  loadPrayerTimes();
});

function sharePrayerTime() {
  const text = "আসসালামু আলাইকুম, আজকের নামাজের সময় দেখুন - পাইকারডাঙ্গা বায়তুন-নূর জামে মসজিদ: " + window.location.href;
  window.open("https://wa.me/?text=" + encodeURIComponent(text), "_blank");
}