// Lessons and prompts shared by the campaign steps (index.html) and the Learning Center.
// Every activity has a short lesson and a few questions. All numbers are practice numbers.
export var SUBJECTS = [
    { id: 'math', icon: '🧮', name: 'Math', blurb: 'Goals, percentages and totals.', acts: [
      { id: 'math1', title: 'Donations toward a goal',
        lesson: 'A campaign goal is the amount of donations you hope to reach. Percent of goal = donations so far ÷ goal × 100. You can also work out what each dollar buys for the partner: if one meal costs $3, then $30 buys 10 meals. These dollar amounts are practice numbers only. No real money is collected on this site.',
        calc: true,
        fields: [
          ['goal', 'Your practice goal in dollars (example: 500)', 'number'],
          ['donations', 'Practice donations toward the goal so far, in dollars (example: 120)', 'number'],
          ['price', 'Practice cost of one thing the partner provides, like one meal or one hygiene kit, in dollars (example: 3)', 'number'],
          ['apply', 'Apply it: how many of those things would your goal buy for the partner, and how could you say that in a slogan?', 'text']
        ] },
      { id: 'math2', title: 'Track your totals',
        lesson: 'A running total adds each new amount to the sum so far. Tracking donations each day shows whether you are on pace. If your goal is 300 and you want to finish in 5 days, you need about 300 ÷ 5 = 60 per day.',
        fields: [
          ['days', 'How many days will your campaign run?', 'number'],
          ['perday', 'Goal ÷ days: about how much do you need per day (practice dollars)?', 'number'],
          ['apply', 'Apply it: write 3 daily totals for a practice week and say if you are on pace.', 'text']
        ] }
    ] },
    { id: 'english', icon: '📖', name: 'English / Reading', blurb: 'Read, understand and persuade.', acts: [
      { id: 'eng1', title: 'Read and explain',
        lesson: 'Read this passage. "Many Detroit organizations help people find stable work and safe housing. Volunteers and fundraisers give these programs more room to grow." The main idea is the one big point the whole passage makes. Details are the small facts that support it.',
        fields: [
          ['main', 'What is the main idea of the passage?', 'text'],
          ['detail', 'Write one detail that supports it.', 'text'],
          ['apply', 'Apply it: read the "Our Partners" page and write one fact about your partner in your own words.', 'text']
        ] },
      { id: 'eng2', title: 'Write a persuasive announcement',
        lesson: 'A persuasive announcement has a hook (grab attention), a reason (why it matters), and a call to action (what to do and when). Keep it short and respectful.',
        fields: [
          ['hook', 'Hook: write one opening sentence.', 'text'],
          ['reason', 'Reason: why does your campaign matter?', 'text'],
          ['cta', 'Call to action: what should people do, and when?', 'text']
        ] }
    ] },
    { id: 'history', icon: '🌍', name: 'World History', blurb: 'Communities, poverty and how groups help.', acts: [
      { id: 'his1', title: 'Community history',
        lesson: 'Cities change over time. Jobs, housing, and transportation shape which neighborhoods grow and which struggle. Historians ask: what happened, why, and who was affected?',
        fields: [
          ['q', 'Write one question about the history of Detroit that you could research.', 'text'],
          ['source', 'Name one kind of source you could use (library book, museum, official website).', 'text'],
          ['apply', 'Apply it: how could knowing this history help you explain why your partner is needed?', 'text']
        ] },
      { id: 'his2', title: 'How organizations support communities',
        lesson: 'Throughout history, groups such as religious communities, unions and neighborhood groups have helped people in need. Today, nonprofits do this work with donations, volunteers and partnerships.',
        fields: [
          ['how', 'Describe two ways an organization can support a community.', 'text'],
          ['compare', 'How is a school campaign like or different from that kind of help?', 'text']
        ] }
    ] },
    { id: 'science', icon: '🔬', name: 'Science', blurb: 'Sustainability, health and resources.', acts: [
      { id: 'sci1', title: 'Responsible use of resources',
        lesson: 'Sustainability means using resources so there is enough for the future. Reusing, reducing waste and choosing simple materials all help. Public health means keeping a whole community safe and healthy, for example with clean hygiene supplies.',
        fields: [
          ['waste', 'List 2 ways your campaign could create less waste.', 'text'],
          ['health', 'How could your campaign keep people healthy and safe, for example by sharing true health facts?', 'text']
        ] },
      { id: 'sci2', title: 'Test a prediction',
        lesson: 'A hypothesis is a prediction you can test. Example: "If we post flyers two days early, then more people will see our campaign." You test it by collecting data and comparing.',
        fields: [
          ['hyp', 'Write an "If... then..." hypothesis about your campaign.', 'text'],
          ['data', 'What data would you collect to test it?', 'text'],
          ['apply', 'Apply it: how will you change your plan if the data surprises you?', 'text']
        ] }
    ] },
    { id: 'art', icon: '🎨', name: 'Art', blurb: 'Posters, logos and promotion.', acts: [
      { id: 'art1', title: 'Plan a campaign poster',
        lesson: 'Good posters use contrast (dark on light), a clear focal point, large readable text, and a few colors. The most important words should be the biggest.',
        fields: [
          ['focal', 'What is the focal point (the first thing people should see)?', 'text'],
          ['colors', 'Which 2 or 3 colors will you use, and why?', 'text'],
          ['words', 'Write the exact words on your poster (no names or private details).', 'text']
        ] },
      { id: 'art2', title: 'Design a logo idea',
        lesson: 'A logo is a simple symbol that people remember. Simple shapes work best, and it should still be clear when it is small.',
        fields: [
          ['shape', 'Describe your logo using simple shapes.', 'text'],
          ['meaning', 'What does your logo mean for your campaign?', 'text']
        ] }
    ] },
    { id: 'business', icon: '💼', name: 'Business', blurb: 'Marketing, planning and entrepreneurship.', acts: [
      { id: 'bus1', title: 'Know your audience',
        lesson: 'Marketing starts with knowing who you want to reach and what matters to them. The best message for classmates may be different from the best message for neighbors.',
        fields: [
          ['aud', 'Who is your main audience?', 'text'],
          ['msg', 'What message would matter most to them?', 'text'],
          ['where', 'Where or how will you reach them?', 'text']
        ] },
      { id: 'bus2', title: 'Project plan',
        lesson: 'A project plan breaks a big goal into tasks, roles and deadlines. Entrepreneurs also think about risks: what could go wrong, and what is the backup plan?',
        fields: [
          ['tasks', 'List 3 tasks and when each is due.', 'text'],
          ['roles', 'Which roles do you need, and how many people for each (for example "Promotion: 2 people")? Do not write names.', 'text'],
          ['risk', 'What is one risk and your backup plan?', 'text']
        ] }
    ] }
  ];

