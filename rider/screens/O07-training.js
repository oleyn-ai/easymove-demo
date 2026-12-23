/* O07 · Training and quiz — 4 short modules (watch/read, mark complete) and a 5-question quiz.
   Pass mark 4 of 5; wrong answers are explained; retry any time. Step 6 of 7. */
(function () {
  'use strict';
  const EM = window.EM;
  const { html, h, useState, useEffect } = EM;
  const RO = window.RO;

  const MODULES = [
    { id: 'safety', title: 'Safety', mins: 6, icon: 'hard-hat', video: 'Loading, lifting and securing goods', points: [
      'Check the load against your maximum laden weight before you drive off. Refuse anything heavier, with no penalty.',
      'Lift with your legs and ask for the helper when a job includes one. Use loading bays where there are some.',
      'Secure every load with straps or nets. On open trucks, cover goods when it rains.',
      'Take a break at least every 4 hours online. Go offline when you feel tired.',
      'In an emergency, hold the SOS button for 2 seconds to alert 999 and our safety team.',
    ] },
    { id: 'pod', title: 'Proof of delivery', mins: 4, icon: 'file-check', video: 'Photos, signatures and OTP handovers', points: [
      'Take clear photos of the goods at pickup and drop-off. The app tags the time and GPS.',
      'Collect what the order asks for: a signature, an OTP from the recipient, or a photo.',
      'If no one is there, call the recipient and wait up to 10 minutes before marking the stop failed.',
      'Never sign for the recipient or leave goods with a neighbour without the recipient agreeing in the app.',
    ] },
    { id: 'prohibited', title: 'Prohibited items', mins: 5, icon: 'ban', video: 'What we never carry', points: [
      'Flammable, explosive and toxic goods: gas cylinders, fireworks, petrol, paint thinner.',
      'Cash, gold and valuables above the declared cover, weapons and controlled drugs.',
      'Live animals and anything illegal to import or sell in Singapore.',
      'If goods at pickup do not match the order, or look unsafe, decline the job in the app. There is no penalty.',
    ] },
    { id: 'scams', title: 'Avoiding scams', mins: 3, icon: 'shield-alert', video: 'Spotting common scams', points: [
      'EasyMove never asks you to pay for goods or pay a customer in advance.',
      'Never share your OTP, Singpass or bank login, even with someone who says they are from EasyMove.',
      'Keep all payments in the app. Report anyone who asks for cash or a bank transfer.',
    ] },
  ];

  const QUIZ = [
    { q: "A merchant asks you to carry a load heavier than your vehicle's maximum laden weight. What should you do?", opts: ['Carry it if the trip is short', 'Refuse the load and report it in the app', 'Split it with another rider without telling anyone'], a: 1,
      why: 'You can refuse overweight or unsafe loads without penalty. Overloading is an offence and can void your insurance.' },
    { q: 'The recipient is not there and the stop needs a signature. What do you do?', opts: ['Sign for them and leave the goods at the door', 'Leave the goods with a neighbour', 'Call the recipient, wait up to 10 minutes, then mark the stop failed with a photo'], a: 2,
      why: 'Never sign for a recipient. Call, wait up to 10 minutes, then mark the stop failed so the goods can come back safely.' },
    { q: 'Which of these must you never carry on EasyMove?', opts: ['Sealed cartons of pastries', 'Gas cylinders and fireworks', 'Flat-packed office furniture'], a: 1,
      why: 'Flammable and explosive goods are prohibited. Decline the job in the app if you see them at pickup.' },
    { q: 'A customer asks you to pay for the goods first and promises a cash refund at drop-off. What should you do?', opts: ['Pay and keep the receipt', 'Decline, and report it in the app', 'Ask the customer to call support'], a: 1,
      why: 'EasyMove never asks riders to pay customers. This is a common scam: decline and report it.' },
    { q: 'You are hurt in an accident during a job. How do you get help fastest?', opts: ['Hold the SOS button in the app for 2 seconds', 'Post in a rider chat group', 'Email the support team'], a: 0,
      why: 'SOS alerts 999 and the EasyMove safety team at once and shares your live location.' },
  ];
  const PASS = 4;

  function ModuleSheet({ m, close, done, onDone }) {
    const [play, setPlay] = useState(done ? 1 : 0);
    const [playing, setPlaying] = useState(false);
    useEffect(() => {
      if (!playing) return;
      if (play >= 1) { setPlaying(false); return; }
      const t = setTimeout(() => setPlay((p) => Math.min(1, p + 0.05)), 120);
      return () => clearTimeout(t);
    }, [playing, play]);
    const total = m.mins * 60;
    return html`<div class="modal-bd col gap-16">
        <div style="position:relative;height:180px;border-radius:14px;overflow:hidden;background:#1A1A1A;flex:none">
          <img src=${EM.asset('loading-truck.jpg')} alt="" style=${'position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:' + (playing ? 0.85 : 0.55)} />
          <div style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center">
            ${!playing && html`<button type="button" class="icon-btn round" style="width:64px;height:64px;background:#fff;color:#212121" aria-label=${play >= 1 ? 'Replay video' : 'Play video'} onClick=${() => { if (play >= 1) setPlay(0); setPlaying(true); }}>${EM.icon(play >= 1 ? 'rotate-ccw' : 'play', 28, { fill: play >= 1 ? 'none' : 'currentColor' })}</button>`}
            ${playing && html`<button type="button" class="icon-btn round" style="width:56px;height:56px;background:rgba(0,0,0,.5);color:#fff" aria-label="Pause video" onClick=${() => setPlaying(false)}>${EM.icon('pause', 24, { fill: 'currentColor' })}</button>`}
          </div>
          <div style="position:absolute;left:12px;right:12px;bottom:10px;color:#fff" class="col gap-6">
            <div class="row between tiny"><b>${m.video}</b><span class="tnum">${EM.fmt.mmss(play * total)} / ${EM.fmt.mmss(total)}</span></div>
            <div style="height:4px;border-radius:4px;background:rgba(255,255,255,.3)"><div style=${'height:4px;border-radius:4px;background:#EB2127;width:' + play * 100 + '%'}></div></div>
          </div>
        </div>
        <div class="col gap-8"><span class="label">Key points</span>
          ${m.points.map((p, i) => html`<div class="row-t gap-10 small" key=${i}><span style="color:var(--ok);display:flex;margin-top:1px">${EM.icon('circle-check', 16)}</span><span>${p}</span></div>`)}
        </div>
      </div>
      <div class="modal-ft">
        <button type="button" class="btn btn-secondary" onClick=${() => close()}>Close</button>
        <button type="button" class=${'btn ' + (done ? 'btn-ok' : 'btn-primary')} onClick=${() => { onDone(); close(); }}>${EM.icon('check', 18)}${done ? 'Completed' : 'Mark as complete'}</button>
      </div>`;
  }

  function Quiz({ onFinish, attempts }) {
    const [i, setI] = useState(0);
    const [pick, setPick] = useState(null);
    const [checked, setChecked] = useState(false);
    const [answers, setAnswers] = useState([]);
    const [result, setResult] = useState(null);
    const q = QUIZ[i];
    const check = () => { setChecked(true); setAnswers(answers.concat([pick])); };
    const next = () => {
      if (i < QUIZ.length - 1) { setI(i + 1); setPick(null); setChecked(false); return; }
      const score = answers.filter((a, k) => a === QUIZ[k].a).length;
      setResult({ score, passed: score >= PASS }); onFinish(score);
    };
    const retry = () => { setI(0); setPick(null); setChecked(false); setAnswers([]); setResult(null); };

    if (result) {
      const wrong = QUIZ.map((qq, k) => ({ qq, k, a: answers[k] })).filter((x) => x.a !== x.qq.a);
      return html`<section class="m-card col gap-12 anim-in" aria-label="Quiz result">
        <div class="row gap-16">
          ${h(RO.Ring, { size: 84, stroke: 8, value: result.score, max: 5, color: result.passed ? '#1E7F4F' : '#C4181E', label: 'Score ' + result.score + ' of 5' }, html`<b class="sora" style="font-size:24px;line-height:28px">${result.score}/5</b>`)}
          <div class="col gap-6"><b class="h2">${result.passed ? 'You passed' : 'Not quite yet'}</b>${h(EM.Pill, { tone: result.passed ? 'ok' : 'danger' }, result.passed ? 'Passed · ' + result.score + ' of 5' : 'Need ' + PASS + ' of 5 to pass')}<span class="tiny muted">Attempt ${attempts}</span></div>
        </div>
        ${wrong.length > 0 && html`<div class="col gap-8"><span class="label">${result.passed ? 'One to remember' : 'Review these'}</span>
          ${wrong.map((x) => html`<div class="note warn" key=${x.k} style="flex-direction:column;gap:4px"><b>Q${x.k + 1}. ${x.qq.q}</b><span>Answer: ${x.qq.opts[x.qq.a]}. ${x.qq.why}</span></div>`)}</div>`}
        ${result.passed ? h(EM.Note, { tone: 'ok' }, 'Training complete. Finish to read and sign your agreement.') : html`<button type="button" class="btn btn-dark btn-block" onClick=${retry}>${EM.icon('rotate-ccw', 18)}Retry quiz</button>`}
      </section>`;
    }
    const correct = checked && pick === q.a;
    return html`<section class="m-card col gap-12 anim-in" aria-label="Quiz">
      <div class="row between"><span class="tiny strong muted">Quiz · Question ${i + 1} of ${QUIZ.length}</span><span class="tiny muted">Pass mark ${PASS}/5</span></div>
      ${h(EM.Steps, { n: QUIZ.length, i: i + (checked ? 1 : 0) })}
      <p class="h3">${q.q}</p>
      <div role="radiogroup" aria-label=${'Question ' + (i + 1)} class="col gap-8">
        ${q.opts.map((o, k) => {
          const tone = checked ? (k === q.a ? 'ok' : k === pick ? 'bad' : null) : null;
          return html`<${RO.Option} key=${k} on=${pick === k} disabled=${checked} tone=${tone} onClick=${() => setPick(k)} title=${html`<span style="font-size:14px;font-weight:500">${o}</span>`} style="padding:12px 14px"
            right=${checked && k === q.a ? html`<span style="color:var(--ok);display:flex">${EM.icon('circle-check', 22)}</span>` : checked && k === pick ? html`<span style="color:var(--red-deep);display:flex">${EM.icon('circle-x', 22)}</span>` : undefined} />`;
        })}
      </div>
      ${checked && h(EM.Note, { tone: correct ? 'ok' : 'danger', title: correct ? 'Correct' : 'Not quite' }, q.why)}
      ${checked ? html`<button type="button" class="btn btn-dark btn-block" onClick=${next}>${i < QUIZ.length - 1 ? 'Next question' : 'See my result'}${EM.icon('arrow-right', 18)}</button>`
        : html`<button type="button" class="btn btn-dark btn-block" disabled=${pick == null} onClick=${check}>Check answer</button>`}
    </section>`;
  }

  function Training() {
    const s = EM.useStore();
    const sg = s.signup;
    const tr = sg.training;
    const [quizOn, setQuizOn] = useState(false);
    const [qk, setQk] = useState(0);
    const doneN = MODULES.filter((m) => tr.done.includes(m.id)).length;
    const allDone = doneN === MODULES.length;
    const passed = !!(tr.quiz && tr.quiz.passed);
    const markDone = (id) => EM.set((st) => { if (!st.signup.training.done.includes(id)) st.signup.training.done.push(id); });
    const open = (m) => EM.sheet({ title: m.title, sub: m.mins + ' min · module ' + (MODULES.indexOf(m) + 1) + ' of 4', render: (close) => h(ModuleSheet, { m, close, done: tr.done.includes(m.id), onDone: () => { markDone(m.id); EM.toast(m.title + ' complete', { sub: (doneN + (tr.done.includes(m.id) ? 0 : 1)) + ' of 4 modules done' }); } }) });
    const finish = (score) => EM.set((st) => { const prev = st.signup.training.quiz; st.signup.training.quiz = { score, passed: score >= PASS || !!(prev && prev.passed), attempts: ((prev && prev.attempts) || 0) + 1, at: EM.nowHM() }; });
    const nextModule = MODULES.find((m) => !tr.done.includes(m.id));

    const footer = html`<button type="button" class="btn btn-primary btn-block" disabled=${!allDone || !passed} onClick=${() => EM.go('/signup/agreement')}>Finish training</button>
      ${(!allDone || !passed) && html`<span class="tiny muted center-t">${!allDone ? 'Complete all 4 modules, then pass the quiz' : 'Pass the quiz to finish (' + PASS + ' of 5)'}</span>`}`;

    return html`<${EM.Screen} header=${h(RO.Head, { title: 'Training', step: 6, back: '/signup/selfie' })} footer=${footer}>
      <div class="col gap-12">
        <div class="col gap-8">
          <div class="row between"><span class="label">${doneN} of 4 modules done</span><span class="tiny muted">About 18 min in total</span></div>
          ${h(EM.Progress, { value: doneN + (passed ? 1 : 0), max: 5, tone: 'ok', label: 'Training progress' })}
        </div>
        <ul class="m-card" style="list-style:none;margin:0;padding:4px 16px">
          ${MODULES.map((m) => {
            const d = tr.done.includes(m.id);
            const cur = !d && nextModule && nextModule.id === m.id;
            return html`<li key=${m.id}><button type="button" class="list-row" onClick=${() => open(m)}>
              <span class=${'ico ' + (d ? 'ok' : cur ? 'red' : '')}>${EM.icon(d ? 'circle-check' : m.icon, 20)}</span>
              <span class="grow col gap-2"><span class="small strong" style="font-size:14px">${m.title}</span><span class="tiny muted">${d ? 'Done · ' + m.mins + ' min' : cur ? 'Up next · ' + m.mins + ' min video and key points' : m.mins + ' min'}</span></span>
              ${d ? h(EM.Pill, { tone: 'ok' }, 'Done') : cur ? h(EM.Pill, { tone: 'info' }, 'Start') : null}
              ${EM.icon('chevron-right', 18, { color: '#9E9E9E' })}
            </button></li>`;
          })}
          <li><div class="list-row">
            <span class=${'ico ' + (passed ? 'ok' : allDone ? 'red' : '')}>${EM.icon(passed ? 'circle-check' : allDone ? 'graduation-cap' : 'lock', 20)}</span>
            <span class="grow col gap-2"><span class="small strong" style="font-size:14px">Quiz</span><span class="tiny muted">${passed ? 'Passed · ' + tr.quiz.score + ' of 5' : tr.quiz ? 'Last try ' + tr.quiz.score + ' of 5 · need ' + PASS : allDone ? '5 questions · pass mark 4' : 'Unlocks after the 4 modules'}</span></span>
            ${allDone && !quizOn && html`<button type="button" class="btn btn-dark btn-sm" onClick=${() => { setQuizOn(true); setQk((k) => k + 1); }}>${passed || tr.quiz ? 'Retake' : 'Start quiz'}</button>`}
          </div></li>
        </ul>
        ${quizOn && allDone && h(Quiz, { key: qk, onFinish: finish, attempts: ((tr.quiz && tr.quiz.attempts) || 0) + (tr.quiz ? 0 : 1) })}
        ${!quizOn && passed && h(EM.Note, { tone: 'ok', title: 'Training complete' }, 'You passed the quiz with ' + tr.quiz.score + ' of 5. You can go back over any module at any time.')}
      </div>
    </${EM.Screen}>`;
  }

  EM.screen('/signup/training', Training, { code: 'O07', title: 'Training and quiz', flow: 'join' });
})();
