export const APP_INFO = {
  name: 'ConvoLift',
  tagline: 'Your Personal Speaking Report Card',
  user: {
    name: 'Alex Rivera',
    initials: 'AR',
    goal: 'Product & Software Interviews',
  },
};

export const QUESTION_CATEGORIES = [
  'All',
  'Introduction',
  'Technical',
  'Behavioural',
  'HR',
];

export const INTERVIEW_PROMPTS = [
  {
    id: 'intro-1',
    category: 'Introduction',
    durationSeconds: 90,
    question: 'Tell me about yourself and what led you to apply for this role.',
    focus: 'Conciseness & pacing',
    tip: 'Keep it structured around your background, key strengths, and why this opportunity fits.',
  },
  {
    id: 'intro-2',
    category: 'Introduction',
    durationSeconds: 60,
    question: 'Summarize a recent project or achievement you are most proud of.',
    focus: 'Clarity & impact',
    tip: 'Highlight your specific contribution and the measurable result.',
  },
  {
    id: 'tech-1',
    category: 'Technical',
    durationSeconds: 150,
    question: 'Explain a challenging technical problem you solved recently to a non-technical audience.',
    focus: 'Simplification & vocabulary',
    tip: 'Avoid heavy jargon and focus on the problem, approach, and outcome.',
  },
  {
    id: 'tech-2',
    category: 'Technical',
    durationSeconds: 120,
    question: 'How do you approach debugging an issue when the root cause is unclear?',
    focus: 'Logical structure',
    tip: 'Walk through your steps clearly in order rather than jumping between ideas.',
  },
  {
    id: 'tech-3',
    category: 'Technical',
    durationSeconds: 120,
    question: 'Describe a trade-off you had to make between speed and code quality.',
    focus: 'Decision rationale',
    tip: 'State the constraints, the options you weighed, and how you followed up.',
  },
  {
    id: 'beh-1',
    category: 'Behavioural',
    durationSeconds: 120,
    question: 'Tell me about a time you resolved a disagreement within a team.',
    focus: 'Structure & tone',
    tip: 'Use the STAR framework: Situation, Task, Action, and Result.',
  },
  {
    id: 'beh-2',
    category: 'Behavioural',
    durationSeconds: 150,
    question: 'Describe a project that did not go as planned and what you learned.',
    focus: 'Reflection & ownership',
    tip: 'Acknowledge what went wrong objectively and emphasize the lesson applied later.',
  },
  {
    id: 'beh-3',
    category: 'Behavioural',
    durationSeconds: 120,
    question: 'Share an example of when you had to learn something new under a tight deadline.',
    focus: 'Adaptability & flow',
    tip: 'Explain how you prioritized learning and kept progress moving.',
  },
  {
    id: 'hr-1',
    category: 'HR',
    durationSeconds: 90,
    question: 'Why are you interested in working with our organization?',
    focus: 'Confidence & authenticity',
    tip: 'Connect the company mission or product to your personal career goals.',
  },
  {
    id: 'hr-2',
    category: 'HR',
    durationSeconds: 90,
    question: 'Where do you see your career progressing over the next two to three years?',
    focus: 'Clarity & ambition',
    tip: 'Balance realistic growth with enthusiasm to deepen your skills.',
  },
  {
    id: 'hr-3',
    category: 'HR',
    durationSeconds: 90,
    question: 'What kind of team environment helps you do your best work?',
    focus: 'Self-awareness & pacing',
    tip: 'Mention concrete collaboration habits that help you thrive.',
  },
];

/**
 * Generates a deterministic simulated report using mock data.
 * No real AI analysis is performed in this phase.
 */
export function buildSimulatedReport(prompt, durationSeconds) {
  return {
    ...LATEST_REPORT,
    isSimulated: true,
    sessionTitle: `${prompt.category} Practice Answer`,
    question: prompt.question,
    category: prompt.category,
    recordedAt: new Date().toISOString(),
    durationSeconds: Math.max(1, durationSeconds),
    summary:
      'Your sample answer communicates the core story clearly and closes with a useful takeaway. Cleaning up a few verb tenses, swapping out repeated phrases, and trimming filler words would make the response sound sharper.',
  };
}

