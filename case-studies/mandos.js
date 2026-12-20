/* ============================================
   MANDOS (Health Frontier NYC Hackathon) case study content.
   Schema: see case-studies/_template.js
   Rendered by js/story.js into work/mandos/index.html.

   Source: Uma's Mandos build brief (December 8, 2026). Every number
   on this page comes from that brief's fact sheet; add none that
   isn't there. Never say Mandos predicts, detects, diagnoses or
   prevents Alzheimer's, and don't link the app's code repo (private).

   App screens in images/story/mandos/ are cropped from the Mandos
   app's own screenshots (public/screens in the app repo).
   ============================================ */

(window.CaseStudies ||= {}).mandos = {

  meta: {
    slug: 'mandos',
    homeCard: 'mandos',
    title: 'Mandos',
    subtitle: "A model that learns the baseline of someone at risk of Alzheimer's, so the family notices before the crisis.",
    tags: ['Health Frontier NYC Hackathon', 'December 2026', 'Team of 4', 'Role: Design Technologist'],
    hero: { src: 'images/story/mandos/hero-1600.jpg', srcset: 'images/story/mandos/hero-800.jpg 800w, images/story/mandos/hero-1600.jpg 1600w', alt: "Three Mandos screens: Maria's Today view, the Patterns drift chart and the clinician brief", width: 1600, height: 900 },
    cta: { label: 'Try the live demo', href: 'https://caregiver-copilot-kappa.vercel.app/?reset' },
    skipTo: { label: 'Skip to the product', chapter: 'product' },
  },

  summary: {
    lead: "A hackathon project for families facing early-onset Alzheimer's. A personal model learns how one person usually sleeps, moves and rests, flags when that starts to drift, and gives the whole family and the doctor the same picture.",
    points: [
      { label: 'Event', text: 'Health Frontier NYC Hackathon, December 4 to 5, 2026 (Team 23)' },
      { label: 'Role', text: 'Design Technologist. Led research, strategy, design and the full build.' },
      { label: 'Team', text: 'Nikolas Falco (research), Elaine Ho (product manager), Fahad Kiani (strategist)' },
      { label: 'Built with', text: 'Claude, Claude Code, Figma, Next.js, TypeScript, Modal, ElevenLabs, Vercel, GitHub' },
      { label: 'Status', text: 'Working demo; the model is a work in progress.' },
    ],
    links: { 'Health Frontier NYC Hackathon': 'https://www.linkedin.com/posts/healthcareaiguy_900-applicants-100-builders-36-hours-activity-7535898630973603841-Z3SG' },
    showMetrics: true,
  },

  chapters: [

    {
      id: 'name',
      nav: 'The name',
      heading: 'Why Mandos.',
      layout: 'centered',
      body: [
        'In Spanish, mando means command or authority, and in everyday use it’s the word for a remote control or a game controller. Mandó means “commanded”. In Tolkien’s The Silmarillion, Mandos is a Quenya name meaning “Castle of Custody”: the halls kept by Námo, the keeper who remembers everything.',
        'Mandos is about helping a family take back control when memory starts to slip, and keeping a careful record of the person they love. Read it in the app.',
      ],
      links: { 'Read it in the app': 'https://caregiver-copilot-kappa.vercel.app/about' },
    },

    {
      id: 'problem',
      nav: 'The problem',
      heading: 'The signals are already there. Nobody reads them together.',
      layout: 'wide',
      body: [
        'Robert is 58, an accountant, and still working. He’s sleeping worse, napping more, and last month he got lost driving home. He hasn’t been diagnosed with anything, and his first memory evaluation is weeks away.',
        'The signals are already there, but they’re scattered across a watch, a sleep mat, a door sensor, a patient portal and a family group chat. No single source sees the pattern, and each doctor sees only a slice.',
        'That gap is costly. In a 2024 Swedish study of 1,213 patients, primary care doctors without biomarkers identified Alzheimer’s disease pathology correctly 58% of the time, and dementia specialists 71% of the time. A blood test got about 90% right. Better information changes the outcome.',
        '(Robert and his family are a fictional persona.)',
      ],
      links: { 'a 2024 Swedish study': 'https://jamanetwork.com/journals/jama/article-abstract/2821669' },
      visual: {
        type: 'results',
        max: 100,
        title: 'Identified Alzheimer’s disease pathology correctly',
        bars: [
          { label: 'Primary care doctors, without biomarkers', value: 58, suffix: '%' },
          { label: 'Dementia specialists', value: 71, suffix: '%' },
          { label: 'Blood test', value: 90, display: 'about 90%', strong: true },
        ],
        caption: 'Palmqvist et al., JAMA 2024. 1,213 patients in Sweden.',
        links: { 'Palmqvist et al., JAMA 2024': 'https://jamanetwork.com/journals/jama/article-abstract/2821669' },
      },
    },

    {
      id: 'research',
      nav: 'Research',
      heading: 'Three questions: what changes early, what data exists, who carries the load.',
      layout: 'wide',
      body: [
        'I started with three questions: what changes early, does real data exist to build on, and who actually carries the load.',
      ],
      visual: {
        type: 'step-cards',
        numbered: false,
        highlightLast: false,
        label: 'Research findings',
        items: [
          { title: 'Signals', text: 'Sleep, night-time wandering, activity and missed medicines are already captured by consumer devices many families own. Nobody reads them together.' },
          { title: 'Data', text: 'TIHM, an open dataset from an NHS trust in the UK, shows this kind of monitoring works at research scale. It covers 56 people living with dementia over 2,803 days, with door and motion sensors, sleep mats and vitals, plus alerts verified by clinicians. It set the shape of our model’s inputs. Larger cohorts such as NACC and ADNI need an application, which ruled them out for a weekend.' },
          { title: 'Care', text: 'Nearly 13 million unpaid family members and friends cared for someone with dementia in the US last year, giving more than 19 billion hours of care. Most people with dementia live with at least one other condition, and medicines from different doctors can interact in ways that look like memory decline. The product’s clinician brief was designed around that.' },
        ],
        links: {
          'TIHM': 'https://doi.org/10.1038/s41597-023-02519-y',
          'Nearly 13 million unpaid family members and friends': 'https://www.alz.org/news/2026/facts-figures-report-brain-health',
          'Most people with dementia live with at least one other condition': 'https://www.ncbi.nlm.nih.gov/pmc/articles/PMC12063063/',
        },
      },
    },

    {
      id: 'gaps',
      nav: 'Breaking down the need',
      heading: 'Breaking down the need, in two days.',
      layout: 'wide',
      body: [
        'Before designing anything, I broke the space down: who carries the work, what each kind of tool covers, and where it falls short. Each angle narrowed who the product was for and what it was allowed to claim, and the gaps showed where Mandos fits.',
      ],
      visual: {
        type: 'step-cards',
        kicker: 'Angle',
        label: 'Four angles on the need, ending at where Mandos fits: the fastest path to a doctor’s evaluation',
        items: [
          {
            title: 'A caregiver’s voice diary',
            fields: [
              { label: 'Who it serves', text: 'The caregiver' },
              { label: 'What it covers', text: 'Voice notes become tagged timeline entries and a one-page summary for the neurologist.' },
              { label: 'The gap', text: 'It depends on a tired caregiver remembering to log.' },
            ],
          },
          {
            title: 'The patient on their own',
            fields: [
              { label: 'Who it serves', text: 'The patient, using the phone alone' },
              { label: 'What it covers', text: 'Early-stage patients can manage this themselves.' },
              { label: 'The gap', text: 'The worry and the work sit with the family.' },
            ],
          },
          {
            title: 'Every signal, for the whole care circle',
            fields: [
              { label: 'Who it serves', text: 'The whole care circle' },
              { label: 'What it covers', text: 'Health records, wearables, home sensors and everyone involved in care.' },
              { label: 'The gap', text: 'Powerful, but it reads like a dashboard with no single job.' },
            ],
          },
          {
            title: 'Where Mandos fits: the fastest path to a doctor’s evaluation',
            fields: [
              { label: 'Who it serves', text: 'Early-onset and pre-diagnosis. Robert is 58 and consents for himself.' },
              { label: 'What it does', text: 'One job: get the right evidence to a doctor sooner.' },
              { label: 'What it never does', text: 'Diagnose.' },
            ],
          },
        ],
      },
      insight: { label: 'Finding', text: 'The constraint made the product sharper. “Never diagnose” lowered the regulatory risk, settled the consent question, and gave every screen one test: does this help the doctor see the pattern sooner?' },
    },

    {
      id: 'insight',
      nav: 'The insight',
      heading: 'No single device sees the pattern.',
      layout: 'quote',
      quote: { text: 'Alone, each signal is noise. Together, it’s a pattern worth a doctor’s look.' },
      body: [
        'One bad night means nothing. More naps, fewer steps and a higher heart rate asleep, all moving in the same week against his own normal, is worth raising.',
      ],
      visual: {
        type: 'flow',
        label: 'Five sources flow into one model, then into one brief for the doctor',
        stages: [
          { label: 'Five sources', items: [{ title: 'Watch' }, { title: 'Sleep mat' }, { title: 'Door sensor' }, { title: 'Health records' }, { title: 'Family notes' }] },
          { label: 'One model', items: [{ title: 'His normal', text: 'Compares Robert to himself', strong: true }] },
          { label: 'One brief', items: [{ title: 'Clinician brief', text: 'What changed, shared before the visit' }] },
        ],
      },
    },

    {
      id: 'model',
      nav: 'The model',
      heading: 'The model compares Robert to himself.',
      layout: 'wide',
      body: [
        'Instead of comparing Robert to population averages, Mandos compares him to himself.',
        'It runs as a Python job on Modal, with a copy inside the app as a fail-safe. I chose a simple statistic that can be explained over a black box, on purpose: the family and the doctor both need to see why something was flagged.',
      ],
      links: { 'Modal': 'https://modal.com' },
      visual: {
        type: 'journey',
        stops: [
          { label: 'Features', text: 'Each day becomes 7 numbers: sleep hours, times up at night, door opens at night, heart rate asleep, steps, nap minutes and missed doses.' },
          { label: 'Learn his normal', text: 'From his first few weeks, the model learns his usual value for each one and how much he normally varies.' },
          { label: 'Score', text: 'Each day gets a drift score for how far it sits from his normal, across all 7 signals together.' },
          { label: 'Flag', text: 'A day scoring 2.5 or more is flagged, and left out of what the model learns, so a slow decline can’t quietly become “his normal”. After several flagged days in a row, it names the signals that moved most for the doctor’s brief.' },
        ],
      },
      media: [
        { frame: 'phone', src: 'images/story/mandos/screen-patterns-690.jpg', alt: 'Patterns: the drift chart shows four days above his normal', width: 690, height: 1502 },
      ],
    },

    {
      id: 'results',
      nav: 'Model results',
      kicker: 'Work in progress',
      heading: 'I tested it on real data. It doesn’t predict anything yet.',
      layout: 'wide',
      body: [
        'The demo runs on sample data for a fictional family. So I tested the same method on TIHM, real at-home data from the NHS. It ran end to end on 47 people and 2,018 days. It also told me something I didn’t want to hear: it doesn’t predict anything yet. Clinician-marked events were no more likely after a flagged day than after a normal one.',
      ],
      links: { 'TIHM': 'https://zenodo.org/records/7622128' },
      visual: {
        type: 'results',
        tag: 'Work in progress',
        max: 100,
        title: 'TIHM test: 47 people, 2,018 days',
        barsTitle: 'Days followed by a clinician-marked event within 3 days',
        bars: [
          { label: 'Flagged days', value: 37, suffix: '%', strong: true },
          { label: 'All other days', value: 40, suffix: '%' },
        ],
        tableCaption: 'Three approaches tested on TIHM, and their results',
        columns: ['Approach', 'Result'],
        rows: [
          ['Personal baseline, flag at 2.5', 'Flagged 30% of days. 37% of flagged days were followed by an event within 3 days, compared with 40% of other days.'],
          ['Stricter: 2 or more signals, agitation events only', 'Flagged 10% of days. Still at chance.'],
          ['Trained models, tested on people they hadn’t seen', 'AUC 0.50 (logistic regression) and 0.55 (gradient boosting), where 0.50 is chance.'],
        ],
        caption: 'My TIHM run, December 2026.',
      },
      insight: { label: 'Finding', text: 'That’s a real result, and a useful one. Daily sensor counts on their own aren’t enough. Night-time door events and night activity carried the strongest hints. The missing context is what the rest of Mandos was built to collect: Robert’s own voice check-ins and what his family notices. The case for keeping the family in the loop is stronger, not weaker.' },
    },

    {
      id: 'product',
      nav: 'The product',
      heading: 'One family, two views.',
      body: [
        'A switch at the top moves between Maria (caregiver) and Robert (patient). Each screen is tied to a person.',
        'All people and health data in the demo are fictional. Mandos is not a medical device and never diagnoses.',
      ],
      visual: {
        type: 'pinned',
        frame: 'phone',
        kicker: 'Screen',
        steps: [
          { label: 'Onboarding', text: 'Connect devices and records, invite the care circle, and Robert says yes to exactly what he shares.', media: { src: 'images/story/mandos/screen-onboarding-690.jpg', alt: 'Onboarding: All of your loved one’s care data in one place. Who’s setting this up? I’m caring for someone, or This is for me', width: 690, height: 1502 } },
          { label: 'Today (Maria)', text: 'Last night at a glance, a voice note button, and a drift alert that links to its evidence.', media: { src: 'images/story/mandos/screen-today-690.jpg', alt: 'Maria’s Today screen: 6 h 50 m asleep with 3 wake-ups, and Dad left the house at 2:10 AM and came back at 2:24', width: 690, height: 1502 } },
          { label: 'Patterns', text: 'The drift chart and the three signals that moved most, in plain words.', media: { src: 'images/story/mandos/screen-patterns-690.jpg', alt: 'Patterns: drifting from his normal for 4 days, with naps, steps and heart rate asleep shifting together', width: 690, height: 1502 } },
          { label: 'Family', text: 'The whole care circle in one thread. Ask “How did Dad sleep?” and get an answer from his data.', media: { src: 'images/story/mandos/screen-family-690.jpg', alt: 'Family chat: Mandos posts last night’s door exit and the drift, and Sam and Grace reply', width: 690, height: 1502 } },
          { label: 'Clinician brief', text: 'One page for his doctor: what changed and three numbers, shared before the visit.', media: { src: 'images/story/mandos/screen-brief-690.jpg', alt: 'Clinician brief for Dr. Okafor: what changed, with naps, steps and heart rate asleep, and three numbers', width: 690, height: 1502 } },
          { label: 'Robert’s home', text: 'A simple daily check-in by voice. He’s a participant, not a subject.', media: { src: 'images/story/mandos/screen-dad-home-690.jpg', alt: 'Robert’s home: How are you doing today, Robert? with a Press and talk button, and a daily question', width: 690, height: 1494 } },
          { label: 'Readiness (optional)', text: 'How complete the picture is before the appointment.', media: { src: 'images/story/mandos/screen-readiness-690.jpg', alt: 'Dad’s readiness before Dr. Okafor: 70% complete, with baseline learned, data collected, data needed and tests to consider', width: 690, height: 1502 } },
        ],
      },
    },

    {
      id: 'ai-build',
      nav: 'Built with AI',
      heading: 'I built it end to end by directing AI tools.',
      layout: 'wide',
      body: [
        'I’m a product designer, and I built Mandos end to end by directing AI tools: research, model, app, voice and deployment, over the two days of the hackathon.',
      ],
      visual: [
        {
          type: 'flow',
          label: 'Build workflow: research with Claude, design in Figma, build with Claude Code, GitHub, then Vercel. Modal and ElevenLabs feed the app.',
          stages: [
            { items: [{ title: 'Research', text: 'with Claude' }] },
            { items: [{ title: 'Design', text: 'in Figma' }] },
            { items: [{ title: 'Build', text: 'with Claude Code' }] },
            { items: [{ title: 'GitHub', text: 'version control' }] },
            { items: [{ title: 'Vercel', text: 'the live app', strong: true }] },
          ],
          feedsLabel: 'Feeding the app',
          feeds: [{ title: 'Modal', text: 'the model' }, { title: 'ElevenLabs', text: 'voice' }],
        },
        {
          type: 'results',
          tableCaption: 'Tools and what each one did',
          columns: ['Tool', 'What it did'],
          rows: [
            ['Claude and Claude Code', 'My working partners across the project: research, finding and checking the dataset, strategy, pitch copy and checking every source. Claude Code wrote and changed the app’s code from plain-language direction, one step at a time, with me testing each step.'],
            ['Figma', 'Visual design and the design system: colours, type and screens.'],
            ['Next.js + TypeScript', 'The app itself, a phone-first web app.'],
            ['Modal', 'Runs the personal-baseline model as a Python job in the cloud.'],
            ['ElevenLabs', 'Speech to text for voice notes and Robert’s check-ins, called from a server route so the key stays private.'],
            ['Vercel', 'Hosting and automatic deploys from GitHub.'],
            ['GitHub', 'Version control (private repo).'],
            ['Python (pandas, scikit-learn)', 'The real-data test on TIHM.'],
          ],
          links: {
            'Claude Code': 'https://claude.com/claude-code',
            'Modal': 'https://modal.com',
            'ElevenLabs': 'https://elevenlabs.io',
            'Vercel': 'https://vercel.com',
          },
        },
      ],
      insight: { label: 'What AI did and didn’t do', text: 'AI wrote most of the code, and I made the product decisions: who it’s for, what it’s allowed to claim, what to cut, and when the evidence wasn’t good enough.' },
    },

    {
      id: 'trust',
      nav: 'Trust by design',
      heading: 'Trust is the core feature, not a settings page.',
      layout: 'wide',
      visual: {
        type: 'step-cards',
        numbered: false,
        highlightLast: false,
        label: 'Trust principles',
        items: [
          { title: 'Observations, never diagnoses', text: 'Every flag shows what it rests on and is framed for a doctor to evaluate. Not FDA cleared.' },
          { title: 'Consent first', text: 'Nothing is recorded or shared until Robert says yes, and he can change his mind at any time.' },
          { title: 'Fail-safe', text: 'If Mandos is down, each device’s own alerts keep working.' },
        ],
      },
    },

    {
      id: 'vision',
      nav: 'The vision',
      heading: 'From one family to a research dataset.',
      layout: 'centered',
      body: [
        'Today, Mandos helps one family get to a doctor sooner. The bigger idea is what happens when many families opt in.',
        'Consented, long-term, at-home data from the years before a diagnosis is exactly what Alzheimer’s research lacks. TIHM shows that data like this can be collected. A product that families actually want to use could collect it at a scale that changes what we know about how the disease begins.',
      ],
    },

    {
      id: 'next-steps',
      nav: 'Next steps',
      heading: 'What comes next.',
      layout: 'wide',
      visual: {
        type: 'step-cards',
        highlightLast: false,
        label: 'Next steps',
        items: [
          { title: 'Richer signals', text: 'Add Robert’s voice check-ins and family notes as model inputs, weight night-time door and activity signals, then re-test on TIHM.' },
          { title: 'Real AI chat and search', text: 'Connect the Anthropic API so the family can ask Mandos open questions and search across notes, check-ins and records. Today, family chat answers from fixed templates. (Planned, not built.)' },
          { title: 'Bigger data', text: 'Apply for access to larger cohorts such as NACC or ADNI.' },
          { title: 'Clinician testing', text: 'Test the one-page brief with two or three neurologists.' },
          { title: 'Family research', text: 'Interview families about what they would actually share, and with whom.' },
          { title: 'Research consent', text: 'Design how families opt in to sharing data for research, separate from consent for care.' },
        ],
      },
    },
  ],

  metrics: {
    heading: 'By the numbers',
    items: [
      { value: 2, label: 'days, from brief to working demo' },
      { value: 7, label: 'daily signals in his normal' },
      { value: 47, label: 'real people in the model test', detail: 'TIHM, NHS at-home data' },
      { value: 2018, label: 'real days tested', detail: 'still at chance: work in progress' },
    ],
  },

  reflection: {
    heading: 'Reflection',
    lines: [
      '[PLACEHOLDER: DRAFT, Uma to review before publishing]',
      'Break the need down before designing. In two days we mapped who carries the work and where each kind of tool falls short, and that changed who the product was for before it changed what it looked like. The version that worked had the narrowest job: get the right evidence to a doctor sooner. Saying no to diagnosing made every later decision easier.',
      'Design for autonomy that might change. Robert can still decide for himself, so consent had to be his, not his family’s. Designing for someone who has full control today, and may have less of it later, made trust the core feature rather than a settings page.',
      'A designer can ship the whole thing. I directed AI tools through research, the model, the app, voice and deployment. The AI wrote most of the code. My job was the judgment: what to build, what to cut, and what we were allowed to claim.',
      'A negative result is still a result. When I tested the model on real NHS home data, it didn’t predict anything yet. That was hard to see, but it sharpened the product. Sensors alone aren’t enough, and the human signals Mandos collects, Robert’s check-ins and his family’s notes, are the part worth building next.',
    ],
  },

  further: {
    heading: 'Credits and sources',
    intro: 'Team 23: Uma (design technologist, led the build), Nikolas Falco (research), Elaine Ho (product manager), Fahad Kiani (strategist).',
    items: [
      { title: 'Health Frontier NYC Hackathon', meta: 'The event, December 4 to 5, 2026 · LinkedIn', href: 'https://www.linkedin.com/posts/healthcareaiguy_900-applicants-100-builders-36-hours-activity-7535898630973603841-Z3SG' },
      { title: 'Blood Biomarkers to Detect Alzheimer Disease in Primary and Secondary Care', meta: 'Palmqvist S. et al. · JAMA, 2024', href: 'https://jamanetwork.com/journals/jama/article-abstract/2821669' },
      { title: 'TIHM: An open dataset for remote healthcare monitoring in dementia', meta: 'Palermo F. et al. · Scientific Data, 2023', href: 'https://doi.org/10.1038/s41597-023-02519-y' },
      { title: 'TIHM dataset', meta: 'Surrey and Borders Partnership NHS Foundation Trust · CC BY 4.0 · Zenodo', href: 'https://zenodo.org/records/7622128' },
      { title: '2026 Alzheimer’s Disease Facts and Figures', meta: 'Alzheimer’s Association, 2026 · caregiver numbers', href: 'https://www.alz.org/news/2026/facts-figures-report-brain-health' },
      { title: 'Bridging the Gaps in Dementia Care: A Call for Integrated Comorbidity Management', meta: 'Canete J. · Health Science Reports, 2025 (cites Zhang et al. for the 87% comorbidity figure)', href: 'https://www.ncbi.nlm.nih.gov/pmc/articles/PMC12063063/' },
      { title: 'Skip onboarding: open the demo at the drift alert', meta: 'Live demo', href: 'https://caregiver-copilot-kappa.vercel.app/?demo' },
    ],
  },

  next: {
    name: 'Kindred',
    homeCard: 'kindred',
    href: '/work/kindred/',
    story: true,
    title: 'Securely training AI on private data',
    subtitle: 'OpenMined · CMU Capstone',
    image: { src: 'images/story/kindred/om-logo-800.jpg', alt: 'OpenMined logo and name' },
  },
};
