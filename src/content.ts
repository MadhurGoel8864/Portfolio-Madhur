/** Everything the page says about Madhur's work. Edit here, not in the components. */

export const links = {
  email: 'madhur12a16072@gmail.com',
  resume: 'https://drive.google.com/file/d/1lOt06F7al41KXraWD1gUkd8wFc1fN3KH/view',
  github: 'https://github.com/MadhurGoel8864',
  linkedin: 'https://www.linkedin.com/in/madhur-goel-mg',
  leetcode: 'https://leetcode.com/madhurgoel88/',
}

export const about =
  'I care about how systems behave under load, how they fail, and what breaks first. So I build backends that stay correct when everyone shows up at once.'

/** The same sentence in the four parts that the second section acts out. `road` is painted on the road. */
export const beats: { say: string; road: string[]; count: string }[] = [
  { say: 'I care about how systems behave under load,', road: ['UNDER', 'LOAD'], count: ' at once' },
  { say: 'how they fail,', road: ['FAIL'], count: ', all waiting' },
  { say: 'and what breaks first.', road: ['FIRST'], count: ', and the road is out' },
  { say: 'So I build backends that stay correct when everyone shows up at once.', road: ['STAY', 'CORRECT'], count: ', all moving again' },
]

export type Job = { year: string; when: string; role: string; where: string; href?: string; points: string[]; metric?: { value: number; unit: string; label: string; decimals?: number } }

export const experience: Job[] = [
  {
    year: '2025',
    when: 'January 2025 to now',
    role: 'Software Engineer',
    where: 'Unthinkable Solutions',
    href: 'https://www.unthinkablesolutions.com',
    points: [
      'Design and ship REST APIs and internal tools in FastAPI for fintech clients.',
      'Added OTP login and token management to auth flows that were already live.',
      'Tuned slow queries, bringing down p99 response times on reporting endpoints.',
    ],
  },
  {
    year: '2024',
    when: 'June to August 2024',
    role: 'AI Research Intern',
    where: 'Dwayo',
    points: [
      'Corrected the model’s output with an ensemble that catches extraction errors.',
      'Built a clean-up step for scanned documents and benchmarked OCR engines across document types.',
    ],
    metric: { value: 36, unit: '%', label: 'better OCR accuracy, roughly' },
  },
  {
    year: '2024',
    when: 'January to March 2024',
    role: 'Data Analyst Intern',
    where: 'Binge & Bash',
    points: [
      'Restructured and batched the queries behind the data pipeline.',
      'Replaced weekly Excel reports with Python, and built dashboards for orders and revenue.',
    ],
    metric: { value: 45, unit: '%', label: 'less pipeline processing time, roughly' },
  },
  {
    year: '2021',
    when: '2021 to 2025',
    role: 'B.Tech, Computer Science (AI and ML)',
    where: 'Ajay Kumar Garg Engineering College',
    points: ['Before that, 93% in Class XII at Delhi Public School.'],
    metric: { value: 8.4, unit: '', label: 'CGPA', decimals: 1 },
  },
]

export const projects = [
  {
    name: 'DevDuel',
    what: 'Live coding contests for teams of two. I built it alone in three to four months.',
    text: 'One teammate bids for problems in a real-time auction, the other solves what they win. Bids that land together are settled with a row lock, and code runs in a sandbox against hidden tests. Auction latency is under 50 ms at p99.',
    stack: ['FastAPI', 'PostgreSQL', 'Redis', 'WebSockets', 'Judge0', 'Google Cloud'],
    screens: [
      { src: '/devduel-control.webp', width: 1400, height: 725, alt: 'DevDuel’s organiser view of a live auction' },
      { src: '/devduel-code.webp', width: 1400, height: 725, alt: 'A solution accepted in DevDuel, with every test case passed' },
      { src: '/devduel-auction.webp', width: 1400, height: 725, alt: 'A bidder placing a bid in DevDuel' },
    ],
    links: [
      { label: 'Open devduel.site', href: 'https://devduel.site' },
      { label: 'Code', href: 'https://github.com/MadhurGoel8864/DevDuel' },
      { label: 'Architecture', href: '/system-architecture.webp' },
      { label: 'Database schema', href: '/db-schema.webp' },
    ],
  },
  {
    name: 'PayNova',
    what: 'A money transfer app with accounts, identity checks and payment requests.',
    text: 'People open an account, verify who they are, then send money, request it and follow every transaction from one dashboard. It handles cards, deposits and notifications too.',
    stack: ['Django', 'PostgreSQL', 'AWS S3', 'Docker'],
    screens: [
      { src: '/paynova-features.webp', width: 1362, height: 560, alt: 'PayNova’s features page' },
      { src: '/paynova.webp', width: 968, height: 558, alt: 'PayNova’s dashboard with a balance and recent transactions' },
    ],
    links: [{ label: 'Code', href: 'https://github.com/MadhurGoel8864/PayNova-Django-Backend-Payment-System' }],
  },
]