export const LATEST_REPORT = {
  sessionTitle: 'Behavioural Practice Answer',
  category: 'Behavioural',
  question: 'Tell me about a time you resolved a disagreement within a team.',
  recordedAt: '2026-12-24',
  durationSeconds: 118,
  overallScore: 76,
  scoreLabel: 'Indicative Feedback Score',
  summary:
    'Your sample answer communicates the core story clearly and closes with a useful takeaway. Cleaning up a few verb tenses, swapping out repeated phrases, and trimming filler words would make the response sound sharper.',
  transcript: [
    {
      id: 't-1',
      text: 'During our final semester capstone project, me and my teammate disagreed on which database we should use for the app.',
      issues: ['grammar'],
      note: 'Subject pronoun order and phrasing can be tightened.',
    },
    {
      id: 't-2',
      text: 'He wanted to use a very good NoSQL option because he thought it was fast, and I was, um, more comfortable with PostgreSQL.',
      issues: ['vocabulary', 'filler'],
      note: 'Contains a vague modifier ("very good") and a filler word ("um").',
    },
    {
      id: 't-3',
      text: 'Instead of arguing for a long time, I suggested we write down the main requirements and compare both choices side by side.',
      issues: [],
    },
    {
      id: 't-4',
      text: 'Like, when we looked at the reporting features we needed, it became clear that relational tables was a better fit for our queries.',
      issues: ['filler', 'grammar'],
      note: 'Opens with filler word "like" and has a subject-verb agreement error.',
    },
    {
      id: 't-5',
      text: 'So we did a really big refactor of the initial draft in one afternoon, and uh, honestly everything went super smooth after that.',
      issues: ['vocabulary', 'filler', 'grammar'],
      note: 'Informal phrasing ("really big", "super smooth") and filler word "uh".',
    },
    {
      id: 't-6',
      text: 'In the end, we both agreed on the decision, delivered the project on time, and communicated much better during the rest of the term.',
      issues: [],
    },
  ],
  grammarIssues: [
    {
      id: 'g-1',
      original:
        'During our final semester capstone project, me and my teammate disagreed on which database we should use for the app.',
      corrected:
        'During our final semester capstone project, my teammate and I disagreed on which database to use for the app.',
      explanation:
        'Use the subject pronoun "I" (not "me") when it is part of the subject performing the action, and place yourself second for more natural, formal phrasing.',
    },
    {
      id: 'g-2',
      original:
        'It became clear that relational tables was a better fit for our queries.',
      corrected:
        'It became clear that relational tables were a better fit for our queries.',
      explanation:
        'The plural subject "relational tables" requires the plural verb "were" to maintain subject–verb agreement.',
    },
    {
      id: 'g-3',
      original: 'Honestly everything went super smooth after that.',
      corrected: 'Everything went smoothly after that.',
      explanation:
        'Use the adverb "smoothly" to describe how the action went, and drop casual intensifiers like "super" in an interview context.',
    },
  ],
  vocabularyImprovements: [
    {
      id: 'v-1',
      original: 'a very good NoSQL option',
      suggestion: 'a capable NoSQL option / a strong NoSQL candidate',
      explanation:
        '"Very good" is vague and overused. Choosing a more specific adjective makes your technical reasoning sound more precise.',
    },
    {
      id: 'v-2',
      original: 'a really big refactor',
      suggestion: 'a substantial refactor / a major restructuring',
      explanation:
        '"Really big" sounds conversational. Stronger alternatives communicate scope clearly and fit professional interviews better.',
    },
    {
      id: 'v-3',
      original: 'super smooth',
      suggestion: 'seamless / much more predictable',
      explanation:
        'Replacing casual adverbs with concrete adjectives helps you sound composed and confident when summarizing results.',
    },
  ],
  fillerWords: [
    { word: 'like', count: 3 },
    { word: 'um', count: 2 },
    { word: 'uh', count: 1 },
  ],
  suggestions: [
    {
      id: 's-1',
      title: 'Pause silently instead of using filler words',
      detail:
        'When transitioning between ideas, leave a brief silent beat rather than filling the gap with "um", "uh", or "like".',
    },
    {
      id: 's-2',
      title: 'Swap vague modifiers for specific words',
      detail:
        'Before your next attempt, pick one or two precise adjectives (e.g., "substantial", "structured", "predictable") to replace phrases like "very good" or "really big".',
    },
    {
      id: 's-3',
      title: 'Check subject–verb agreement on key statements',
      detail:
        'Keep your closing impact sentences concise and direct so plural subjects and verbs stay aligned under interview pressure.',
    },
  ],
};

