(function () {
  'use strict';
  const M = window.MathBridgeDiscoveryModel;
  if (!M || !document.getElementById('dl-pre-form')) return;
  const KEY = 'mathbridge.probability-discovery.v1';
  const MAX_TOSSES = 10000;
  const COLORS = ['#196e7c', '#9762ad', '#ba633b', '#527a3b', '#3256a4'];
  const STEPS = ['predict', 'experiment', 'explain', 'check', 'reflect'];
  const $ = function (id) { return document.getElementById(id); };
  const text = function (id, value) { $(id).textContent = value; };
  const make = function (tag, className, content) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (content !== undefined) node.textContent = content;
    return node;
  };
  const number = function (value) { return value.toLocaleString('en-US'); };
  const fixed = function (value) { return value === null ? '—' : value.toFixed(4); };
  const limitedText = function (value, length) { return typeof value === 'string' ? value.slice(0, length || 1500) : ''; };
  const validProbability = function (value) { return typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 1; };
  let storageAvailable = true;
  let restored = false;
  let restoreWarning = '';
  let persistTimer = null;
  let markedWobble = null;

  function newState() {
    let token;
    try {
      const bytes = new Uint32Array(2);
      window.crypto.getRandomValues(bytes);
      token = Array.from(bytes).map(function (n) { return n.toString(16).padStart(8, '0'); }).join('');
    } catch (error) {
      token = Date.now().toString(36) + Math.random().toString(36).slice(2, 9);
    }
    const now = new Date().toISOString();
    return {
      version: 1, sessionId: 'MB-' + token, createdAt: now, updatedAt: now,
      p: 0.5, sampleSize: 100, runs: [], history: [],
      pre: null, preDraft: [null, null, null], preReviewShown: false,
      postFirst: null, postLatest: null, postDraft: [null, null, null],
      postAttempts: 0, postRetrying: false,
      activities: { smallBatch: false, longBatch: false },
      notes: { prediction: '', observation: '', explanation: '', idea: '', stuck: '', fix: '', activityCode: '' },
      explanationSaved: false, reflectionSaved: false
    };
  }

  function safeAnswers(value, questions, required) {
    if (!Array.isArray(value) || value.length !== questions.length) return required ? null : questions.map(function () { return null; });
    const values = value.map(function (answer, index) {
      return Number.isInteger(answer) && answer >= 0 && answer < questions[index].options.length ? answer : null;
    });
    return required && values.includes(null) ? null : values;
  }
  function safeAttempt(value, questions) {
    if (!value || typeof value !== 'object') return null;
    const answers = safeAnswers(value.answers, questions, true);
    if (!answers) return null;
    return { answers: answers, at: limitedText(value.at, 40) };
  }
  function safeSummary(value) {
    if (!value || !validProbability(value.p) || !Number.isInteger(value.n) ||
        value.n < 1 || value.n > MAX_TOSSES || !Number.isInteger(value.heads) ||
        value.heads < 0 || value.heads > value.n) return null;
    const proportion = value.heads / value.n;
    return { n: value.n, p: value.p, heads: value.heads, proportion: proportion, error: Math.abs(proportion - value.p) };
  }
  function loadState() {
    const base = newState();
    let raw;
    try {
      const saved = window.localStorage.getItem(KEY);
      if (!saved) return base;
      try { raw = JSON.parse(saved); } catch (error) {
        restoreWarning = 'The previous activity could not be restored. A fresh session is ready.';
        return base;
      }
    } catch (error) {
      storageAvailable = false;
      return base;
    }
    if (!raw || raw.version !== 1) return base;
    if (typeof raw.sessionId === 'string' && /^MB-[a-z0-9]{8,40}$/i.test(raw.sessionId)) base.sessionId = raw.sessionId;
    if (typeof raw.createdAt === 'string' && Number.isFinite(Date.parse(raw.createdAt))) base.createdAt = raw.createdAt;
    if (typeof raw.updatedAt === 'string' && Number.isFinite(Date.parse(raw.updatedAt))) base.updatedAt = raw.updatedAt;
    if (validProbability(raw.p)) base.p = raw.p;
    if ([10, 100, 1000, 10000].includes(raw.sampleSize)) base.sampleSize = raw.sampleSize;
    base.pre = safeAttempt(raw.pre, M.PRE_QUESTIONS);
    base.preDraft = safeAnswers(raw.preDraft, M.PRE_QUESTIONS, false);
    base.preReviewShown = Boolean(raw.preReviewShown && base.pre);
    base.postFirst = safeAttempt(raw.postFirst, M.POST_QUESTIONS);
    base.postLatest = safeAttempt(raw.postLatest, M.POST_QUESTIONS);
    if (base.postFirst && !base.postLatest) base.postLatest = base.postFirst;
    if (!base.postFirst) base.postLatest = null;
    base.postDraft = safeAnswers(raw.postDraft, M.POST_QUESTIONS, false);
    base.postAttempts = base.postFirst ? Math.max(1, Math.min(9999, Number.isInteger(raw.postAttempts) ? raw.postAttempts : 1)) : 0;
    base.postRetrying = Boolean(raw.postRetrying && base.postFirst);
    if (raw.notes && typeof raw.notes === 'object') {
      Object.keys(base.notes).forEach(function (key) { base.notes[key] = limitedText(raw.notes[key], key === 'activityCode' ? 60 : 1500); });
    }
    base.explanationSaved = Boolean(raw.explanationSaved && base.notes.explanation.trim());
    base.reflectionSaved = Boolean(raw.reflectionSaved && base.notes.idea.trim());
    if (raw.activities && typeof raw.activities === 'object') {
      base.activities.smallBatch = raw.activities.smallBatch === true;
      base.activities.longBatch = raw.activities.longBatch === true;
    }
    if (Array.isArray(raw.runs) && [1, 5].includes(raw.runs.length)) {
      try {
        raw.runs.forEach(function (run) {
          M.summarize(run);
          if (run.n === 0 || run.p !== base.p) throw new Error('Inconsistent saved run');
        });
        if (raw.runs.some(function (run) { return run.n !== raw.runs[0].n; })) throw new Error('Inconsistent batch');
        base.runs = raw.runs.map(function (run) { return { p: run.p, n: run.n, heads: run.heads, counts: run.counts.slice() }; });
      } catch (error) { base.runs = []; }
    }
    if (Array.isArray(raw.history)) {
      base.history = raw.history.slice(-20).flatMap(function (entry) {
        if (!entry || !['Fresh run', 'Five fresh runs', 'Continue run'].includes(entry.action) || !Array.isArray(entry.results)) return [];
        const results = entry.results.slice(0, 5).map(safeSummary);
        if (!results.length || results.some(function (result) { return !result; })) return [];
        return [{ action: entry.action, at: limitedText(entry.at, 40), results: results }];
      });
    }
    restored = true;
    return base;
  }
  let state = loadState();

  function persist() {
    window.clearTimeout(persistTimer);
    state.updatedAt = new Date().toISOString();
    try {
      window.localStorage.setItem(KEY, JSON.stringify(state));
      storageAvailable = true;
      text('dl-save-status', 'Saved in this browser. No responses are sent automatically.');
      return true;
    } catch (error) {
      storageAvailable = false;
      text('dl-save-status', 'Browser saving is unavailable. Download your record before leaving.');
      return false;
    }
  }
  function saveSoon() {
    window.clearTimeout(persistTimer);
    persistTimer = window.setTimeout(persist, 350);
  }
  function message(id, content, error) {
    text(id, content);
    $(id).classList.toggle('is-error', Boolean(error));
  }
  function completions() {
    return {
      predict: Boolean(state.pre),
      experiment: state.activities.smallBatch && state.activities.longBatch,
      explain: state.explanationSaved,
      check: Boolean(state.postFirst),
      reflect: state.reflectionSaved
    };
  }
  function renderProgress() {
    const done = completions();
    const total = STEPS.filter(function (step) { return done[step]; }).length;
    $('dl-progress').value = total;
    text('dl-progress-caption', total + ' of 5 steps completed');
    STEPS.forEach(function (step, index) {
      const link = document.querySelector('[data-step-link="' + step + '"]');
      link.classList.toggle('is-done', done[step]);
      link.querySelector('.dl-step-dot').textContent = done[step] ? '✓' : String(index + 1);
      link.querySelector('.dl-step-status').textContent = done[step] ? 'Completed' : 'Not completed';
    });
    text('dl-completion-message', total === 5
      ? 'Activity complete. You have recorded your predictions, compared sample sizes, explained the idea, checked your understanding, and reflected.' +
        (storageAvailable ? '' : ' Browser saving is unavailable; download your record before leaving.')
      : 'Your record contains ' + total + ' of 5 completed steps. You can download your work at any time.');
    const shortDone = state.activities.smallBatch ? 'done' : 'still to try';
    const longDone = state.activities.longBatch ? 'done' : 'still to try';
    text('dl-experiment-progress', 'Fair-coin comparisons: five runs of 10 tosses — ' + shortDone + '; five runs of 1,000 or more tosses — ' + longDone + '.');
  }

  function renderQuestions(kind) {
    const questions = kind === 'pre' ? M.PRE_QUESTIONS : M.POST_QUESTIONS;
    const record = kind === 'pre' ? state.pre : (!state.postRetrying ? state.postLatest : null);
    const draft = kind === 'pre' ? state.preDraft : state.postDraft;
    const answers = record ? record.answers : draft;
    const container = $('dl-' + kind + '-questions');
    container.replaceChildren();
    questions.forEach(function (question, index) {
      const fieldset = make('fieldset', 'dl-question');
      fieldset.id = 'dl-' + question.id;
      fieldset.disabled = Boolean(record);
      const legend = make('legend', '', (index + 1) + '. ' + question.prompt);
      fieldset.append(legend);
      const options = make('div', 'dl-options');
      question.options.forEach(function (option, answerIndex) {
        const label = make('label', 'dl-option');
        const input = make('input');
        input.type = 'radio';
        input.name = 'dl-' + question.id;
        input.value = String(answerIndex);
        input.checked = answers[index] === answerIndex;
        input.required = true;
        const content = make('span', '', String.fromCharCode(65 + answerIndex) + '. ' + option);
        label.append(input, content);
        if (kind === 'post' && record) {
          if (question.answer === answerIndex) label.classList.add('is-correct');
          else if (answers[index] === answerIndex) label.classList.add('is-incorrect');
        }
        input.addEventListener('change', function () {
          if (kind === 'pre') state.preDraft[index] = answerIndex;
          else state.postDraft[index] = answerIndex;
          fieldset.removeAttribute('aria-invalid');
          saveSoon();
        });
        options.append(label);
      });
      fieldset.append(options);
      if (kind === 'post' && record) {
        const selected = answers[index];
        const correct = selected === question.answer;
        const feedback = make('div', 'dl-answer-feedback' + (correct ? ' is-correct' : ''), (correct ? 'Correct. ' : 'Review this idea. ') +
          (correct ? question.feedback[selected].replace(/^Correct\.\s*/, '') : question.feedback[selected] + ' Correct answer: ' + String.fromCharCode(65 + question.answer) + '. ' + question.options[question.answer]));
        fieldset.append(feedback);
      }
      container.append(fieldset);
    });
    if (kind === 'pre') {
      $('dl-save-pre').disabled = Boolean(state.pre || state.postFirst);
      $('dl-prediction-note').disabled = Boolean(state.pre);
      text('dl-save-pre', state.pre ? (storageAvailable ? 'Predictions saved' : 'Predictions recorded') : 'Save my predictions');
      if (state.pre) message('dl-pre-message', storageAvailable
        ? 'Your initial predictions are saved in this browser. Revisit them after experimenting.'
        : 'Your initial predictions are recorded for this open session. Browser saving is unavailable; download your record before leaving.');
      else if (state.postFirst) message('dl-pre-message', 'The checkpoint is already complete. Start a new session to record a new set of initial predictions.');
    } else {
      $('dl-submit-post').disabled = Boolean(record);
      text('dl-submit-post', record ? 'Checkpoint checked' : (state.postFirst ? 'Check this practice attempt' : 'Check my understanding'));
      $('dl-retry-post').hidden = !record;
    }
  }
  function readAnswers(kind) {
    const questions = kind === 'pre' ? M.PRE_QUESTIONS : M.POST_QUESTIONS;
    let missing = null;
    const values = questions.map(function (question) {
      const fieldset = $('dl-' + question.id);
      const checked = fieldset.querySelector('input:checked');
      fieldset.setAttribute('aria-invalid', checked ? 'false' : 'true');
      if (!checked && !missing) missing = fieldset;
      return checked ? Number(checked.value) : null;
    });
    if (missing) {
      message('dl-' + kind + '-message', 'Please choose one answer for each of the three questions.', true);
      missing.querySelector('input').focus();
      return null;
    }
    return values;
  }
  function renderPredictionReview() {
    const box = $('dl-prediction-review');
    box.replaceChildren();
    box.hidden = !state.preReviewShown;
    if (!state.preReviewShown || !state.pre) return;
    const grade = M.gradeQuestions(M.PRE_QUESTIONS, state.pre.answers);
    box.append(make('p', '', 'Your starting predictions: ' + grade.score + ' / ' + grade.total + ' correct. Keep the original answers as a record of your thinking.'));
    M.PRE_QUESTIONS.forEach(function (question, index) {
      const article = make('article');
      article.append(make('h3', '', question.prompt));
      article.append(make('p', '', 'Your prediction: ' + question.options[state.pre.answers[index]]));
      article.append(make('p', '', 'Answer ' + String.fromCharCode(65 + question.answer) + ': ' + question.options[question.answer]));
      article.append(make('p', '', question.feedback[state.pre.answers[index]]));
      box.append(article);
    });
  }
  function renderScores() {
    const box = $('dl-score-card');
    box.replaceChildren();
    box.hidden = !state.postFirst;
    if (!state.postFirst) return;
    box.append(make('h3', '', 'A snapshot of your thinking'));
    const pair = make('div', 'dl-score-pair');
    function scoreItem(label, score) {
      const item = make('div');
      item.append(make('span', '', label), make('strong', '', score));
      pair.append(item);
    }
    scoreItem('Initial predictions', state.pre ? M.gradeQuestions(M.PRE_QUESTIONS, state.pre.answers).score + ' / 3' : 'Not recorded');
    scoreItem('First checkpoint', M.gradeQuestions(M.POST_QUESTIONS, state.postFirst.answers).score + ' / 3');
    if (state.postAttempts > 1) scoreItem('Latest practice', M.gradeQuestions(M.POST_QUESTIONS, state.postLatest.answers).score + ' / 3');
    box.append(pair);
    box.append(make('p', '', 'Checkpoint attempts: ' + state.postAttempts + '. The first result is preserved. Review the explanations, and use your written response to discuss why the ideas work.'));
  }

  function svgElement(tag, attributes, content) {
    const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
    Object.keys(attributes || {}).forEach(function (key) { node.setAttribute(key, String(attributes[key])); });
    if (content !== undefined) node.textContent = content;
    return node;
  }
  function renderChart() {
    const svg = $('dl-chart');
    const width = Math.max(220, Math.round($('dl-chart-shell').clientWidth - 8));
    const height = width < 440 ? 300 : 330;
    const margin = { left: 53, right: 18, top: 27, bottom: 52 };
    const innerW = width - margin.left - margin.right;
    const innerH = height - margin.top - margin.bottom;
    const maxN = state.runs.length ? state.runs[0].n : state.sampleSize;
    const x = function (n) { return margin.left + innerW * n / Math.max(1, maxN); };
    const y = function (p) { return margin.top + innerH * (1 - p); };
    svg.setAttribute('viewBox', '0 0 ' + width + ' ' + height);
    svg.replaceChildren();
    svg.append(svgElement('title', { id: 'dl-chart-title' }, 'Running proportion of heads'));
    const description = state.runs.length
      ? state.runs.length + ' experiment(s), each with ' + maxN + ' tosses and fixed p = ' + state.p.toFixed(2) + '. Final proportions: ' + state.runs.map(function (run) { return fixed(run.heads / run.n); }).join(', ') + '.'
      : 'No experiment yet. The dashed line shows the fixed probability ' + state.p.toFixed(2) + '.';
    svg.append(svgElement('desc', { id: 'dl-chart-description' }, description));
    [0, 0.25, 0.5, 0.75, 1].forEach(function (value) {
      svg.append(svgElement('line', { x1: margin.left, x2: width - margin.right, y1: y(value), y2: y(value), stroke: '#e1e7de', 'stroke-width': 1 }));
      svg.append(svgElement('text', { x: margin.left - 9, y: y(value) + 5, 'text-anchor': 'end', fill: '#586c72', 'font-size': 13 }, value.toFixed(2)));
    });
    const ticks = width < 440 ? 2 : 4;
    for (let index = 0; index <= ticks; index += 1) {
      const n = Math.round(maxN * index / ticks);
      const anchor = index === 0 ? 'start' : (index === ticks ? 'end' : 'middle');
      svg.append(svgElement('text', { x: x(n), y: height - 29, 'text-anchor': anchor, fill: '#586c72', 'font-size': 13 }, number(n)));
    }
    svg.append(svgElement('line', { x1: margin.left, x2: width - margin.right, y1: y(state.p), y2: y(state.p), stroke: '#a96a42', 'stroke-width': 2, 'stroke-dasharray': '6 5' }));
    svg.append(svgElement('text', { x: margin.left + innerW / 2, y: height - 7, 'text-anchor': 'middle', fill: '#4b6370', 'font-size': 14 }, 'Number of tosses'));
    svg.append(svgElement('text', { x: 15, y: margin.top + innerH / 2, transform: 'rotate(-90 15 ' + (margin.top + innerH / 2) + ')', 'text-anchor': 'middle', fill: '#4b6370', 'font-size': 13 }, 'Proportion of heads'));
    state.runs.forEach(function (run, index) {
      const points = run.counts.map(function (heads, i) { return x(i + 1).toFixed(2) + ',' + y(heads / (i + 1)).toFixed(2); }).join(' ');
      svg.append(svgElement('polyline', { points: points, fill: 'none', stroke: COLORS[index], 'stroke-width': state.runs.length > 1 ? 1.75 : 2.5, 'stroke-linejoin': 'round', 'stroke-linecap': 'round', opacity: state.runs.length > 1 ? 0.85 : 1 }));
      svg.append(svgElement('circle', { cx: x(run.n), cy: y(run.heads / run.n), r: 3, fill: COLORS[index] }));
    });
    if (!state.runs.length) {
      svg.append(svgElement('text', { x: margin.left + innerW / 2, y: margin.top + innerH * 0.3, 'text-anchor': 'middle', fill: '#58746d', 'font-size': width < 400 ? 13 : 16 }, 'Your first path starts here.'));
    }
    if (markedWobble && state.runs.length) {
      svg.append(svgElement('line', { x1: x(markedWobble.fromN), x2: x(markedWobble.toN), y1: y(markedWobble.before), y2: y(markedWobble.after), stroke: '#b3473e', 'stroke-width': 4 }));
      [[markedWobble.fromN, markedWobble.before], [markedWobble.toN, markedWobble.after]].forEach(function (point) {
        svg.append(svgElement('circle', { cx: x(point[0]), cy: y(point[1]), r: 5, fill: '#fff9eb', stroke: '#b3473e', 'stroke-width': 2 }));
      });
    }
  }
  function renderExperiment() {
    $('dl-probability').value = String(state.p);
    $('dl-sample-size').value = String(state.sampleSize);
    text('dl-probability-value', state.p.toFixed(2));
    text('dl-target-caption', 'Dashed line: p = ' + state.p.toFixed(2));
    text('dl-model-caption', (state.p === 0.5 ? 'Fair coin' : (state.p === 0 || state.p === 1 ? 'Deterministic model' : 'Biased coin')) + ' · p stays fixed within each run');
    const batch = state.runs.length === 5;
    const single = state.runs.length === 1;
    const results = state.runs.map(M.summarize);
    const run = single ? state.runs[0] : null;
    $('dl-add-one').disabled = !single || run.n >= MAX_TOSSES;
    $('dl-add-hundred').disabled = !single || run.n >= MAX_TOSSES;
    $('dl-extend-to-size').disabled = !single || run.n >= state.sampleSize;
    $('dl-wobble').disabled = !state.runs.length || state.runs[0].n < 2;
    $('dl-clear-chart').disabled = !state.runs.length;
    text('dl-chart-heading', batch ? 'Five fresh paths, one probability' : 'Your experiment canvas');
    text('dl-stat-n-label', batch ? 'Tosses per run' : 'Tosses');
    text('dl-stat-heads-label', batch ? 'Mean heads' : 'Heads');
    text('dl-stat-proportion-label', batch ? 'Mean proportion' : 'Proportion');
    text('dl-stat-error-label', batch ? 'Mean distance from p' : 'Distance from p');
    if (results.length) {
      const mean = function (key) { return results.reduce(function (sum, result) { return sum + result[key]; }, 0) / results.length; };
      text('dl-stat-n', number(results[0].n));
      text('dl-stat-heads', batch ? mean('heads').toFixed(1) : number(results[0].heads));
      text('dl-stat-proportion', fixed(mean('proportion')));
      text('dl-stat-error', fixed(mean('error')));
      text('dl-chart-caption', batch
        ? 'Five independent experiments. Final proportions range from ' + fixed(Math.min.apply(null, results.map(function (r) { return r.proportion; }))) + ' to ' + fixed(Math.max.apply(null, results.map(function (r) { return r.proportion; }))) + '. All five runs are shown.'
        : 'After ' + number(run.n) + ' tosses: ' + number(run.heads) + ' heads, proportion ' + fixed(run.heads / run.n) + '. The next toss still has probability ' + run.p.toFixed(2) + ' of heads.');
    } else {
      ['dl-stat-n', 'dl-stat-heads', 'dl-stat-proportion', 'dl-stat-error'].forEach(function (id) { text(id, '—'); });
      text('dl-chart-caption', 'Start a fresh run to draw the proportion of heads after each toss.');
    }
    const legend = $('dl-legend');
    legend.replaceChildren();
    state.runs.forEach(function (r, index) {
      const item = make('span');
      const swatch = make('i');
      swatch.style.backgroundColor = COLORS[index];
      swatch.setAttribute('aria-hidden', 'true');
      item.append(swatch, document.createTextNode('Run ' + (index + 1) + ': ' + fixed(r.heads / r.n)));
      legend.append(item);
    });
    $('dl-batch-wrap').hidden = !batch;
    const tbody = $('dl-batch-results');
    tbody.replaceChildren();
    if (batch) results.forEach(function (result, index) {
      const row = make('tr');
      ['Run ' + (index + 1), number(result.n), number(result.heads), fixed(result.proportion), fixed(result.error)].forEach(function (value) { row.append(make('td', '', value)); });
      tbody.append(row);
    });
    renderChart();
    renderHistory();
  }
  function renderHistory() {
    text('dl-history-count', '(' + state.history.length + ' entries)');
    const body = $('dl-history');
    body.replaceChildren();
    if (!state.history.length) {
      const row = make('tr');
      const cell = make('td', '', 'Your recent experiments will appear here.');
      cell.colSpan = 4;
      row.append(cell);
      body.append(row);
      return;
    }
    state.history.slice().reverse().forEach(function (entry) {
      const row = make('tr');
      [entry.action, entry.results[0].p.toFixed(2), number(entry.results[0].n), entry.results.map(function (result) { return fixed(result.proportion); }).join(', ')].forEach(function (value) { row.append(make('td', '', value)); });
      body.append(row);
    });
  }
  function recordExperiment(action) {
    state.history.push({ action: action, at: new Date().toISOString(), results: state.runs.map(M.summarize) });
    state.history = state.history.slice(-20);
    if (state.runs.length === 5 && state.p === 0.5) {
      if (state.runs[0].n === 10) state.activities.smallBatch = true;
      if (state.runs[0].n >= 1000) state.activities.longBatch = true;
    }
    markedWobble = null;
    $('dl-wobble-note').hidden = true;
    persist();
    renderExperiment();
    renderProgress();
  }
  function runExperiment(batch) {
    state.sampleSize = Number($('dl-sample-size').value);
    state.runs = batch ? M.makeBatch(state.sampleSize, state.p, 5) : [M.makeRun(state.sampleSize, state.p)];
    recordExperiment(batch ? 'Five fresh runs' : 'Fresh run');
    message('dl-sim-message', batch
      ? 'Five new independent experiments are shown. Start a fresh single run if you want to add tosses to one path.'
      : 'Started a fresh run of ' + number(state.sampleSize) + ' tosses. Use the continue buttons to keep this same sequence.');
  }
  function continueRun(additional) {
    if (state.runs.length !== 1) return;
    const count = Math.min(additional, MAX_TOSSES - state.runs[0].n);
    if (count <= 0) return;
    state.runs = [M.extendRun(state.runs[0], count)];
    recordExperiment('Continue run');
    message('dl-sim-message', 'Added ' + number(count) + ' toss' + (count === 1 ? '' : 'es') + ' to the same sequence. Its earlier results are unchanged.' + (state.runs[0].n === MAX_TOSSES ? ' This run has reached the 10,000-toss limit.' : ''));
  }
  function captureNotes() {
    Object.keys(NOTE_FIELDS).forEach(function (key) {
      state.notes[key] = $(NOTE_FIELDS[key]).value.slice(0, key === 'activityCode' ? 60 : 1500);
    });
  }
  function resultLabel(record, questions) {
    return record ? M.gradeQuestions(questions, record.answers).score + '/' + questions.length : 'not recorded';
  }
  function textRecord() {
    const lines = [
      'MATHBRIDGE — PROBABILITY DISCOVERY LAB', '',
      'Session ID: ' + state.sessionId,
      'Activity code: ' + (state.notes.activityCode || '(not provided)'),
      'Created: ' + state.createdAt, 'Exported: ' + new Date().toISOString(),
      'Completed steps: ' + STEPS.filter(function (step) { return completions()[step]; }).join(', '),
      '', 'INITIAL PREDICTIONS'
    ];
    function appendAnswers(record, questions) {
      if (!record) { lines.push('Not recorded.'); return; }
      lines.push('Recorded: ' + record.at, 'Score: ' + resultLabel(record, questions));
      questions.forEach(function (question, i) {
        lines.push((i + 1) + '. ' + question.prompt,
          'Selected: ' + String.fromCharCode(65 + record.answers[i]) + '. ' + question.options[record.answers[i]],
          'Correct answer: ' + String.fromCharCode(65 + question.answer) + '. ' + question.options[question.answer]);
      });
    }
    appendAnswers(state.pre, M.PRE_QUESTIONS);
    lines.push('Prediction note: ' + state.notes.prediction, '', 'EXPERIMENT OBSERVATIONS', state.notes.observation || '(none)', '', 'RECENT EXPERIMENTS');
    if (!state.history.length) lines.push('No experiments recorded.');
    state.history.forEach(function (entry, i) {
      lines.push((i + 1) + '. ' + entry.action + ' at ' + entry.at);
      entry.results.forEach(function (r, j) { lines.push('Run ' + (j + 1) + ': p=' + r.p + ', n=' + r.n + ', heads=' + r.heads + ', proportion=' + fixed(r.proportion) + ', distance from p=' + fixed(r.error)); });
    });
    lines.push('', 'EXPLANATION (not automatically graded)', state.notes.explanation || '(none)', '', 'FIRST CHECKPOINT');
    appendAnswers(state.postFirst, M.POST_QUESTIONS);
    if (state.postAttempts > 1) { lines.push('', 'LATEST PRACTICE ATTEMPT'); appendAnswers(state.postLatest, M.POST_QUESTIONS); }
    lines.push('Checkpoint attempts: ' + state.postAttempts, '', 'REFLECTION',
      'Clearer idea: ' + state.notes.idea, 'Where I got stuck: ' + state.notes.stuck, 'Suggested fix: ' + state.notes.fix,
      '', 'These responses were recorded in this browser session and exported by the learner. They were not automatically sent to MathBridge.',
      'Scores describe three concept questions. A small, uncontrolled before/after comparison does not establish a causal learning effect.');
    return lines.join('\n');
  }
  function csvCell(value) {
    let output = value === null || value === undefined ? '' : String(value);
    // Keep learner-entered text as text when opened in spreadsheet software.
    if (/^[\s]*[=+\-@]/.test(output) || /^[\t\r\n]/.test(output)) output = "'" + output;
    return '"' + output.replace(/"/g, '""') + '"';
  }
  function csvRecord() {
    const data = {
      module: 'Probability Discovery Lab v1', session_id: state.sessionId,
      activity_code: state.notes.activityCode, created_at: state.createdAt, exported_at: new Date().toISOString(),
      completed_steps: STEPS.filter(function (step) { return completions()[step]; }).join('; '),
      initial_score_out_of_3: state.pre ? M.gradeQuestions(M.PRE_QUESTIONS, state.pre.answers).score : '',
      first_checkpoint_score_out_of_3: state.postFirst ? M.gradeQuestions(M.POST_QUESTIONS, state.postFirst.answers).score : '',
      latest_checkpoint_score_out_of_3: state.postLatest ? M.gradeQuestions(M.POST_QUESTIONS, state.postLatest.answers).score : '',
      checkpoint_attempts: state.postAttempts,
      initial_answers: state.pre ? state.pre.answers.map(function (a) { return String.fromCharCode(65 + a); }).join(';') : '',
      first_checkpoint_answers: state.postFirst ? state.postFirst.answers.map(function (a) { return String.fromCharCode(65 + a); }).join(';') : '',
      initial_saved_at: state.pre ? state.pre.at : '', first_checkpoint_saved_at: state.postFirst ? state.postFirst.at : '',
      fair_small_batch_completed: state.activities.smallBatch, fair_large_batch_completed: state.activities.longBatch,
      prediction_note: state.notes.prediction, experiment_observation: state.notes.observation,
      explanation: state.notes.explanation, clearer_idea: state.notes.idea, got_stuck: state.notes.stuck, suggested_fix: state.notes.fix
    };
    return '\uFEFF' + Object.keys(data).map(csvCell).join(',') + '\r\n' + Object.values(data).map(csvCell).join(',') + '\r\n';
  }
  function downloadRecord(kind) {
    captureNotes();
    persist();
    const content = kind === 'csv' ? csvRecord() : textRecord();
    const type = kind === 'csv' ? 'text/csv;charset=utf-8' : 'text/plain;charset=utf-8';
    const blob = new Blob([content], { type: type });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'MathBridge-Discovery-' + state.sessionId + '.' + (kind === 'csv' ? 'csv' : 'txt');
    document.body.append(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(function () { URL.revokeObjectURL(url); }, 20000);
    message('dl-export-message', 'Download requested. Check your browser downloads. Nothing has been sent to MathBridge.');
  }

  const NOTE_FIELDS = {
    prediction: 'dl-prediction-note', observation: 'dl-observation', explanation: 'dl-explanation-note',
    idea: 'dl-feedback-idea', stuck: 'dl-feedback-stuck', fix: 'dl-feedback-fix', activityCode: 'dl-session-label'
  };
  Object.keys(NOTE_FIELDS).forEach(function (key) {
    const field = $(NOTE_FIELDS[key]);
    field.value = state.notes[key];
    field.addEventListener('input', function () {
      state.notes[key] = field.value.slice(0, key === 'activityCode' ? 60 : 1500);
      if (key === 'explanation') {
        state.explanationSaved = false;
        message('dl-explain-message', 'Draft updated. Save your explanation to complete this step.');
      }
      if (['idea', 'stuck', 'fix', 'activityCode'].includes(key)) {
        state.reflectionSaved = false;
        message('dl-feedback-message', 'Draft updated. Save your reflection to complete this step.');
      }
      field.removeAttribute('aria-invalid');
      renderProgress();
      saveSoon();
    });
  });
  $('dl-pre-form').addEventListener('submit', function (event) {
    event.preventDefault();
    if (state.pre || state.postFirst) return;
    const answers = readAnswers('pre');
    if (!answers) return;
    captureNotes();
    state.pre = { answers: answers, at: new Date().toISOString() };
    persist();
    renderQuestions('pre');
    renderProgress();
  });
  $('dl-run').addEventListener('click', function () { runExperiment(false); });
  $('dl-compare').addEventListener('click', function () { runExperiment(true); });
  $('dl-add-one').addEventListener('click', function () { continueRun(1); });
  $('dl-add-hundred').addEventListener('click', function () { continueRun(100); });
  $('dl-extend-to-size').addEventListener('click', function () {
    if (state.runs.length === 1) continueRun(state.sampleSize - state.runs[0].n);
  });
  $('dl-sample-size').addEventListener('change', function () {
    state.sampleSize = Number(this.value);
    persist();
    renderExperiment();
    message('dl-sim-message', 'Selected ' + number(state.sampleSize) + ' tosses. Start a fresh run, compare five runs, or continue a shorter single run to this total.');
  });
  $('dl-probability').addEventListener('input', function () {
    const p = Number(this.value);
    if (!validProbability(p)) return;
    state.p = p;
    state.runs = [];
    markedWobble = null;
    $('dl-wobble-note').hidden = true;
    persist();
    renderExperiment();
    message('dl-sim-message', 'The model is now p = ' + p.toFixed(2) + '. The graph was cleared so a run never mixes different probabilities. Earlier notebook entries keep their original p.');
  });
  $('dl-clear-chart').addEventListener('click', function () {
    state.runs = [];
    markedWobble = null;
    $('dl-wobble-note').hidden = true;
    persist();
    renderExperiment();
    message('dl-sim-message', 'Graph cleared. Your experiment notebook and completed tasks are kept.');
  });
  $('dl-wobble').addEventListener('click', function () {
    if (!state.runs.length) return;
    markedWobble = M.findWobble(state.runs[0]);
    const note = $('dl-wobble-note');
    note.hidden = false;
    if (markedWobble) {
      note.textContent = 'In Run 1, from toss ' + number(markedWobble.fromN) + ' to ' + number(markedWobble.toN) +
        ', the proportion changed from ' + fixed(markedWobble.before) + ' to ' + fixed(markedWobble.after) +
        '. Its distance from p increased from ' + markedWobble.beforeError.toFixed(6) + ' to ' + markedWobble.afterError.toFixed(6) +
        '. The outlined points mark this step. A temporary move away does not contradict the law of large numbers.';
    } else {
      note.textContent = 'This run has no adjacent step that moves farther from p. That can happen. With p = 0 or 1, every result is deterministic. For other probabilities, try another or longer run.';
    }
    renderChart();
  });
  $('dl-review-pre').addEventListener('click', function () {
    if (!state.pre) {
      const box = $('dl-prediction-review');
      box.hidden = false;
      box.replaceChildren(make('p', '', 'No initial predictions have been recorded. You can still read the explanation and complete the checkpoint.'));
      return;
    }
    state.preReviewShown = true;
    persist();
    renderPredictionReview();
  });
  $('dl-explain-form').addEventListener('submit', function (event) {
    event.preventDefault();
    captureNotes();
    if (!state.notes.explanation.trim()) {
      $('dl-explanation-note').setAttribute('aria-invalid', 'true');
      message('dl-explain-message', 'Write a short explanation in your own words before saving.', true);
      $('dl-explanation-note').focus();
      return;
    }
    state.explanationSaved = true;
    const saved = persist();
    renderProgress();
    message('dl-explain-message', saved
      ? 'Explanation saved in this browser for your reflection and facilitator review. It is not automatically graded.'
      : 'Explanation recorded for this open session. It is not automatically graded. Browser saving is unavailable; download your record before leaving.');
  });
  $('dl-post-form').addEventListener('submit', function (event) {
    event.preventDefault();
    if (state.postLatest && !state.postRetrying) return;
    const answers = readAnswers('post');
    if (!answers) return;
    const attempt = { answers: answers, at: new Date().toISOString() };
    if (!state.postFirst) state.postFirst = attempt;
    state.postLatest = attempt;
    state.postAttempts += 1;
    state.postRetrying = false;
    persist();
    renderQuestions('post');
    renderQuestions('pre');
    renderScores();
    renderProgress();
    message('dl-post-message', 'Checked: ' + resultLabel(attempt, M.POST_QUESTIONS) + '. Read the feedback beneath each question.');
  });
  $('dl-retry-post').addEventListener('click', function () {
    state.postRetrying = true;
    state.postDraft = [null, null, null];
    persist();
    renderQuestions('post');
    message('dl-post-message', 'This is another practice attempt. Your first checkpoint result will remain in your learning record.');
    $('dl-post-questions').querySelector('input').focus();
  });
  $('dl-feedback-form').addEventListener('submit', function (event) {
    event.preventDefault();
    captureNotes();
    if (!state.notes.idea.trim()) {
      $('dl-feedback-idea').setAttribute('aria-invalid', 'true');
      message('dl-feedback-message', 'Add one idea you understand more clearly before saving.', true);
      $('dl-feedback-idea').focus();
      return;
    }
    state.reflectionSaved = true;
    const saved = persist();
    renderProgress();
    message('dl-feedback-message', saved
      ? 'Reflection saved in this browser. To share it, download your learning record and send the file to your facilitator.'
      : 'Reflection recorded for this open session. Browser saving is unavailable; download your record before leaving. You can share the downloaded file with your facilitator.');
  });
  // Voluntary Formspree submission. This never sends anything automatically.
  const labFormEndpoint = window.MathBridgeFeedbackTools
    ? window.MathBridgeFeedbackTools.validateEndpoint((window.MathBridgeFeedbackConfig || {}).labFormspreeEndpoint)
    : '';
  const onlineForm = $('dl-online-form');
  const onlineButton = $('dl-submit-online');
  const onlineFields = $('dl-online-fields');
  let onlineSubmitting = false;
  let previewWasShown = false;
  let reviewedRecord = null;
  const attemptedKey = 'mathbridge.discovery.last-submit-attempt.v1';
  function wasSubmissionAttempted() {
    try { return window.sessionStorage.getItem(attemptedKey) === state.sessionId; }
    catch (_) { return false; }
  }
  function markSubmissionAttempted() {
    try { window.sessionStorage.setItem(attemptedKey, state.sessionId); }
    catch (_) { /* Storage is optional; the server confirmation is authoritative. */ }
  }
  function sendFields() {
    captureNotes();
    return {
      module: 'Probability Discovery Lab v1',
      session_id: state.sessionId,
      activity_code: state.notes.activityCode || '',
      recorded_at: new Date().toISOString(),
      completed_steps: STEPS.filter(function (step) { return completions()[step]; }).join('; '),
      prediction_score_out_of_3: state.pre ? M.gradeQuestions(M.PRE_QUESTIONS, state.pre.answers).score : 'not completed',
      first_checkpoint_score_out_of_3: state.postFirst ? M.gradeQuestions(M.POST_QUESTIONS, state.postFirst.answers).score : 'not completed',
      latest_checkpoint_score_out_of_3: state.postLatest ? M.gradeQuestions(M.POST_QUESTIONS, state.postLatest.answers).score : 'not completed',
      checkpoint_attempts: state.postAttempts,
      prediction_answer_letters: state.pre ? state.pre.answers.map(function (n) { return String.fromCharCode(65 + n); }).join(' ') : '',
      first_checkpoint_answer_letters: state.postFirst ? state.postFirst.answers.map(function (n) { return String.fromCharCode(65 + n); }).join(' ') : '',
      prediction_note: state.notes.prediction,
      experiment_observations: state.notes.observation,
      explanation: state.notes.explanation,
      clearer_idea: state.notes.idea,
      got_stuck: state.notes.stuck,
      suggested_fix: state.notes.fix,
      recent_experiments: state.history.slice(-3).map(function (entry) {
        return entry.action + ': ' + entry.results.map(function (r) { return 'p=' + r.p + ', n=' + r.n + ', sample=' + fixed(r.proportion); }).join(' | ');
      }).join('\n'),
      consent_to_share: 'Yes — explicitly selected by learner'
    };
  }
  function populateOnlineFields(data) {
    onlineFields.replaceChildren();
    Object.keys(data).forEach(function (key) {
      const input = document.createElement('input');
      input.type = 'hidden';
      input.name = key;
      input.value = String(data[key]);
      onlineFields.append(input);
    });
  }
  $('dl-preview-submission').addEventListener('click', function () {
    const data = sendFields();
    persist();
    reviewedRecord = data;
    populateOnlineFields(data);
    $('dl-record-preview').textContent = Object.keys(data).map(function (key) { return key.replace(/_/g, ' ') + ': ' + data[key]; }).join('\n\n');
    $('dl-record-preview').hidden = false;
    previewWasShown = true;
    message('dl-online-message', 'Preview ready. Sharing is optional. Tick the consent checkbox only if you want to submit this record.');
  });
  onlineForm.addEventListener('submit', function (event) {
    if (onlineSubmitting) { event.preventDefault(); return; }
    if (!labFormEndpoint) { event.preventDefault(); message('dl-online-message', 'Online submission is not connected. You can still download your record.', true); return; }
    if (!previewWasShown) { event.preventDefault(); message('dl-online-message', 'Review what will be sent before submitting.', true); $('dl-preview-submission').focus(); return; }
    if (!$('dl-online-consent').checked) { event.preventDefault(); message('dl-online-message', 'Please confirm that you wish to share this record.', true); $('dl-online-consent').focus(); return; }
    if (wasSubmissionAttempted() && !window.confirm('A submission was already attempted for this session. Check Formspree first to avoid sending a duplicate. Submit again?')) {
      event.preventDefault(); return;
    }
    // Guard against changes to answers or notes after the learner reviewed the record.
    const currentData = sendFields();
    if (!reviewedRecord) {
      event.preventDefault();
      message('dl-online-message', 'Please review your learning record first.', true);
      return;
    }
    currentData.recorded_at = reviewedRecord.recorded_at;
    if (JSON.stringify(currentData) !== JSON.stringify(reviewedRecord)) {
      event.preventDefault();
      previewWasShown = false;
      reviewedRecord = null;
      $('dl-online-consent').checked = false;
      $('dl-record-preview').hidden = true;
      message('dl-online-message', 'Your learning record changed after the preview. Review the latest version before submitting.', true);
      return;
    }
    populateOnlineFields(reviewedRecord);
    onlineForm.action = labFormEndpoint;
    onlineForm.method = 'post';
    persist();
    markSubmissionAttempted();
    onlineSubmitting = true;
    onlineButton.disabled = true;
    message('dl-online-message', 'Opening Formspree. Only its confirmation page can verify whether your record was received.');
    // Native POST navigates to Formspree, where confirmation / verification occurs.
  });
  window.addEventListener('pageshow', function () {
    onlineSubmitting = false;
    onlineButton.disabled = !labFormEndpoint;
    if (wasSubmissionAttempted()) {
      message('dl-online-message', 'A submission was attempted for this session. If Formspree confirmed it, you do not need to submit again.');
    }
  });
  if (labFormEndpoint) {
    onlineForm.action = labFormEndpoint;
    onlineButton.disabled = false;
    $('dl-online-hint').textContent = 'Sent only after you review and consent; Formspree handles confirmation.';
  } else {
    $('dl-online-hint').textContent = 'Not connected. Download remains available.';
  }

  $('dl-download-text').addEventListener('click', function () { downloadRecord('text'); });
  $('dl-download-csv').addEventListener('click', function () { downloadRecord('csv'); });
  $('dl-reset-session').addEventListener('click', function () {
    if (!window.confirm('Start a new Probability Discovery Lab session? This clears only this activity on this device. Download any work you want to keep first.')) return;
    window.clearTimeout(persistTimer);
    state = newState();
    markedWobble = null;
    Object.keys(NOTE_FIELDS).forEach(function (key) { $(NOTE_FIELDS[key]).value = ''; $(NOTE_FIELDS[key]).removeAttribute('aria-invalid'); });
    ['dl-pre-message', 'dl-post-message', 'dl-explain-message', 'dl-feedback-message', 'dl-export-message'].forEach(function (id) { message(id, ''); });
    $('dl-wobble-note').hidden = true;
    persist();
    renderQuestions('pre');
    renderQuestions('post');
    renderPredictionReview();
    renderScores();
    renderExperiment();
    renderProgress();
    renderSessionCaption();
    message('dl-sim-message', 'A fresh session is ready. Start with your predictions.');
    window.location.hash = 'predict';
  });
  function renderSessionCaption() {
    text('dl-session-caption', 'Session ' + state.sessionId + ' · No name or account needed.');
  }
  function updateActiveStep() {
    const offset = 140;
    let active = STEPS[0];
    STEPS.forEach(function (step) {
      if ($(step).getBoundingClientRect().top <= offset) active = step;
    });
    document.querySelectorAll('[data-step-link]').forEach(function (link) {
      if (link.dataset.stepLink === active) link.setAttribute('aria-current', 'step');
      else link.removeAttribute('aria-current');
    });
  }
  let scrollQueued = false;
  window.addEventListener('scroll', function () {
    if (scrollQueued) return;
    scrollQueued = true;
    window.requestAnimationFrame(function () { updateActiveStep(); scrollQueued = false; });
  }, { passive: true });
  if (window.ResizeObserver) {
    let resizeQueued = false;
    const observer = new ResizeObserver(function () {
      if (resizeQueued) return;
      resizeQueued = true;
      window.requestAnimationFrame(function () { renderChart(); resizeQueued = false; });
    });
    observer.observe($('dl-chart-shell'));
  } else window.addEventListener('resize', renderChart);
  window.addEventListener('pagehide', function () { captureNotes(); persist(); });
  renderQuestions('pre');
  renderQuestions('post');
  renderPredictionReview();
  renderScores();
  renderExperiment();
  renderProgress();
  renderSessionCaption();
  updateActiveStep();
  if (!storageAvailable) text('dl-save-status', 'Browser saving is unavailable. Download your record before leaving.');
  else if (restoreWarning) text('dl-save-status', restoreWarning);
  else if (restored) text('dl-save-status', 'Your saved session was restored on this browser.');
  else persist();
}());