// ---- Campaign kit: what changes in the campaign steps for each class subject ----
// connect: extra prompts for Step 2. make: the requirement for Step 4. acts: which Learning Center
// activity shows in Step 2 (first) and Step 4 (second). example: shown on the home page.
var GENERIC_CONNECT = [['link', 'What from this unit helps explain the problem or helps the partner? Use your own words.']];
var NUM = 'number';
export var KIT = {
  english: { name: 'English', icon: '📖', acts: ['eng1', 'eng2'],
    example: 'Write a persuasive letter to families about a partner, and name the persuasive techniques you used.',
    connect: [['tech', 'Which persuasive technique from our unit (like ethos, pathos, logos or word choice) could help people care about this problem?'], ['text', 'Which text or idea we studied connects to the partner\'s work? Say how.']],
    make: { title: 'Persuasive techniques', intro: 'Your materials must show persuasive techniques from your class.', fields: [
      ['tech1', 'Technique 1: name it and show where you used it in your materials.'],
      ['tech2', 'Technique 2: name it and show where you used it.'],
      ['why', 'Why will these techniques work on your audience?']] } },
  math: { name: 'Math', icon: '🧮', acts: ['math1', 'math2'],
    example: 'Build a goal tracker and a chart showing what each dollar could help the partner provide.',
    connect: [['data', 'What numbers, rates, percents or graphs from our unit could show the size of this problem?'], ['model', 'What math from this unit will help you set and track your goal?']],
    make: { title: 'Goal tracker and what each dollar buys', intro: 'Use invented practice numbers or estimates. Say where each number came from.', fields: [
      ['goalnum', 'Goal (practice number of dollars or items)', NUM],
      ['tracker', 'Goal tracker: goal ÷ days = amount needed per day. Write 3 practice daily totals and say if you are on pace.'],
      ['dollar', 'What each dollar buys: give 3 examples with the math. Say it is an estimate unless the partner\'s page gives the number.']] } },
  science: { name: 'Science', icon: '🔬', acts: ['sci1', 'sci2'],
    example: 'Make an explainer about hunger or health with facts and sources.',
    connect: [['sci', 'Which science idea from our unit (health, resources, the environment) connects to this problem?'], ['evidence', 'What evidence or data could you look up about it?']],
    make: { title: 'Explainer with facts and sources', intro: 'Explain the problem in your own words, with facts and where they came from.', fields: [
      ['explain', 'Write a short explainer of the problem for your audience.'],
      ['facts', 'List 3 facts you used.'],
      ['sources', 'Sources: where each fact came from (website, book, partner page). Do not list any person\'s name.']] } },
  history: { name: 'History', icon: '🌍', acts: ['his1', 'his2'],
    example: 'Make a short video about how the history of work in Detroit connects to job training needs today.',
    connect: [['hist', 'Which time period or idea from our unit helps explain why this problem exists?'], ['change', 'What changed over time that matters to this problem?']],
    make: { title: 'Explainer with facts and sources', intro: 'Explain the problem in your own words, with facts and where they came from.', fields: [
      ['explain', 'Write a short explainer of the problem for your audience.'],
      ['facts', 'List 3 facts you used.'],
      ['sources', 'Sources: where each fact came from (website, book, partner page). Do not list any person\'s name.']] } },
  art: { name: 'Art', icon: '🎨', acts: ['art1', 'art2'],
    example: 'Design a poster and logo for a campaign, and explain every design choice.',
    connect: [['art', 'Which art idea from our unit (color, contrast, shape, symbols) could help send your message?'], ['feel', 'What feeling do you want people to have when they see your work?']],
    make: { title: 'Design choices for a poster or logo', intro: 'Your materials must show design choices you can explain.', fields: [
      ['piece', 'What are you making (poster, logo, flyer)?'],
      ['choices', 'List 3 design choices (color, shapes, words, layout) and why you made each one.'],
      ['access', 'How did you make it easy to read from far away?']] } },
  business: { name: 'Business', icon: '💼', acts: ['bus1', 'bus2'],
    example: 'Plan a marketing campaign with an audience, a budget and a timeline.',
    connect: [['biz', 'Which business idea from our unit (marketing, budgets, supply and demand) fits this campaign?'], ['value', 'What do supporters get from helping, besides feeling good?']],
    make: { title: 'Budget and plan', intro: 'Use invented practice dollars. No real money moves through this site.', fields: [
      ['budget', 'Practice budget: list your costs (printing, supplies) and the total.'],
      ['timeline', 'Plan: list 3 tasks and when each is due.'],
      ['risk', 'One risk and your backup plan.']] } },
  other: { name: 'Your class', icon: '⭐', acts: null,
    example: 'Make materials that use what your class is learning to explain a problem and ask for help.',
    connect: [],
    make: { title: 'Explain your choices', intro: 'Show how your materials use what your class is learning.', fields: [
      ['choices', 'Explain 3 choices you made in your materials and why.']] } }
};

// Turns the class's subject text (like "3rd Hour AP English" or "Algebra 2") into one of the kit keys.
export function subjectKey(text) {
  var s = String(text || '').toLowerCase();
  if (/business|econom|entrepreneur|marketing|account/.test(s)) return 'business';
  if (/english|\bela\b|reading|writing|literature|language arts|compos|speech/.test(s)) return 'english';
  if (/math|algebra|geometr|calculus|statistic|trig/.test(s)) return 'math';
  if (/scien|biolog|chemi|physic|health|environment|anatomy/.test(s)) return 'science';
  if (/histor|social stud|civics|government|geograph/.test(s)) return 'history';
  if (/\bart|design|draw|paint|music|media|photo/.test(s)) return 'art';
  return 'other';
}
export function kitFor(subject) { return KIT[subjectKey(subject)]; }
export function connectPrompts(kit) { return GENERIC_CONNECT.concat(kit.connect); }
export function activity(id) {
  for (var i = 0; i < SUBJECTS.length; i++) for (var j = 0; j < SUBJECTS[i].acts.length; j++) if (SUBJECTS[i].acts[j].id === id) return SUBJECTS[i].acts[j];
  return null;
}