export const PROGRESS_HISTORY = [
  {
    id: 'hist-1',
    title: 'First Baseline Recording',
    category: 'Introduction',
    question: 'Tell me about yourself and what led you to apply for this role.',
    date: '2026-12-10',
    durationSeconds: 95,
    status: 'completed',
    estimatedScore: 62,
    observed: {
      grammarIssues: 4,
      vocabularyIssues: 4,
      fillerWords: 7,
    },
    report: {
      ...LATEST_REPORT,
      sessionTitle: 'First Baseline Recording',
      category: 'Introduction',
      question: 'Tell me about yourself and what led you to apply for this role.',
      recordedAt: '2026-12-10',
      durationSeconds: 95,
      overallScore: 62,
      scoreLabel: 'Estimated Feedback Score',
      summary:
        'Baseline mock recording. Your main experience is clear, with frequent filler words and a couple of recurring phrasing habits to refine.',
      grammarIssues: [
        {
          id: 'h1-g1',
          original: 'I am having three years experience in web development.',
          corrected: 'I have three years of experience in web development.',
          explanation:
            'Use the simple present "have" for duration/experience and include "of" between "years" and "experience".',
        },
        {
          id: 'h1-g2',
          original: 'Myself Alex, and I completed my degree last year.',
          corrected: 'My name is Alex, and I completed my degree last year.',
          explanation:
            'Avoid starting an introduction with "Myself"; use "My name is" or "I am".',
        },
        {
          id: 'h1-g3',
          original: 'I am working on many projects which helps me learn.',
          corrected: 'I have worked on several projects that helped me learn.',
          explanation:
            'Plural noun "projects" pairs with the plural verb "help" (or past tense "helped").',
        },
        {
          id: 'h1-g4',
          original: 'That is why I am liking this role very much.',
          corrected: 'That is why I am very interested in this role.',
          explanation:
            'Stative verbs like "like" are generally not used in the continuous form.',
        },
      ],
      fillerWords: [
        { word: 'um', count: 4 },
        { word: 'like', count: 2 },
        { word: 'uh', count: 1 },
      ],
    },
  },
  {
    id: 'hist-2',
    title: 'HR Motivation Answer',
    category: 'HR',
    question: 'Why are you interested in working with our organization?',
    date: '2026-12-14',
    durationSeconds: 102,
    status: 'completed',
    estimatedScore: 66,
    observed: {
      grammarIssues: 3,
      vocabularyIssues: 3,
      fillerWords: 6,
    },
    report: {
      ...LATEST_REPORT,
      sessionTitle: 'HR Motivation Answer',
      category: 'HR',
      question: 'Why are you interested in working with our organization?',
      recordedAt: '2026-12-14',
      durationSeconds: 102,
      overallScore: 66,
      scoreLabel: 'Estimated Feedback Score',
      summary:
        'Good enthusiasm for the company mission. Grammar improved slightly compared to your baseline, though a few casual expressions remain.',
      grammarIssues: [
        {
          id: 'h2-g1',
          original: 'I have three years experience working with small teams.',
          corrected: 'I have three years of experience working with small teams.',
          explanation:
            'You fixed "am having" to "have", now just add "of" before "experience".',
        },
        {
          id: 'h2-g2',
          original: 'Your company focus a lot on user feedback.',
          corrected: 'Your company focuses heavily on user feedback.',
          explanation:
            'Singular subject "company" requires the third-person singular verb "focuses".',
        },
        {
          id: 'h2-g3',
          original: 'I want to join because I will learn many thing here.',
          corrected: 'I want to join because I can learn a great deal here.',
          explanation:
            'Use plural "things" after "many", or replace with "a great deal".',
        },
      ],
      fillerWords: [
        { word: 'like', count: 3 },
        { word: 'um', count: 2 },
        { word: 'uh', count: 1 },
      ],
    },
  },
  {
    id: 'hist-3',
    title: 'Technical Walkthrough',
    category: 'Technical',
    question:
      'Explain a challenging technical problem you solved recently to a non-technical audience.',
    date: '2026-12-18',
    durationSeconds: 138,
    status: 'completed',
    estimatedScore: 71,
    observed: {
      grammarIssues: 2,
      vocabularyIssues: 3,
      fillerWords: 4,
    },
    report: {
      ...LATEST_REPORT,
      sessionTitle: 'Technical Walkthrough',
      category: 'Technical',
      question:
        'Explain a challenging technical problem you solved recently to a non-technical audience.',
      recordedAt: '2026-12-18',
      durationSeconds: 138,
      overallScore: 71,
      scoreLabel: 'Estimated Feedback Score',
      summary:
        'Clear step-by-step explanation that avoided unnecessary jargon. Fewer filler words than earlier recordings.',
      grammarIssues: [
        {
          id: 'h3-g1',
          original: 'I have three years of experience building APIs.',
          corrected: 'I have three years of experience building APIs.',
          explanation:
            'Resolved — this phrasing is now grammatically natural and accurate.',
        },
        {
          id: 'h3-g2',
          original: 'The system was slow because the queries was not indexed.',
          corrected: 'The system was slow because the queries were not indexed.',
          explanation:
            'Plural subject "queries" requires the plural verb "were".',
        },
      ],
      fillerWords: [
        { word: 'um', count: 2 },
        { word: 'like', count: 2 },
      ],
    },
  },
  {
    id: 'hist-4',
    title: 'Project Retrospective',
    category: 'Behavioural',
    question:
      'Describe a project that did not go as planned and what you learned.',
    date: '2026-12-21',
    durationSeconds: 124,
    status: 'completed',
    estimatedScore: 74,
    observed: {
      grammarIssues: 2,
      vocabularyIssues: 2,
      fillerWords: 3,
    },
    report: {
      ...LATEST_REPORT,
      sessionTitle: 'Project Retrospective',
      category: 'Behavioural',
      question:
        'Describe a project that did not go as planned and what you learned.',
      recordedAt: '2026-12-21',
      durationSeconds: 124,
      overallScore: 74,
      scoreLabel: 'Estimated Feedback Score',
      summary:
        'Balanced reflection with a concrete lesson learned. Vocabulary choices are becoming noticeably more specific.',
      fillerWords: [
        { word: 'like', count: 2 },
        { word: 'uh', count: 1 },
      ],
    },
  },
  {
    id: 'hist-5',
    title: 'Behavioural Practice Answer',
    category: 'Behavioural',
    question: 'Tell me about a time you resolved a disagreement within a team.',
    date: '2026-12-24',
    durationSeconds: 118,
    status: 'completed',
    estimatedScore: 76,
    observed: {
      grammarIssues: 1,
      vocabularyIssues: 2,
      fillerWords: 2,
    },
    report: {
      ...LATEST_REPORT,
      scoreLabel: 'Estimated Feedback Score',
      fillerWords: [
        { word: 'like', count: 1 },
        { word: 'um', count: 1 },
      ],
    },
  },
];

