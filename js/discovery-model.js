/* Probability Discovery Lab: pure mathematics and assessment data.
 * A run models independent Bernoulli trials with one fixed probability p.
 * No storage, DOM, network, or chart dependencies live in this module.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.MathBridgeDiscoveryModel = factory();
  }
}(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const MAX_TRIALS = 10000;
  const PRE_QUESTIONS = [
    {
      id: 'pre-frequency',
      concept: 'finite-frequency',
      prompt: 'A fair coin is tossed independently 10 times. Which statement is correct?',
      options: [
        'There must be exactly 5 heads.',
        'The number of heads can vary, although each toss has a probability of 0.5 of heads.',
        'Every possible number of heads, from 0 to 10, is equally likely.'
      ],
      answer: 1,
      feedback: [
        'Five is the expected number of heads, not a requirement for every experiment. A finite run can give a different count.',
        'Correct. Each toss has probability 0.5 of heads, but the observed count in 10 tosses can be any integer from 0 to 10.',
        'The counts are not equally likely. Many different sequences give 5 heads, while only one sequence gives 10 heads.'
      ]
    },
    {
      id: 'pre-independence',
      concept: 'independence',
      prompt: 'The first 6 tosses of a fair coin are all heads. What is the probability that the next toss is tails?',
      options: [
        'Greater than 0.5.',
        'Less than 0.5.',
        'Exactly 0.5.'
      ],
      answer: 2,
      feedback: [
        'The coin does not compensate for earlier results. Independence keeps the probability of tails at 0.5.',
        'A past streak does not change the next toss when the coin is fair and tosses are independent.',
        'Correct. The previous six results do not change the next toss: the probability of tails remains 0.5.'
      ]
    },
    {
      id: 'pre-sample-size',
      concept: 'sample-size',
      prompt: 'What would you expect when comparing many independent fair-coin experiments?',
      options: [
        'The final proportions from longer experiments usually cluster more tightly around 0.5, although an individual running proportion can move away from 0.5.',
        'Every longer experiment finishes exactly at 0.5.',
        'Each additional toss moves the running proportion closer to 0.5.'
      ],
      answer: 0,
      feedback: [
        'Correct. Larger samples generally give more concentrated final proportions across experiments. An individual running proportion can still temporarily move farther from 0.5.',
        'A larger finite sample does not guarantee an exact half-and-half split. The final proportion can still differ from 0.5.',
        'The law of large numbers describes long-run convergence, not step-by-step improvement. A new toss can increase the distance from 0.5.'
      ]
    }
  ];

  const POST_QUESTIONS = [
    {
      id: 'post-frequency',
      concept: 'finite-frequency',
      prompt: 'A fair coin is tossed independently 100 times and produces 62 heads. Which conclusion is justified?',
      options: [
        'A fair coin could not produce this result.',
        'Later tosses must produce extra tails to restore balance.',
        'This result is possible under the fair-coin model.'
      ],
      answer: 2,
      feedback: [
        'Sixty-two heads is possible under the fair-coin model. Fifty is the expected count, not a guaranteed result.',
        'Independent tosses do not compensate for earlier results. The next toss still has probability 0.5 of tails.',
        'Correct. This result is possible under the stated model. Possibility alone would not establish whether an unknown real coin is fair.'
      ]
    },
    {
      id: 'post-independence',
      concept: 'independence',
      prompt: 'A spinner lands on red or blue with equal probability. Spins are independent. After five blues in a row, what is the probability of red on the next spin?',
      options: [
        '1/2.',
        '2/3.',
        '1/3.'
      ],
      answer: 0,
      feedback: [
        'Correct. The next spin is independent, and the probability of red stays at 1/2 despite the five earlier blues.',
        'Red does not become more likely to compensate for the blue streak. Independence keeps its probability at 1/2.',
        'The blue streak does not make red less likely on the next independent spin. Its probability remains 1/2.'
      ]
    },
    {
      id: 'post-sample-size',
      concept: 'sample-size',
      prompt: 'Group A runs many independent experiments of 10 fair-coin tosses. Group B does the same with 1,000 tosses per experiment. Which pattern would you expect?',
      options: [
        'Every result in Group B is closer to 0.5 than every result in Group A.',
        "Group B's final proportions are generally more concentrated around 0.5, but individual running proportions can still move away from it.",
        'Any experiment that reaches 0.5 stays there permanently.'
      ],
      answer: 1,
      feedback: [
        'A 10-toss run can end at exactly 0.5 while a 1,000-toss run does not. Greater concentration is not a guarantee for every pair of results.',
        'Correct. Larger samples reduce the variance across experiments. This is compatible with fluctuations within an individual experiment.',
        'Reaching 0.5 does not lock the proportion there. For example, one head after 50 heads in 100 tosses changes it from 50/100 to 51/101.'
      ]
    }
  ];

  function finiteNumber(value, name) {
    if (typeof value !== 'number' || !Number.isFinite(value)) {
      throw new TypeError(name + ' must be a finite number.');
    }
  }

  function integerBetween(value, min, max, name) {
    finiteNumber(value, name);
    if (!Number.isInteger(value) || value < min || value > max) {
      throw new RangeError(name + ' must be an integer from ' + min + ' to ' + max + '.');
    }
  }

  function probability(p) {
    finiteNumber(p, 'p');
    if (p < 0 || p > 1) throw new RangeError('p must be between 0 and 1.');
  }

  function generator(random) {
    if (typeof random !== 'function') throw new TypeError('random must be a function.');
  }

  function nextHead(p, random) {
    const value = random();
    finiteNumber(value, 'random()');
    if (value < 0 || value >= 1) {
      throw new RangeError('random() must return a number in [0, 1).');
    }
    return value < p ? 1 : 0;
  }

  function validateRun(run) {
    if (!run || typeof run !== 'object' || Array.isArray(run)) {
      throw new TypeError('run must be an experiment record.');
    }
    integerBetween(run.n, 0, MAX_TRIALS, 'run.n');
    probability(run.p);
    integerBetween(run.heads, 0, run.n, 'run.heads');
    if (!Array.isArray(run.counts) || run.counts.length !== run.n) {
      throw new TypeError('run.counts must contain one cumulative count per toss.');
    }
    let previous = 0;
    for (let index = 0; index < run.counts.length; index += 1) {
      const count = run.counts[index];
      integerBetween(count, 0, index + 1, 'Cumulative count');
      if (count - previous !== 0 && count - previous !== 1) {
        throw new RangeError('Each toss must add zero or one to the cumulative count.');
      }
      if ((run.p === 0 && count !== 0) || (run.p === 1 && count !== index + 1)) {
        throw new RangeError('Counts must agree with a probability of 0 or 1.');
      }
      previous = count;
    }
    if (run.heads !== previous) {
      throw new RangeError('run.heads must match the final cumulative count.');
    }
  }

  function makeRun(n, p, random = Math.random) {
    integerBetween(n, 0, MAX_TRIALS, 'n');
    probability(p);
    generator(random);
    let heads = 0;
    const counts = [];
    for (let index = 0; index < n; index += 1) {
      heads += nextHead(p, random);
      counts.push(heads);
    }
    return { p, n, heads, counts };
  }

  function extendRun(run, additional, random = Math.random) {
    validateRun(run);
    integerBetween(additional, 0, MAX_TRIALS - run.n, 'additional');
    generator(random);
    const counts = run.counts.slice();
    let heads = run.heads;
    for (let index = 0; index < additional; index += 1) {
      heads += nextHead(run.p, random);
      counts.push(heads);
    }
    return { p: run.p, n: run.n + additional, heads, counts };
  }

  function makeBatch(n, p, count = 5, random = Math.random) {
    integerBetween(n, 0, MAX_TRIALS, 'n');
    probability(p);
    integerBetween(count, 1, 10, 'count');
    generator(random);
    return Array.from({ length: count }, function () { return makeRun(n, p, random); });
  }

  function summarize(run) {
    validateRun(run);
    const proportion = run.n === 0 ? null : run.heads / run.n;
    return {
      n: run.n,
      p: run.p,
      heads: run.heads,
      proportion,
      error: proportion === null ? null : Math.abs(proportion - run.p)
    };
  }

  function findWobble(run) {
    validateRun(run);
    // Prefer a recent example after at least 10 tosses. For shorter runs,
    // or when no later increase exists, look at the earlier adjacent steps.
    function search(first, last) {
      for (let fromN = first; fromN >= last; fromN -= 1) {
        const toN = fromN + 1;
        const before = run.counts[fromN - 1] / fromN;
        const after = run.counts[toN - 1] / toN;
        const beforeError = Math.abs(before - run.p);
        const afterError = Math.abs(after - run.p);
        if (afterError > beforeError + 1e-12) {
          return { fromN, toN, before, after, beforeError, afterError };
        }
      }
      return null;
    }
    return search(run.n - 1, 10) || search(Math.min(run.n - 1, 9), 1);
  }

  function gradeQuestions(questions, answers) {
    if (!Array.isArray(questions) || !Array.isArray(answers)) {
      throw new TypeError('questions and answers must be arrays.');
    }
    if (answers.length !== questions.length) {
      throw new RangeError('Provide exactly one answer for every question.');
    }
    const items = questions.map(function (question, index) {
      if (!question || typeof question.id !== 'string' ||
          !Array.isArray(question.options) || question.options.length === 0 ||
          !Array.isArray(question.feedback) || question.feedback.length !== question.options.length ||
          !question.feedback.every(function (text) { return typeof text === 'string'; })) {
        throw new TypeError('Each question must have an id, options, and feedback for every option.');
      }
      integerBetween(question.answer, 0, question.options.length - 1, 'Correct answer');
      const selected = answers[index];
      integerBetween(selected, 0, question.options.length - 1, 'Selected answer');
      return {
        id: question.id,
        selected,
        correct: selected === question.answer,
        feedback: question.feedback[selected]
      };
    });
    return {
      score: items.filter(function (item) { return item.correct; }).length,
      total: questions.length,
      items
    };
  }

  return Object.freeze({
    PRE_QUESTIONS,
    POST_QUESTIONS,
    makeRun,
    extendRun,
    makeBatch,
    summarize,
    findWobble,
    gradeQuestions
  });
}));