export const careerVault = {
  name: 'Career Vault',
  text: 'A job portal in Node.js, Express, MongoDB and React. What you can do depends on who you are.',
  href: 'https://github.com/MadhurGoel8864/Career-Vault-Job-Portal',
  roles: [
    { who: 'Recruiter', can: ['Register a company', 'Post jobs', 'Edit and remove them'] },
    { who: 'Candidate', can: ['Browse openings', 'Apply', 'Track every application'] },
  ],
}

export const pubg = {
  name: 'PUBG prediction',
  text: 'A CatBoost model that predicts how a match ends from kills, damage, distance and other in-game stats.',
  href: 'https://github.com/MadhurGoel8864/PUBG-Game-Winning-Prediction-ML-model',
  score: 0.93,
}

/** `road` is what gets painted on the road through that part of the city. */
export const skills = [
  { area: 'Backend', road: ['BACKEND'], items: ['Python', 'FastAPI', 'Django', 'SQLAlchemy'] },
  { area: 'Data', road: ['DATA'], items: ['PostgreSQL', 'Redis', 'MongoDB', 'Query tuning'] },
  { area: 'Real-time', road: ['REAL-TIME'], items: ['WebSockets', 'Pub/sub', 'Row locking'] },
  { area: 'Auth', road: ['AUTH'], items: ['JWT', 'OAuth', 'OTP', 'Role-based access'] },
  { area: 'Infrastructure', road: ['INFRA'], items: ['Google Cloud', 'AWS', 'Docker', 'Nginx'] },
  { area: 'Machine learning', road: ['MACHINE', 'LEARNING'], items: ['scikit-learn', 'OpenCV', 'pandas', 'CatBoost'] },
]

/** Contest ratings from the public LeetCode profile, from the first contest to the highest rating. */
export const contests: { rating: number; name: string; date: string }[] = (
  [
    [1572, 'Biweekly 86', 'September 2022'], [1527, 'Weekly 365', 'October 2023'], [1517, 'Biweekly 115', 'October 2023'],
    [1489, 'Weekly 379', 'January 2024'], [1539, 'Weekly 384', 'February 2024'], [1559, 'Biweekly 124', 'February 2024'],
    [1565, 'Weekly 385', 'February 2024'], [1627, 'Weekly 386', 'February 2024'], [1676, 'Biweekly 125', 'March 2024'],
    [1682, 'Weekly 387', 'March 2024'], [1709, 'Biweekly 126', 'March 2024'], [1727, 'Weekly 389', 'March 2024'],
    [1750, 'Biweekly 128', 'April 2024'], [1746, 'Weekly 394', 'April 2024'], [1746, 'Weekly 396', 'May 2024'],
    [1778, 'Weekly 409', 'August 2024'], [1808, 'Weekly 410', 'August 2024'], [1823, 'Weekly 411', 'August 2024'],
    [1836, 'Weekly 412', 'August 2024'], [1884, 'Weekly 415', 'September 2024'],
  ] as const
).map(([rating, name, date]) => ({ rating, name, date }))

/** Every problem solved. The first three are the public LeetCode count; the last is the rest of the 915. */
export const solved = [
  { kind: 'Easy', count: 215 },
  { kind: 'Medium', count: 297 },
  { kind: 'Hard', count: 34 },
  { kind: 'Elsewhere', count: 369 },
]

/** Overhead signs on the last stretch of road. */
export const signs = [
  { big: '98.2%', text: 'accuracy classifying brain tumours with CNNs, in a published paper I co-authored' },
  { big: '100+', text: 'students mentored, with weekly problem sessions and mock interviews' },
  { big: '1st place', text: 'for my team at BidBuzz, the college contest that led to DevDuel' },
  { big: 'AWS', text: 'Certified Cloud Practitioner' },
]