export const RECURRING_MISTAKES = [
  {
    id: 'mistake-1',
    pattern: 'Using "am having" and omitting "of" in experience statements',
    category: 'Grammar',
    detectedCount: 3,
    latestOccurrence: '2026-12-18',
    status: 'resolved',
    attempts: [
      {
        label: 'Attempt 1',
        date: '2026-12-10',
        text: 'I am having three years experience.',
        note: 'Incorrect continuous tense and missing preposition.',
      },
      {
        label: 'Attempt 2',
        date: '2026-12-14',
        text: 'I have three years experience.',
        note: 'Verb fixed, preposition "of" still missing.',
      },
      {
        label: 'Attempt 3',
        date: '2026-12-18',
        text: 'I have three years of experience.',
        note: 'Corrected and natural phrasing.',
      },
    ],
  },
  {
    id: 'mistake-2',
    pattern: 'Subject–verb agreement with plural nouns ("tables was", "queries was")',
    category: 'Grammar',
    detectedCount: 3,
    latestOccurrence: '2026-12-24',
    status: 'needs_practice',
    attempts: [
      {
        label: 'Attempt 1',
        date: '2026-12-10',
        text: 'Many projects which helps me learn.',
        note: 'Plural subject paired with singular verb "helps".',
      },
      {
        label: 'Attempt 2',
        date: '2026-12-18',
        text: 'The queries was not indexed.',
        note: 'Plural subject paired with singular verb "was".',
      },
      {
        label: 'Attempt 3',
        date: '2026-12-24',
        text: 'Relational tables was a better fit.',
        note: 'Still appears in longer explanatory sentences.',
      },
    ],
  },
  {
    id: 'mistake-3',
    pattern: 'Vague modifiers ("very good", "really big", "super smooth")',
    category: 'Vocabulary',
    detectedCount: 4,
    latestOccurrence: '2026-12-24',
    status: 'needs_practice',
    attempts: [
      {
        label: 'Attempt 1',
        date: '2026-12-14',
        text: 'It is a very good company for learning.',
        note: 'Generic modifier weakens the point.',
      },
      {
        label: 'Attempt 2',
        date: '2026-12-21',
        text: 'We made a really big change to the schedule.',
        note: 'Still leaning on conversational intensifiers.',
      },
      {
        label: 'Attempt 3',
        date: '2026-12-24',
        text: 'Everything went super smooth after that.',
        note: 'Try "seamless" or "predictable" instead.',
      },
    ],
  },
  {
    id: 'mistake-4',
    pattern: 'Sentence-starting filler words ("um", "like")',
    category: 'Filler words',
    detectedCount: 5,
    latestOccurrence: '2026-12-24',
    status: 'needs_practice',
    attempts: [
      {
        label: 'Attempt 1',
        date: '2026-12-10',
        text: '7 filler words detected in opening baseline.',
        note: 'Most common: "um" (4 times).',
      },
      {
        label: 'Attempt 2',
        date: '2026-12-18',
        text: '4 filler words detected during technical answer.',
        note: 'Steady reduction across sessions.',
      },
      {
        label: 'Attempt 3',
        date: '2026-12-24',
        text: '2 filler words detected in latest behavioural answer.',
        note: 'Almost resolved — keep pausing silently.',
      },
    ],
  },
];
