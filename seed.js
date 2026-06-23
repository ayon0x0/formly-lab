const { v4: uuidv4 } = require('uuid');

function fakeEmail(i) {
  const domains = ['example.com', 'example.org', 'test.example.com', 'demo.example.net'];
  const names = ['alice', 'bob', 'charlie', 'diana', 'eve', 'frank', 'grace', 'heidi',
    'ivan', 'judy', 'karl', 'liam', 'mona', 'nora', 'oscar', 'pat', 'quinn', 'rosa',
    'sam', 'tina', 'uma', 'vic', 'wes', 'xena', 'yuri', 'zara'];
  const name = names[i % names.length];
  const domain = domains[i % domains.length];
  return `${name}${Math.floor(i / names.length) || ''}@${domain}`;
}

function fakeUUID(i) {
  return `00000000-0000-0000-0000-${String(i).padStart(12, '0')}`;
}

function fakeStripeId(i) {
  return `cus_DEMO${String(i).padStart(8, '0')}`;
}

function pickRandom(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function generateUsers(count) {
  const users = [];
  for (let i = 1; i <= count; i++) {
    users.push({
      _id: String(1716000000000 + i),
      email: fakeEmail(i),
      cognito_uuid: fakeUUID(i),
      'stripe_id (OS)': fakeStripeId(i),
      authentication: {
        provider: 'cognito',
        token_hash: `fake_hash_${i}_${'x'.repeat(32)}`,
        last_login: `2025-0${(i % 9) + 1}-${String((i % 28) + 1).padStart(2, '0')}T10:00:00Z`
      },
      displayName: fakeEmail(i).split('@')[0],
      plan: i <= 5 ? 'pro' : 'free',
      role: i === 1 ? 'admin' : 'user',
      avatarUrl: null,
      created_date: `2024-0${(i % 9) + 1}-01T00:00:00Z`
    });
  }
  return users;
}

function generateVacancies(count, userIds) {
  const companies = ['DemoTech Inc', 'FakeCorp', 'TestLabs', 'SyntheticIO', 'MockSoft',
    'PlaceholderHQ', 'SampleData Ltd', 'ExampleWorks', 'DummyAI', 'FauxCloud'];
  const roles = ['Frontend Developer', 'Backend Engineer', 'Security Analyst', 'DevOps Engineer',
    'Product Manager', 'Data Scientist', 'QA Engineer', 'Mobile Developer', 'SRE', 'Tech Lead'];
  const vacancies = [];
  for (let i = 1; i <= count; i++) {
    vacancies.push({
      _id: String(1717000000000 + i),
      user_id: pickRandom(userIds),
      company: pickRandom(companies),
      role: pickRandom(roles),
      description: `This is a synthetic job listing #${i} for demo purposes only.`,
      apply_url: `https://careers.example.com/apply/${i}`,
      location: pickRandom(['Remote', 'London, UK', 'Berlin, DE', 'New York, US', 'Singapore']),
      salary_range: `$${60 + (i % 100)}k - $${120 + (i % 80)}k`,
      created_date: `2025-0${(i % 9) + 1}-${String((i % 28) + 1).padStart(2, '0')}T00:00:00Z`
    });
  }
  return vacancies;
}

function generateInfoRecords(count, userIds) {
  const roles = ['Junior Developer', 'Senior Engineer', 'Tech Lead', 'CTO', 'Security Researcher',
    'DevOps Specialist', 'Data Analyst', 'Product Designer'];
  const education = ['Bachelor\'s', 'Master\'s', 'PhD', 'Self-taught', 'Bootcamp'];
  const records = [];
  for (let i = 1; i <= count; i++) {
    records.push({
      _id: String(1718000000000 + i),
      user_id: pickRandom(userIds),
      role: pickRandom(roles),
      years_experience: (i % 15) + 1,
      education_level: pickRandom(education),
      team_size: (i % 20) + 1,
      completed_projects: (i % 50) + 1,
      client_reference_rate: ((i % 5) + 1) * 20,
      created_date: `2025-0${(i % 9) + 1}-01T00:00:00Z`
    });
  }
  return records;
}

function generateFilters(count, userIds) {
  const countries = ['US', 'UK', 'DE', 'SG', 'AU', 'CA', 'NL', 'SE'];
  const schedules = ['Full-time', 'Part-time', 'Contract', 'Freelance'];
  const expLevels = ['Junior', 'Mid', 'Senior', 'Lead', 'Principal'];
  const filters = [];
  for (let i = 1; i <= count; i++) {
    filters.push({
      _id: String(1719000000000 + i),
      user_id: pickRandom(userIds),
      preferred_countries: [pickRandom(countries), pickRandom(countries)],
      experience_level: pickRandom(expLevels),
      work_schedule: pickRandom(schedules),
      min_salary: (40 + (i % 60)) * 1000,
      job_type_preferences: [pickRandom(['Backend', 'Frontend', 'Fullstack', 'DevOps', 'Security'])],
      created_date: `2025-0${(i % 9) + 1}-01T00:00:00Z`
    });
  }
  return filters;
}

function generateForms(count) {
  const formTypes = ['Contact Us', 'Feedback', 'Registration', 'Survey', 'Application',
    'Newsletter Signup', 'Support Ticket', 'Job Application'];
  const forms = [];
  for (let i = 1; i <= count; i++) {
    const ownerEmail = i <= 20 ? 'free@demo.lab' : 'pro@demo.lab';
    forms.push({
      id: i,
      publicId: `form-${String(i).padStart(4, '0')}`,
      owner: ownerEmail,
      title: `${pickRandom(formTypes)} Form #${i}`,
      fields: [
        { name: 'name', type: 'text', required: true },
        { name: 'email', type: 'email', required: true },
        { name: 'message', type: 'textarea', required: false }
      ],
      settings: {
        linkSettings: i <= 5 ? {
          title: `Pro Form ${i}`,
          description: `This is a pro form with custom share preview`,
          thumbnailUrl: 'https://via.placeholder.com/1200x630/4a90d9/ffffff?text=Formly+Pro'
        } : null
      },
      created_date: `2025-0${(i % 9) + 1}-01T00:00:00Z`
    });
  }
  return forms;
}

function generateSubmissions(count, forms) {
  const submissions = [];
  const fakeNames = ['John Doe', 'Jane Smith', 'Alex Demo', 'Taylor Test', 'Morgan Mock',
    'Casey Fake', 'Jordan Sample', 'Riley Placeholder', 'Avery Example', 'Quinn Synthetic'];
  for (let i = 1; i <= count; i++) {
    const form = forms[(i - 1) % forms.length];
    submissions.push({
      id: i,
      formId: form.id,
      data: {
        name: pickRandom(fakeNames),
        email: `respondent${i}@example.com`,
        message: `This is synthetic submission #${i} for demo purposes.`
      },
      submittedAt: `2025-0${(i % 9) + 1}-${String((i % 28) + 1).padStart(2, '0')}T14:${String(i % 60).padStart(2, '0')}:00Z`
    });
  }
  return submissions;
}

function seed() {
  const users = generateUsers(80);
  const userIds = users.map(u => u._id);
  const vacancies = generateVacancies(300, userIds);
  const info = generateInfoRecords(60, userIds);
  const filters = generateFilters(120, userIds);
  const forms = generateForms(40);
  const submissions = generateSubmissions(150, forms);

  const demoAccounts = [
    {
      _id: 'demo-free-001',
      email: 'free@demo.lab',
      password: 'Passw0rd!',
      cognito_uuid: fakeUUID(9001),
      'stripe_id (OS)': fakeStripeId(9001),
      authentication: { provider: 'local', token_hash: 'demo_free_hash' },
      displayName: 'Free User',
      plan: 'free',
      role: 'user',
      avatarUrl: null,
      orgSettings: { branding: { faviconUrl: null }, security: { restrictServicesToCurrentWorkspace: false } },
      created_date: '2025-01-01T00:00:00Z'
    },
    {
      _id: 'demo-pro-001',
      email: 'pro@demo.lab',
      password: 'Passw0rd!',
      cognito_uuid: fakeUUID(9002),
      'stripe_id (OS)': fakeStripeId(9002),
      authentication: { provider: 'local', token_hash: 'demo_pro_hash' },
      displayName: 'Pro User',
      plan: 'pro',
      role: 'user',
      avatarUrl: null,
      orgSettings: {
        branding: { faviconUrl: 'https://via.placeholder.com/32x32/4a90d9/ffffff?text=F' },
        security: { restrictServicesToCurrentWorkspace: false }
      },
      created_date: '2025-01-01T00:00:00Z'
    }
  ];

  return {
    users: [...demoAccounts, ...users],
    vacancies,
    info,
    filters,
    forms,
    submissions
  };
}

module.exports = { seed };
