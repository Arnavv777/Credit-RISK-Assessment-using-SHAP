const $ = (s) => document.querySelector(s);
const form = $("#form"), btn = $("#submit"), arc = $("#arc"), tick = $("#tick");
const result = $("#result"), verdict = $("#verdict"), detail = $("#detail"), prob = $("#prob"), pct = $("#pct");
const API_URL = "/predict"; // same origin; change to your full Render URL if hosting the UI elsewhere

const SAMPLES = {
  low:  { person_age: 34, person_income: 92000, person_home_ownership: "MORTGAGE", person_emp_length: 8,
          loan_intent: "HOMEIMPROVEMENT", loan_grade: "A", loan_amnt: 8000, loan_int_rate: 7.2,
          cb_person_default_on_file: "N", cb_person_cred_hist_length: 12 },
  high: { person_age: 23, person_income: 24000, person_home_ownership: "RENT", person_emp_length: 1,
          loan_intent: "MEDICAL", loan_grade: "E", loan_amnt: 15000, loan_int_rate: 17.8,
          cb_person_default_on_file: "Y", cb_person_cred_hist_length: 2 },
};

function updatePct() {
  const a = parseFloat(form.loan_amnt.value), i = parseFloat(form.person_income.value);
  pct.textContent = a > 0 && i > 0 ? (a / i * 100).toFixed(0) + "%" : "—";
}
form.addEventListener("input", updatePct);

document.querySelectorAll("[data-sample]").forEach((b) =>
  b.addEventListener("click", () => {
    const s = SAMPLES[b.dataset.sample];
    for (const k in s) form.elements[k].value = s[k];
    updatePct();
  }));

function countUp(el, to, ms = 1400) {
  const t0 = performance.now();
  const step = (t) => {
    const p = Math.min((t - t0) / ms, 1), e = 1 - Math.pow(1 - p, 3);
    el.textContent = (to * e).toFixed(1);
    if (p < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

function placeTick(th) {
  const a = Math.PI * th, c = (r) => [110 - r * Math.cos(a), 110 - r * Math.sin(a)];
  const [x1, y1] = c(80), [x2, y2] = c(100);
  Object.entries({ x1, y1, x2, y2 }).forEach(([k, v]) => tick.setAttribute(k, v.toFixed(2)));
  tick.setAttribute("opacity", 1);
}

function reset() {
  arc.style.transition = "none"; arc.style.strokeDashoffset = 100; arc.getBoundingClientRect();
  arc.style.transition = ""; tick.setAttribute("opacity", 0);
  result.className = "result"; verdict.className = "verdict idle"; detail.className = "detail";
}

function show(data) {
  const p = data.default_probabilty, th = data.threshold, high = data.default_prediction === 1;
  reset();
  requestAnimationFrame(() => {
    arc.style.stroke = high ? "var(--high)" : "var(--low)";
    arc.style.strokeDashoffset = 100 - p * 100;
    placeTick(th); countUp(prob, p * 100);
    result.classList.add(high ? "high" : "low");
    verdict.className = "verdict pop " + (high ? "high" : "low");
    verdict.textContent = high ? "High risk" : "Low risk";
    detail.textContent = high
      ? `The estimated chance of default is above the ${(th * 100).toFixed(0)}% cut-off, shown by the marker on the gauge.`
      : `The estimated chance of default is below the ${(th * 100).toFixed(0)}% cut-off, shown by the marker on the gauge.`;
  });
}

function fail(msg) {
  reset(); prob.textContent = "–";
  verdict.textContent = "Couldn't check"; detail.textContent = msg; detail.classList.add("err");
}

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!form.checkValidity()) { form.reportValidity(); return; }
  const f = Object.fromEntries(new FormData(form));
  const payload = {
    person_age: +f.person_age, person_income: +f.person_income, person_home_ownership: f.person_home_ownership,
    person_emp_length: +f.person_emp_length, loan_intent: f.loan_intent, loan_grade: f.loan_grade,
    loan_amnt: +f.loan_amnt, loan_int_rate: +f.loan_int_rate,
    loan_percent_income: +(f.loan_amnt / f.person_income).toFixed(4),
    cb_person_default_on_file: f.cb_person_default_on_file, cb_person_cred_hist_length: +f.cb_person_cred_hist_length,
  };
  btn.disabled = true; btn.classList.add("loading");
  try {
    const res = await fetch(API_URL, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
    if (!res.ok) throw new Error(res.status === 422 ? "Some values were rejected. Check the form and try again." : "The server returned an error. Try again in a moment.");
    show(await res.json());
  } catch (err) {
    fail(err instanceof TypeError ? "Can't reach the server. If it was idle, give it 30 seconds to wake up and retry." : err.message);
  } finally { btn.disabled = false; btn.classList.remove("loading"); }
});
