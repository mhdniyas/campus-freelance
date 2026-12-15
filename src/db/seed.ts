import fs from 'fs';
import path from 'path';
import { count, eq } from 'drizzle-orm';
import { db } from './index.ts';
import {
  categories,
  complaints,
  conversations,
  freelancerProfiles,
  freelancerSkills,
  jobs,
  messages,
  notifications,
  payments,
  portfolios,
  projectActivities,
  projectRequests,
  projects,
  proposals,
  reviews,
  services,
  skills,
  studentVerifications,
  submissions,
  users,
} from './schema.ts';
import { hashPassword } from '../lib/security.ts';

let seedPromise: Promise<void> | null = null;

const IMG_WEB = '/src/assets/images/service_web_dev_1796034803514.jpg';
const IMG_DESIGN = '/src/assets/images/service_graphic_design_1796034804862.jpg';
const IMG_VIDEO = '/src/assets/images/service_video_editing_1796034803732.jpg';
const IMG_UIUX = '/src/assets/images/service_ui_ux_1796034803588.jpg';
const IMG_PHOTO = '/src/assets/images/service_photography_1796034803952.jpg';

function createSampleIdCardSvg(name: string, college: string, dept: string, year: string, studentId: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="380" viewBox="0 0 640 380">
  <rect width="640" height="380" rx="16" fill="#F8FAFC" stroke="#CBD5E1" stroke-width="2"/>
  <rect width="640" height="86" rx="16" fill="#0F172A"/>
  <rect y="70" width="640" height="16" fill="#0F172A"/>
  <text x="32" y="42" font-family="sans-serif" font-size="18" font-weight="700" fill="#FFFFFF">${college}</text>
  <text x="32" y="66" font-family="sans-serif" font-size="12" fill="#94A3B8">OFFICIAL STUDENT IDENTITY CARD</text>
  <rect x="32" y="116" width="120" height="148" rx="10" fill="#E2E8F0"/>
  <circle cx="92" cy="172" r="28" fill="#94A3B8"/>
  <path d="M52 248c0-24 18-40 40-40s40 16 40 40" fill="#94A3B8"/>
  <text x="180" y="142" font-family="sans-serif" font-size="12" fill="#64748B">FULL NAME</text>
  <text x="180" y="168" font-family="sans-serif" font-size="22" font-weight="700" fill="#0F172A">${name}</text>
  <text x="180" y="202" font-family="sans-serif" font-size="12" fill="#64748B">DEPARTMENT</text>
  <text x="180" y="224" font-family="sans-serif" font-size="16" font-weight="600" fill="#1E293B">${dept}</text>
  <text x="180" y="256" font-family="sans-serif" font-size="12" fill="#64748B">ACADEMIC YEAR</text>
  <text x="180" y="276" font-family="sans-serif" font-size="15" font-weight="600" fill="#1E293B">${year}</text>
  <text x="410" y="256" font-family="sans-serif" font-size="12" fill="#64748B">STUDENT ID</text>
  <text x="410" y="276" font-family="monospace" font-size="15" font-weight="700" fill="#1D4ED8">${studentId}</text>
  <line x1="32" y1="316" x2="608" y2="316" stroke="#E2E8F0" stroke-width="1"/>
  <text x="32" y="346" font-family="sans-serif" font-size="12" fill="#64748B">Valid Academic Session 2026-2027 · Private Verification Document</text>
</svg>`;
}

export async function ensureSeeded(): Promise<void> {
  if (!seedPromise) {
    seedPromise = runSeedIfEmpty().catch((err) => {
      seedPromise = null;
      throw err;
    });
  }
  return seedPromise;
}

async function runSeedIfEmpty(): Promise<void> {
  const existing = await db.select({ total: count() }).from(users);
  if ((existing[0]?.total ?? 0) > 0) {
    return;
  }

  // Ensure upload directories exist
  const privateDir = path.resolve(process.cwd(), 'uploads/private_ids');
  const publicDir = path.resolve(process.cwd(), 'uploads/files');
  fs.mkdirSync(privateDir, { recursive: true });
  fs.mkdirSync(publicDir, { recursive: true });

  const adminPass = hashPassword('Admin@123');
  const studentPass = hashPassword('Student@123');
  const clientPass = hashPassword('Client@123');

  // 1. Insert 1 Administrator, 8 Student Freelancers, 5 Clients
  const insertedUsers = await db
    .insert(users)
    .values([
      // Admin (index 0)
      {
        fullName: 'Vikram Deshmukh',
        email: 'admin@campusfreelance.in',
        phone: '+91 98200 10001',
        passwordHash: adminPass,
        role: 'admin',
        status: 'active',
        organization: 'Campus Freelance Operations',
        bio: 'Platform operations and student verification lead.',
      },
      // 8 Student Freelancers (indices 1..8)
      {
        fullName: 'Aarav Mehta',
        email: 'aarav.mehta@iitb.campus.in',
        phone: '+91 98201 21001',
        passwordHash: studentPass,
        role: 'freelancer',
        status: 'active',
        bio: 'Final-year Computer Science student building clean React, TypeScript, and PostgreSQL web apps for startups.',
      },
      {
        fullName: 'Ananya Nair',
        email: 'ananya.nair@nid.campus.in',
        phone: '+91 98201 21002',
        passwordHash: studentPass,
        role: 'freelancer',
        status: 'active',
        bio: 'Communication Design student specializing in minimal brand identities, packaging systems, and typography.',
      },
      {
        fullName: 'Rohan Kulkarni',
        email: 'rohan.kulkarni@nitk.campus.in',
        phone: '+91 98201 21003',
        passwordHash: studentPass,
        role: 'freelancer',
        status: 'active',
        bio: 'UI/UX designer focused on mobile-first consumer apps, Figma component libraries, and usability testing.',
      },
      {
        fullName: 'Diya Sharma',
        email: 'diya.sharma@du.campus.in',
        phone: '+91 98201 21004',
        passwordHash: studentPass,
        role: 'freelancer',
        status: 'active',
        bio: 'Video editor and colorist crafting crisp product reels, YouTube documentaries, and motion graphics.',
      },
      {
        fullName: 'Kabir Verma',
        email: 'kabir.verma@vit.campus.in',
        phone: '+91 98201 21005',
        passwordHash: studentPass,
        role: 'freelancer',
        status: 'active',
        bio: 'Backend and Python engineer delivering REST APIs, data scrapers, and automated reporting scripts.',
      },
      {
        fullName: 'Meera Krishnan',
        email: 'meera.krishnan@christ.campus.in',
        phone: '+91 98201 21006',
        passwordHash: studentPass,
        role: 'freelancer',
        status: 'active',
        bio: 'Editorial photographer and retoucher for D2C product catalogues, campus events, and founder portraits.',
      },
      {
        fullName: 'Siddharth Rao',
        email: 'siddharth.rao@bits.campus.in',
        phone: '+91 98201 21007',
        passwordHash: studentPass,
        role: 'freelancer',
        status: 'active',
        bio: 'Economics undergraduate crafting investor pitch decks, SaaS copywriting, and market research briefs.',
      },
      {
        fullName: 'Ishita Banerjee',
        email: 'ishita.banerjee@ju.campus.in',
        phone: '+91 98201 21008',
        passwordHash: studentPass,
        role: 'freelancer',
        status: 'active',
        bio: 'Digital marketing student helping early-stage brands scale organic search and Instagram campaigns.',
      },
      // 5 Clients (indices 9..13)
      {
        fullName: 'Priya Menon',
        email: 'priya.menon@kora.in',
        phone: '+91 98450 30001',
        passwordHash: clientPass,
        role: 'client',
        status: 'active',
        organization: 'Kora Botanicals',
        bio: 'Founder of a sustainable skincare brand based in Bengaluru.',
      },
      {
        fullName: 'Arjun Kapoor',
        email: 'arjun.kapoor@nexalabs.in',
        phone: '+91 98450 30002',
        passwordHash: clientPass,
        role: 'client',
        status: 'active',
        organization: 'NexaLabs India',
        bio: 'Product manager overseeing web and mobile prototypes for SaaS teams.',
      },
      {
        fullName: 'Sneha Iyer',
        email: 'sneha.iyer@verveevents.in',
        phone: '+91 98450 30003',
        passwordHash: clientPass,
        role: 'client',
        status: 'active',
        organization: 'Verve Campus Events',
        bio: 'Event director producing tech summits and university design festivals.',
      },
      {
        fullName: 'Devansh Patel',
        email: 'devansh.patel@finbridge.in',
        phone: '+91 98450 30004',
        passwordHash: clientPass,
        role: 'client',
        status: 'active',
        organization: 'FinBridge Advisors',
        bio: 'Operations lead commissioning pitch decks, automation tools, and content.',
      },
      {
        fullName: 'Ritika Joshi',
        email: 'ritika.joshi@studioarbor.in',
        phone: '+91 98450 30005',
        passwordHash: clientPass,
        role: 'client',
        status: 'active',
        organization: 'Studio Arbor',
        bio: 'Creative producer collaborating with student filmmakers and photographers.',
      },
    ])
    .returning();

  const admin = insertedUsers[0];
  const freelancers = insertedUsers.slice(1, 9);
  const clients = insertedUsers.slice(9, 14);

  // 2. Freelancer Profiles
  const profileSpecs = [
    {
      user: freelancers[0],
      title: 'Full-Stack React & Node Developer',
      college: 'IIT Bombay',
      dept: 'Computer Science & Engineering',
      year: '4th Year',
      sid: 'IITB-23CS041',
      exp: 'Advanced',
      avail: 'Available',
      price: 4500,
      links: ['https://github.com/aarav-builds', 'https://aaravmehta.dev'],
      verified: true,
    },
    {
      user: freelancers[1],
      title: 'Brand Identity & Graphic Designer',
      college: 'NID Ahmedabad',
      dept: 'Communication Design',
      year: '3rd Year',
      sid: 'NID-24CD118',
      exp: 'Advanced',
      avail: 'Available',
      price: 3000,
      links: ['https://behance.net/ananyanair-design'],
      verified: true,
    },
    {
      user: freelancers[2],
      title: 'Product & Mobile UI/UX Designer',
      college: 'NIT Surathkal',
      dept: 'Information Technology',
      year: '3rd Year',
      sid: 'NITK-24IT072',
      exp: 'Intermediate',
      avail: 'Part-Time',
      price: 3500,
      links: ['https://dribbble.com/rohank-ui'],
      verified: true,
    },
    {
      user: freelancers[3],
      title: 'Video Editor & Motion Colorist',
      college: 'University of Delhi',
      dept: 'Mass Communication & Media',
      year: '3rd Year',
      sid: 'DU-24MC209',
      exp: 'Advanced',
      avail: 'Available',
      price: 2500,
      links: ['https://vimeo.com/diyasharma-reels'],
      verified: true,
    },
    {
      user: freelancers[4],
      title: 'Python Automation & Backend Engineer',
      college: 'VIT Vellore',
      dept: 'Computer Science',
      year: '4th Year',
      sid: 'VIT-23BCE0884',
      exp: 'Intermediate',
      avail: 'Available',
      price: 2800,
      links: ['https://github.com/kabir-py'],
      verified: true,
    },
    {
      user: freelancers[5],
      title: 'Editorial & Product Photographer',
      college: 'Christ University, Bengaluru',
      dept: 'Visual Arts & Photography',
      year: '2nd Year',
      sid: 'CU-25VA034',
      exp: 'Intermediate',
      avail: 'Part-Time',
      price: 2200,
      links: ['https://meerakrishnan.photo'],
      verified: true,
    },
    {
      user: freelancers[6],
      title: 'Pitch Deck & B2B Content Writer',
      college: 'BITS Pilani',
      dept: 'Economics & Finance',
      year: '3rd Year',
      sid: 'BITS-24EC155',
      exp: 'Intermediate',
      avail: 'Available',
      price: 1800,
      links: ['https://siddharthrao.notion.site'],
      verified: false,
    },
    {
      user: freelancers[7],
      title: 'SEO & Social Growth Strategist',
      college: 'Jadavpur University',
      dept: 'Business & Marketing',
      year: '2nd Year',
      sid: 'JU-25BM091',
      exp: 'Beginner',
      avail: 'Available',
      price: 1500,
      links: ['https://ishitabanerjee.in'],
      verified: false,
    },
  ];

  const insertedProfiles = await db
    .insert(freelancerProfiles)
    .values(
      profileSpecs.map((p) => ({
        userId: p.user.id,
        professionalTitle: p.title,
        bio: p.user.bio,
        collegeName: p.college,
        department: p.dept,
        academicYear: p.year,
        studentIdNumber: p.sid,
        experienceLevel: p.exp,
        availability: p.avail,
        startingPriceInr: p.price,
        portfolioLinks: p.links,
        avgRating: 0,
        reviewCount: 0,
        completedProjectsCount: 0,
      }))
    )
    .returning();

  // 3. Student Verifications (6 Verified, 2 Pending with private ID SVG cards)
  for (const spec of profileSpecs) {
    const fileName = `student_id_${spec.sid.toLowerCase()}.svg`;
    const fullPath = path.join(privateDir, fileName);
    fs.writeFileSync(
      fullPath,
      createSampleIdCardSvg(spec.user.fullName, spec.college, spec.dept, spec.year, spec.sid),
      'utf8'
    );
    await db.insert(studentVerifications).values({
      userId: spec.user.id,
      collegeName: spec.college,
      department: spec.dept,
      academicYear: spec.year,
      studentIdNumber: spec.sid,
      idCardPath: fileName,
      idCardOriginalName: `${spec.sid}_ID_Card.svg`,
      status: spec.verified ? 'Verified' : 'Pending',
      reviewedBy: spec.verified ? admin.id : null,
      reviewedAt: spec.verified ? new Date(Date.now() - 86400000 * 14) : null,
    });
  }

  // 4. Skills & Freelancer Skills
  const skillNames = [
    'React',
    'TypeScript',
    'Node.js',
    'PostgreSQL',
    'Brand Identity',
    'Adobe Illustrator',
    'Figma',
    'Mobile UI/UX',
    'Premiere Pro',
    'DaVinci Resolve',
    'Motion Graphics',
    'Python',
    'REST APIs',
    'Product Photography',
    'Lightroom Retouching',
    'Copywriting',
    'Pitch Decks',
    'SEO & Analytics',
  ];
  const insertedSkills = await db
    .insert(skills)
    .values(skillNames.map((name) => ({ name })))
    .returning();
  const skillByName = new Map(insertedSkills.map((s) => [s.name, s.id]));

  const profileSkillMap: Record<number, string[]> = {
    0: ['React', 'TypeScript', 'Node.js', 'PostgreSQL'],
    1: ['Brand Identity', 'Adobe Illustrator', 'Pitch Decks'],
    2: ['Figma', 'Mobile UI/UX', 'React'],
    3: ['Premiere Pro', 'DaVinci Resolve', 'Motion Graphics'],
    4: ['Python', 'REST APIs', 'PostgreSQL'],
    5: ['Product Photography', 'Lightroom Retouching'],
    6: ['Copywriting', 'Pitch Decks'],
    7: ['SEO & Analytics', 'Copywriting'],
  };

  for (const [idxStr, sList] of Object.entries(profileSkillMap)) {
    const profile = insertedProfiles[Number(idxStr)];
    for (const sName of sList) {
      const sId = skillByName.get(sName);
      if (sId) {
        await db.insert(freelancerSkills).values({
          freelancerProfileId: profile.id,
          skillId: sId,
        });
      }
    }
  }

  // 5. 10 Default Categories
  const categoryData = [
    { name: 'Graphic Design', slug: 'graphic-design', description: 'Logos, brand systems, posters, and packaging design.' },
    { name: 'Video Editing', slug: 'video-editing', description: 'Short-form reels, documentary cuts, and color grading.' },
    { name: 'Photography', slug: 'photography', description: 'Product shoots, campus events, and studio retouching.' },
    { name: 'Web Development', slug: 'web-development', description: 'Responsive websites, landing pages, and full-stack web apps.' },
    { name: 'Programming', slug: 'programming', description: 'Python automation, backend APIs, scripts, and tooling.' },
    { name: 'Content Writing', slug: 'content-writing', description: 'Website copy, technical blogs, and editorial articles.' },
    { name: 'UI/UX Design', slug: 'ui-ux-design', description: 'Wireframes, interactive Figma prototypes, and mobile UI.' },
    { name: 'Digital Marketing', slug: 'digital-marketing', description: 'SEO audits, social media strategy, and campaign planning.' },
    { name: 'Presentation Design', slug: 'presentation-design', description: 'Investor pitch decks, keynote slides, and visual reports.' },
    { name: 'Other', slug: 'other', description: 'Research assistance, audio editing, and custom student services.' },
  ];
  const insertedCategories = await db.insert(categories).values(categoryData).returning();
  const catByName = new Map(insertedCategories.map((c) => [c.name, c.id]));

  // 6. 20 Freelance Services across verified freelancers
  const serviceSeeds = [
    {
      freelancerId: freelancers[0].id,
      cat: 'Web Development',
      title: 'Responsive Startup Landing Page in React & Tailwind',
      desc: 'Fast, mobile-friendly landing page engineered with clean React components, SEO tags, and contact form integration.',
      img: IMG_WEB,
      price: 6500,
      days: 5,
      revs: 3,
      deliverables: ['Responsive Desktop & Mobile Layout', 'Clean TypeScript Source Code', 'Lighthouse Performance Optimization'],
      reqs: 'Brand logo, copy outline, and reference sites you admire.',
    },
    {
      freelancerId: freelancers[0].id,
      cat: 'Web Development',
      title: 'Full-Stack Web MVP with PostgreSQL Backend',
      desc: 'End-to-end web application prototype with user authentication, relational database persistence, and admin dashboard.',
      img: IMG_WEB,
      price: 12500,
      days: 10,
      revs: 3,
      deliverables: ['Frontend SPA + REST API', 'Relational DB Schema', 'Deployment Handover Guide'],
      reqs: 'Feature specification document and user role breakdown.',
    },
    {
      freelancerId: freelancers[0].id,
      cat: 'Programming',
      title: 'Frontend Bug Fixing & Speed Optimization Audit',
      desc: 'Debug layout regressions, TypeScript errors, slow bundle chunks, and mobile responsiveness issues in your existing web app.',
      img: IMG_WEB,
      price: 2500,
      days: 2,
      revs: 2,
      deliverables: ['Pull Request with Verified Fixes', 'Before/After Performance Report'],
      reqs: 'Repository access and list of known bugs.',
    },
    {
      freelancerId: freelancers[1].id,
      cat: 'Graphic Design',
      title: 'Minimal Brand Identity & Logo Guidelines Kit',
      desc: 'Distinctive wordmark, color architecture, typography scale, and brand usage book crafted for modern startups.',
      img: IMG_DESIGN,
      price: 5500,
      days: 5,
      revs: 3,
      deliverables: ['Primary & Secondary Logo Vectors (SVG/PDF)', 'Color & Typography Palette', '12-Page Brand Usage PDF'],
      reqs: 'Company overview, target audience, and moodboard references.',
    },
    {
      freelancerId: freelancers[1].id,
      cat: 'Graphic Design',
      title: 'D2C Product Packaging & Label Design',
      desc: 'Print-ready packaging dielines and minimalist typography labels tailored for skincare, food, and lifestyle brands.',
      img: IMG_DESIGN,
      price: 4800,
      days: 6,
      revs: 2,
      deliverables: ['Print-Ready CMYK PDF with Bleeds', '3D Packaging Mockup Previews', 'Editable Vector Files'],
      reqs: 'Box/bottle dimensions, mandatory label text, and brand logo.',
    },
    {
      freelancerId: freelancers[1].id,
      cat: 'Presentation Design',
      title: 'Seed-Stage Investor Pitch Deck Redesign (15 Slides)',
      desc: 'Transform raw bullet-point slides into a clean, persuasive visual narrative with crisp data charts and hierarchy.',
      img: IMG_DESIGN,
      price: 4000,
      days: 4,
      revs: 3,
      deliverables: ['15 Custom Slides (Figma / PowerPoint / PDF)', 'Reusable Slide Master Templates'],
      reqs: 'Draft slide content, key financial metrics, and brand colors.',
    },
    {
      freelancerId: freelancers[1].id,
      cat: 'Graphic Design',
      title: 'Event Poster & Campus Summit Visual Suite',
      desc: 'Cohesive poster series, stage backdrops, lanyard badges, and social announcements for conferences and fests.',
      img: IMG_DESIGN,
      price: 3200,
      days: 3,
      revs: 2,
      deliverables: ['A2 Print Poster + 6 Social Media Cuts', 'Badge & Banner Print Files'],
      reqs: 'Event schedule, sponsor logos, and venue details.',
    },
    {
      freelancerId: freelancers[2].id,
      cat: 'UI/UX Design',
      title: 'Mobile App UI/UX Prototype in Figma (Up to 12 Screens)',
      desc: 'Interactive iOS and Android clickable prototype designed with thumb-zone ergonomics and developer-ready auto-layout.',
      img: IMG_UIUX,
      price: 7500,
      days: 6,
      revs: 3,
      deliverables: ['12 High-Fidelity Screens', 'Interactive Clickable Prototype', 'Component & Style Guide'],
      reqs: 'User flow notes or rough sketches of your mobile app.',
    },
    {
      freelancerId: freelancers[2].id,
      cat: 'UI/UX Design',
      title: 'UX Heuristic Audit & Conversion Redesign',
      desc: 'Detailed usability walkthrough of your website or SaaS onboarding flow paired with 3 redesigned key screens.',
      img: IMG_UIUX,
      price: 3800,
      days: 4,
      revs: 2,
      deliverables: ['Annotated UX Friction Report', '3 Redesigned High-Priority Screens in Figma'],
      reqs: 'Live product URL or staging link and primary user goal.',
    },
    {
      freelancerId: freelancers[2].id,
      cat: 'Web Development',
      title: 'Figma to Pixel-Accurate Tailwind CSS Templates',
      desc: 'Convert approved Figma frames into clean, responsive semantic HTML/React + Tailwind CSS components.',
      img: IMG_UIUX,
      price: 4500,
      days: 4,
      revs: 2,
      deliverables: ['Responsive React/Tailwind Components', 'Mobile & Desktop QA Verification'],
      reqs: 'Figma design file link with edit or inspect access.',
    },
    {
      freelancerId: freelancers[3].id,
      cat: 'Video Editing',
      title: 'Product Launch Promo & Reels Editing Pack (4 Videos)',
      desc: 'Sharp pacing, clean kinetic subtitles, licensed sound design, and color grading for Instagram Reels and YouTube Shorts.',
      img: IMG_VIDEO,
      price: 4200,
      days: 4,
      revs: 2,
      deliverables: ['4 Vertical 1080p60 Master Exports', 'Clean SRT Subtitles & Thumbnail Frames'],
      reqs: 'Raw footage via Drive link and brief brand tone notes.',
    },
    {
      freelancerId: freelancers[3].id,
      cat: 'Video Editing',
      title: 'YouTube Documentary & Founder Interview Edit (Up to 15 min)',
      desc: 'Multi-cam narrative editing, audio cleanup, subtle lower thirds, and cinema-grade DaVinci Resolve color grading.',
      img: IMG_VIDEO,
      price: 5800,
      days: 5,
      revs: 2,
      deliverables: ['4K Master MP4 Export', 'Audio Mastering & Color Grade', '2 Custom Thumbnail Options'],
      reqs: 'Interview footage, B-roll folder, and preferred reference style.',
    },
    {
      freelancerId: freelancers[3].id,
      cat: 'Video Editing',
      title: 'SaaS App Walkthrough & Motion Explainer (60 Seconds)',
      desc: 'Crisp UI screen capture animations, smooth zoom highlights, and voiceover sync to showcase your software product.',
      img: IMG_VIDEO,
      price: 4900,
      days: 5,
      revs: 3,
      deliverables: ['60s Full-HD Motion Explainer', 'Square & Widescreen Exports'],
      reqs: 'Product demo access, script outline, and logo SVG.',
    },
    {
      freelancerId: freelancers[4].id,
      cat: 'Programming',
      title: 'Python Data Scraping & Excel/CSV Automation Pipeline',
      desc: 'Reliable Python scripts to collect structured web data, clean messy spreadsheets, and generate scheduled reports.',
      img: IMG_WEB,
      price: 3600,
      days: 3,
      revs: 2,
      deliverables: ['Documented Python Script', 'Sample Cleaned CSV/Excel Output', 'Setup Walkthrough'],
      reqs: 'Target data fields, sample input sheets, and output format.',
    },
    {
      freelancerId: freelancers[4].id,
      cat: 'Programming',
      title: 'Custom REST API & PostgreSQL Microservice',
      desc: 'Well-tested Express or FastAPI backend endpoints with input validation, pagination, and OpenAPI docs.',
      img: IMG_WEB,
      price: 7200,
      days: 6,
      revs: 2,
      deliverables: ['Source Code & Schema Migrations', 'Postman / OpenAPI Collection'],
      reqs: 'Data entities, endpoint list, and authentication requirements.',
    },
    {
      freelancerId: freelancers[4].id,
      cat: 'Other',
      title: 'Technical Documentation & Developer Onboarding Guide',
      desc: 'Clear architecture diagrams, API guides, and Markdown setup documentation for student or startup repositories.',
      img: IMG_WEB,
      price: 2200,
      days: 3,
      revs: 2,
      deliverables: ['Structured Markdown Documentation', 'System Sequence Diagrams'],
      reqs: 'Codebase link and target developer audience.',
    },
    {
      freelancerId: freelancers[5].id,
      cat: 'Photography',
      title: 'Minimalist Studio Product Photography (15 Edited Shots)',
      desc: 'High-key daylight tabletop photography for cosmetics, ceramics, coffee, or electronics with color-calibrated retouching.',
      img: IMG_PHOTO,
      price: 4500,
      days: 5,
      revs: 2,
      deliverables: ['15 High-Resolution Retouched JPEGs', 'Web-Optimized E-Commerce Crops'],
      reqs: 'Shipped product samples and shot list preferences.',
    },
    {
      freelancerId: freelancers[5].id,
      cat: 'Photography',
      title: 'RAW Photo Retouching & Editorial Color Grading (30 Photos)',
      desc: 'Natural skin cleanup, exposure balancing, dust removal, and consistent filmic color grading in Lightroom & Photoshop.',
      img: IMG_PHOTO,
      price: 2400,
      days: 2,
      revs: 2,
      deliverables: ['30 Full-Resolution Master Images', 'Social Media Ready Exports'],
      reqs: 'RAW or high-res JPEG files and mood references.',
    },
    {
      freelancerId: freelancers[5].id,
      cat: 'Content Writing',
      title: 'Brand Story & Product Catalogue Copywriting (10 Pages)',
      desc: 'Warm, persuasive editorial copy for your homepage, about story, and up to 15 product descriptions.',
      img: IMG_UIUX,
      price: 2800,
      days: 4,
      revs: 2,
      deliverables: ['Google Doc with Structured Copy', 'SEO Meta Titles & Descriptions'],
      reqs: 'Brand background, product specs, and tone of voice.',
    },
    {
      freelancerId: freelancers[2].id,
      cat: 'Digital Marketing',
      title: 'Landing Page Conversion Copy & SEO Technical Checklist',
      desc: 'Keyword mapping, on-page heading hierarchy, and CRO wireframe recommendations to improve organic sign-ups.',
      img: IMG_UIUX,
      price: 3100,
      days: 3,
      revs: 2,
      deliverables: ['Keyword & Metadata Sheet', 'Annotated Landing Page Audit'],
      reqs: 'Website URL and primary target customer segment.',
    },
  ];

  const insertedServices = await db
    .insert(services)
    .values(
      serviceSeeds.map((s) => ({
        freelancerId: s.freelancerId,
        categoryId: catByName.get(s.cat)!,
        title: s.title,
        description: s.desc,
        coverImage: s.img,
        priceInr: s.price,
        deliveryDays: s.days,
        revisionsIncluded: s.revs,
        deliverables: s.deliverables,
        clientRequirements: s.reqs,
        status: 'published',
      }))
    )
    .returning();

  // 7. Portfolio Samples
  await db.insert(portfolios).values([
    {
      freelancerId: freelancers[0].id,
      title: 'Campus Transit Live Tracker',
      description: 'Real-time shuttle timetable and route web application built for 6,000+ IITB hostel residents.',
      category: 'Web Development',
      imageUrl: IMG_WEB,
      projectUrl: 'https://github.com/aarav-builds/campus-transit',
    },
    {
      freelancerId: freelancers[0].id,
      title: 'Kora Direct Storefront',
      description: 'Fast React storefront with cart drawer, filterable catalog, and mobile-first checkout flow.',
      category: 'Web Development',
      imageUrl: IMG_WEB,
      projectUrl: 'https://github.com/aarav-builds/kora-store',
    },
    {
      freelancerId: freelancers[1].id,
      title: 'Solstice Coffee Roasters Identity',
      description: 'Complete typographic logo system, kraft pouch labels, and retail menu suite.',
      category: 'Graphic Design',
      imageUrl: IMG_DESIGN,
      projectUrl: 'https://behance.net/ananyanair-design/solstice',
    },
    {
      freelancerId: freelancers[1].id,
      title: 'Verve Design Summit 2026 Posters',
      description: 'Swiss-grid poster series and attendee handbooks for a 1,200-seat student conference.',
      category: 'Graphic Design',
      imageUrl: IMG_DESIGN,
      projectUrl: 'https://behance.net/ananyanair-design/verve',
    },
    {
      freelancerId: freelancers[2].id,
      title: 'FinBridge Expense Companion App',
      description: 'Mobile-first personal budget tracker with 28 auto-layout Figma components and dark mode.',
      category: 'UI/UX Design',
      imageUrl: IMG_UIUX,
      projectUrl: 'https://dribbble.com/rohank-ui/finbridge',
    },
    {
      freelancerId: freelancers[3].id,
      title: 'Kora Botanicals Launch Film',
      description: '45-second daylight product film with custom foley sound design and filmic color grade.',
      category: 'Video Editing',
      imageUrl: IMG_VIDEO,
      projectUrl: 'https://vimeo.com/diyasharma-reels/kora',
    },
    {
      freelancerId: freelancers[4].id,
      title: 'GST Invoice Reconciliation Bot',
      description: 'Automated Python CLI matching 10,000 vendor ledger rows with 99.8% accuracy.',
      category: 'Programming',
      imageUrl: IMG_WEB,
      projectUrl: 'https://github.com/kabir-py/gst-reconciler',
    },
    {
      freelancerId: freelancers[5].id,
      title: 'Monochrome Architecture Study',
      description: 'Editorial photographic essay shot on 35mm and digital medium format across Bengaluru.',
      category: 'Photography',
      imageUrl: IMG_PHOTO,
      projectUrl: 'https://meerakrishnan.photo/monochrome',
    },
  ]);

  // 8. 8 Client Job Postings (6 Open, 2 Assigned)
  const insertedJobs = await db
    .insert(jobs)
    .values([
      {
        clientId: clients[0].id,
        categoryId: catByName.get('Graphic Design')!,
        title: 'Holiday Gift Box Sleeve & Thank-You Card Design',
        description: 'We need a clean botanical illustration and minimalist typography layout for our festive skincare gift box plus a matching A6 thank-you insert.',
        requiredSkills: ['Brand Identity', 'Adobe Illustrator'],
        budgetInr: 5500,
        deadline: '2026-12-20',
        status: 'Open',
      },
      {
        clientId: clients[1].id,
        categoryId: catByName.get('Web Development')!,
        title: 'Interactive Pricing Calculator Page for SaaS Website',
        description: 'Build a responsive pricing comparison and ROI slider page in React + TypeScript that integrates with our existing marketing site.',
        requiredSkills: ['React', 'TypeScript'],
        budgetInr: 8000,
        deadline: '2026-12-22',
        status: 'Open',
      },
      {
        clientId: clients[2].id,
        categoryId: catByName.get('Video Editing')!,
        title: '90-Second Aftermovie for Annual Tech & Design Summit',
        description: 'Cut 6 hours of raw Sony FX3 conference footage into an energetic 90-second highlight reel with speaker soundbites and color grading.',
        requiredSkills: ['Premiere Pro', 'DaVinci Resolve'],
        budgetInr: 6500,
        deadline: '2026-12-18',
        status: 'Open',
      },
      {
        clientId: clients[3].id,
        categoryId: catByName.get('Programming')!,
        title: 'Automated Mutual Fund NAV Scraper & Weekly PDF Summary',
        description: 'Need a clean Python script that fetches daily public NAV CSVs, computes weekly category deltas, and exports a clean summary table.',
        requiredSkills: ['Python', 'REST APIs'],
        budgetInr: 4500,
        deadline: '2026-12-25',
        status: 'Open',
      },
      {
        clientId: clients[4].id,
        categoryId: catByName.get('Photography')!,
        title: 'Editorial Tabletop Shoot for Handcrafted Ceramic Tableware',
        description: 'Looking for a student photographer in Bengaluru to shoot 12 stoneware pieces in soft natural daylight for our winter lookbook.',
        requiredSkills: ['Product Photography', 'Lightroom Retouching'],
        budgetInr: 5200,
        deadline: '2026-12-24',
        status: 'Open',
      },
      {
        clientId: clients[1].id,
        categoryId: catByName.get('UI/UX Design')!,
        title: 'Mobile Onboarding Flow Redesign (6 Figma Screens)',
        description: 'Streamline our 9-step signup flow into a crisp 6-screen mobile onboarding experience with clear progress cues and empty states.',
        requiredSkills: ['Figma', 'Mobile UI/UX'],
        budgetInr: 6000,
        deadline: '2026-12-19',
        status: 'Open',
      },
      {
        clientId: clients[0].id,
        categoryId: catByName.get('Web Development')!,
        title: 'Ingredient Glossary Microsite for Skincare Line',
        description: 'Searchable single-page glossary explaining 25 botanical actives with clean typography and fast mobile filtering.',
        requiredSkills: ['React', 'TypeScript'],
        budgetInr: 7000,
        deadline: '2026-12-12',
        status: 'Assigned',
      },
      {
        clientId: clients[3].id,
        categoryId: catByName.get('Presentation Design')!,
        title: 'Q4 Advisory Firm Credentials Deck (14 Slides)',
        description: 'Redesign our client credentials deck with sharp financial tables, regional growth maps, and consistent grid typography.',
        requiredSkills: ['Pitch Decks', 'Brand Identity'],
        budgetInr: 4200,
        deadline: '2026-12-15',
        status: 'Assigned',
      },
    ])
    .returning();

  // 9. Sample Proposals
  const insertedProposals = await db
    .insert(proposals)
    .values([
      {
        jobId: insertedJobs[0].id,
        freelancerId: freelancers[1].id,
        description: 'I have designed festive packaging for two D2C skincare brands at NID. I can deliver print-ready dielines plus 3D mockups within 5 days.',
        quotedAmountInr: 5200,
        deliveryDays: 5,
        portfolioLink: 'https://behance.net/ananyanair-design/solstice',
        status: 'Pending',
      },
      {
        jobId: insertedJobs[1].id,
        freelancerId: freelancers[0].id,
        description: 'I will build the interactive ROI slider and tier matrix in TypeScript + Tailwind with full keyboard accessibility and zero layout shift.',
        quotedAmountInr: 7800,
        deliveryDays: 5,
        portfolioLink: 'https://aaravmehta.dev',
        status: 'Pending',
      },
      {
        jobId: insertedJobs[1].id,
        freelancerId: freelancers[2].id,
        description: 'Can deliver both the Figma wireframe validation and clean React/Tailwind component implementation with mobile touch ergonomics.',
        quotedAmountInr: 7200,
        deliveryDays: 6,
        portfolioLink: 'https://dribbble.com/rohank-ui',
        status: 'Pending',
      },
      {
        jobId: insertedJobs[2].id,
        freelancerId: freelancers[3].id,
        description: 'Experienced with Sony S-Log3 grading in DaVinci Resolve. I will deliver a crisp 90-second master plus a 30-second Instagram teaser.',
        quotedAmountInr: 6200,
        deliveryDays: 4,
        portfolioLink: 'https://vimeo.com/diyasharma-reels',
        status: 'Pending',
      },
      {
        jobId: insertedJobs[3].id,
        freelancerId: freelancers[4].id,
        description: 'I will write a modular Python pipeline using pandas and ReportLab with clean logging and cron instructions.',
        quotedAmountInr: 4200,
        deliveryDays: 3,
        portfolioLink: 'https://github.com/kabir-py',
        status: 'Pending',
      },
      {
        jobId: insertedJobs[6].id,
        freelancerId: freelancers[0].id,
        description: 'Clean searchable glossary with instant category filtering and mobile drawer details.',
        quotedAmountInr: 6800,
        deliveryDays: 5,
        portfolioLink: 'https://aaravmehta.dev',
        status: 'Accepted',
      },
      {
        jobId: insertedJobs[6].id,
        freelancerId: freelancers[4].id,
        description: 'Can build the glossary using lightweight static templates.',
        quotedAmountInr: 6500,
        deliveryDays: 6,
        portfolioLink: 'https://github.com/kabir-py',
        status: 'Rejected',
      },
      {
        jobId: insertedJobs[7].id,
        freelancerId: freelancers[1].id,
        description: 'Will craft a sharp 14-slide executive deck with tabular financial layouts and custom iconography.',
        quotedAmountInr: 4000,
        deliveryDays: 4,
        portfolioLink: 'https://behance.net/ananyanair-design',
        status: 'Accepted',
      },
    ])
    .returning();

  // 10. Sample Project Requests (Direct service requests)
  const insertedRequests = await db
    .insert(projectRequests)
    .values([
      {
        serviceId: insertedServices[3].id,
        clientId: clients[0].id,
        freelancerId: freelancers[1].id,
        title: 'Kora Summer Tea Packaging Refresh',
        requirements: 'Update 3 herbal tea tin labels with revised ingredient tables and fresh seasonal color accents.',
        proposedBudgetInr: 4800,
        expectedDeadline: '2026-12-21',
        additionalInstructions: 'Please match the existing serif wordmark proportions.',
        status: 'Pending',
      },
      {
        serviceId: insertedServices[7].id,
        clientId: clients[1].id,
        freelancerId: freelancers[2].id,
        title: 'NexaLabs Mobile Analytics Dashboard Prototype',
        requirements: 'Design 10 high-contrast mobile screens for KPI alerts, team activity, and weekly digests.',
        proposedBudgetInr: 7000,
        expectedDeadline: '2026-12-18',
        revisedBudgetInr: 7800,
        revisedDeadline: '2026-12-22',
        freelancerNote: 'Includes interactive chart states and dark mode tokens — proposed 4 extra days for QA.',
        status: 'CounterOffered',
      },
      {
        serviceId: insertedServices[10].id,
        clientId: clients[2].id,
        freelancerId: freelancers[3].id,
        title: 'Verve Campus Summit Speaker Teaser Reels',
        requirements: '4 crisp vertical teaser videos featuring keynote speakers with animated captions.',
        proposedBudgetInr: 4200,
        expectedDeadline: '2026-12-10',
        status: 'Accepted',
      },
    ])
    .returning();

  // 11. 7 Projects across statuses (Accepted, In Progress, Submitted, Revision Requested, Approved, Completed x2)
  const insertedProjects = await db
    .insert(projects)
    .values([
      {
        projectCode: 'CF-2026-101',
        title: 'Kora Botanicals Skincare Landing Page',
        clientId: clients[0].id,
        freelancerId: freelancers[0].id,
        serviceId: insertedServices[0].id,
        requirements: 'Responsive React landing page featuring hero banner, product lineup, ingredient story, and WhatsApp order CTA.',
        agreedAmountInr: 6500,
        deadline: '2026-11-18',
        status: 'Completed',
      },
      {
        projectCode: 'CF-2026-102',
        title: 'NexaLabs Brand Identity & Pitch Deck',
        clientId: clients[1].id,
        freelancerId: freelancers[1].id,
        serviceId: insertedServices[3].id,
        requirements: 'Minimalist wordmark, UI color tokens, and 12-slide seed round pitch deck.',
        agreedAmountInr: 5500,
        deadline: '2026-11-22',
        status: 'Completed',
      },
      {
        projectCode: 'CF-2026-103',
        title: 'Studio Arbor Autumn Ceramic Lookbook Shoot',
        clientId: clients[4].id,
        freelancerId: freelancers[5].id,
        serviceId: insertedServices[16].id,
        requirements: '15 daylight studio photographs of handmade stoneware mugs and bowls with retouching.',
        agreedAmountInr: 4500,
        deadline: '2026-11-28',
        status: 'Approved',
      },
      {
        projectCode: 'CF-2026-104',
        title: 'Verve Summit Speaker Teaser Reels (4 Pack)',
        clientId: clients[2].id,
        freelancerId: freelancers[3].id,
        serviceId: insertedServices[10].id,
        requestId: insertedRequests[2].id,
        requirements: '4 vertical teaser reels with synced speaker audio, custom title cards, and color grade.',
        agreedAmountInr: 4200,
        deadline: '2026-12-10',
        status: 'Submitted',
      },
      {
        projectCode: 'CF-2026-105',
        title: 'FinBridge Client Portal Wireframe Audit',
        clientId: clients[3].id,
        freelancerId: freelancers[2].id,
        serviceId: insertedServices[8].id,
        requirements: 'UX friction audit plus 3 redesigned portfolio overview screens in Figma.',
        agreedAmountInr: 3800,
        deadline: '2026-12-08',
        status: 'Revision Requested',
      },
      {
        projectCode: 'CF-2026-106',
        title: 'Ingredient Glossary Microsite for Skincare Line',
        clientId: clients[0].id,
        freelancerId: freelancers[0].id,
        jobId: insertedJobs[6].id,
        proposalId: insertedProposals[5].id,
        requirements: 'Searchable React glossary of 25 botanical actives with clean filter bar and detail sheets.',
        agreedAmountInr: 6800,
        deadline: '2026-12-12',
        status: 'In Progress',
      },
      {
        projectCode: 'CF-2026-107',
        title: 'Q4 Advisory Firm Credentials Deck (14 Slides)',
        clientId: clients[3].id,
        freelancerId: freelancers[1].id,
        jobId: insertedJobs[7].id,
        proposalId: insertedProposals[7].id,
        requirements: '14-slide institutional credentials deck with clean financial charts and tabular metrics.',
        agreedAmountInr: 4000,
        deadline: '2026-12-15',
        status: 'Accepted',
      },
    ])
    .returning();

  // 12. Project Activities
  await db.insert(projectActivities).values([
    { projectId: insertedProjects[0].id, actorId: clients[0].id, fromStatus: 'Pending', toStatus: 'Accepted', note: 'Project terms confirmed at ₹6,500.' },
    { projectId: insertedProjects[0].id, actorId: freelancers[0].id, fromStatus: 'Accepted', toStatus: 'In Progress', note: 'Started responsive layout development.' },
    { projectId: insertedProjects[0].id, actorId: freelancers[0].id, fromStatus: 'In Progress', toStatus: 'Submitted', note: 'Delivered final build and GitHub repository.' },
    { projectId: insertedProjects[0].id, actorId: clients[0].id, fromStatus: 'Submitted', toStatus: 'Approved', note: 'Approved all responsive views.' },
    { projectId: insertedProjects[0].id, actorId: clients[0].id, fromStatus: 'Approved', toStatus: 'Completed', note: 'Simulated online payment confirmed.' },

    { projectId: insertedProjects[1].id, actorId: freelancers[1].id, fromStatus: 'Accepted', toStatus: 'Submitted', note: 'Uploaded final brand kit and pitch deck PDF.' },
    { projectId: insertedProjects[1].id, actorId: clients[1].id, fromStatus: 'Submitted', toStatus: 'Approved', note: 'Clean visual hierarchy — approved!' },
    { projectId: insertedProjects[1].id, actorId: freelancers[1].id, fromStatus: 'Approved', toStatus: 'Completed', note: 'Direct UPI payment receipt confirmed.' },

    { projectId: insertedProjects[2].id, actorId: freelancers[5].id, fromStatus: 'In Progress', toStatus: 'Submitted', note: 'Uploaded 15 high-res retouched photos.' },
    { projectId: insertedProjects[2].id, actorId: clients[4].id, fromStatus: 'Submitted', toStatus: 'Approved', note: 'Love the daylight framing — awaiting payment confirmation.' },

    { projectId: insertedProjects[3].id, actorId: freelancers[3].id, fromStatus: 'Accepted', toStatus: 'In Progress', note: 'Started cutting raw speaker clips.' },
    { projectId: insertedProjects[3].id, actorId: freelancers[3].id, fromStatus: 'In Progress', toStatus: 'Submitted', note: 'Submitted v1 master exports for all 4 teaser reels.' },

    { projectId: insertedProjects[4].id, actorId: freelancers[2].id, fromStatus: 'In Progress', toStatus: 'Submitted', note: 'Submitted Figma audit and 3 redesigned screens.' },
    { projectId: insertedProjects[4].id, actorId: clients[3].id, fromStatus: 'Submitted', toStatus: 'Revision Requested', note: 'Please enlarge table numerals on the mobile holdings view.' },

    { projectId: insertedProjects[5].id, actorId: clients[0].id, fromStatus: 'Pending', toStatus: 'Accepted', note: 'Proposal accepted from job posting.' },
    { projectId: insertedProjects[5].id, actorId: freelancers[0].id, fromStatus: 'Accepted', toStatus: 'In Progress', note: 'Building searchable botanical index component.' },

    { projectId: insertedProjects[6].id, actorId: clients[3].id, fromStatus: 'Pending', toStatus: 'Accepted', note: 'Proposal accepted — awaiting project kickoff.' },
  ]);

  // 13. Submissions (including history)
  await db.insert(submissions).values([
    {
      projectId: insertedProjects[0].id,
      freelancerId: freelancers[0].id,
      versionNumber: 1,
      deliveryNotes: 'Initial responsive build deployed to staging with all 6 landing sections and WhatsApp CTA.',
      projectLinks: ['https://kora-staging.aaravmehta.dev'],
      files: [],
      reviewStatus: 'Approved',
      reviewedAt: new Date(Date.now() - 86400000 * 10),
    },
    {
      projectId: insertedProjects[1].id,
      freelancerId: freelancers[1].id,
      versionNumber: 1,
      deliveryNotes: 'Full SVG logo kit, typography guidelines, and 12-slide investor deck exported in Figma and PDF.',
      projectLinks: ['https://behance.net/ananyanair-design/nexalabs-handover'],
      files: [],
      reviewStatus: 'Approved',
      reviewedAt: new Date(Date.now() - 86400000 * 7),
    },
    {
      projectId: insertedProjects[2].id,
      freelancerId: freelancers[5].id,
      versionNumber: 1,
      deliveryNotes: '15 color-graded daylight tabletop shots plus web-compressed Shopify square crops.',
      projectLinks: ['https://meerakrishnan.photo/client-arbor-autumn'],
      files: [],
      reviewStatus: 'Approved',
      reviewedAt: new Date(Date.now() - 86400000 * 2),
    },
    {
      projectId: insertedProjects[3].id,
      freelancerId: freelancers[3].id,
      versionNumber: 1,
      deliveryNotes: 'All 4 vertical speaker teaser reels exported in 1080p60 with burnt-in subtitles and clean audio mix.',
      projectLinks: ['https://vimeo.com/diyasharma-reels/verve-pack-v1'],
      files: [],
      reviewStatus: 'Pending Review',
    },
    {
      projectId: insertedProjects[4].id,
      freelancerId: freelancers[2].id,
      versionNumber: 1,
      deliveryNotes: 'UX heuristic audit PDF + 3 redesigned portfolio overview screens in Figma.',
      projectLinks: ['https://figma.com/file/finbridge-audit-v1'],
      files: [],
      reviewStatus: 'Revision Requested',
      revisionNotes: 'Great hierarchy overall! Please increase tabular numeral font size on mobile holdings cards and add an export CSV button.',
      reviewedAt: new Date(Date.now() - 86400000 * 1),
    },
  ]);

  // 14. Payments
  await db.insert(payments).values([
    {
      transactionId: 'TXN-INR-88101',
      projectId: insertedProjects[0].id,
      clientId: clients[0].id,
      freelancerId: freelancers[0].id,
      amountInr: 6500,
      method: 'Simulated Online',
      status: 'Paid',
      referenceNote: 'Demo online checkout settled.',
      paidAt: new Date(Date.now() - 86400000 * 9),
    },
    {
      transactionId: 'TXN-INR-88102',
      projectId: insertedProjects[1].id,
      clientId: clients[1].id,
      freelancerId: freelancers[1].id,
      amountInr: 5500,
      method: 'Direct Payment',
      status: 'Paid',
      referenceNote: 'UPI Ref #43289102 — confirmed by freelancer.',
      paidAt: new Date(Date.now() - 86400000 * 6),
    },
    {
      transactionId: 'TXN-INR-88103',
      projectId: insertedProjects[2].id,
      clientId: clients[4].id,
      freelancerId: freelancers[5].id,
      amountInr: 4500,
      method: 'Direct Payment',
      status: 'Awaiting Confirmation',
      referenceNote: 'Client sent via UPI Ref #77912044 — waiting for freelancer receipt confirmation.',
    },
  ]);

  // 15. Reviews & Recalculate Freelancer Stats
  await db.insert(reviews).values([
    {
      projectId: insertedProjects[0].id,
      clientId: clients[0].id,
      freelancerId: freelancers[0].id,
      rating: 5,
      comment: 'Aarav delivered our landing page ahead of schedule with super clean mobile ergonomics and 98 Lighthouse performance. Easily agency-level craft.',
      isHidden: false,
    },
    {
      projectId: insertedProjects[1].id,
      clientId: clients[1].id,
      freelancerId: freelancers[1].id,
      rating: 5,
      comment: 'Ananya brought crisp editorial clarity to our brand identity and investor deck. Communication was proactive from day one.',
      isHidden: false,
    },
  ]);

  // Update stats for Aarav & Ananya based on completed projects and reviews
  await db
    .update(freelancerProfiles)
    .set({ avgRating: 5.0, reviewCount: 1, completedProjectsCount: 1 })
    .where(eq(freelancerProfiles.userId, freelancers[0].id));
  await db
    .update(freelancerProfiles)
    .set({ avgRating: 5.0, reviewCount: 1, completedProjectsCount: 1 })
    .where(eq(freelancerProfiles.userId, freelancers[1].id));

  // 16. Conversations & Messages
  const convs = await db
    .insert(conversations)
    .values([
      {
        participantOneId: clients[0].id,
        participantTwoId: freelancers[0].id,
        projectId: insertedProjects[5].id,
        lastMessageAt: new Date(Date.now() - 3600000 * 2),
      },
      {
        participantOneId: clients[2].id,
        participantTwoId: freelancers[3].id,
        projectId: insertedProjects[3].id,
        lastMessageAt: new Date(Date.now() - 3600000 * 5),
      },
      {
        participantOneId: clients[3].id,
        participantTwoId: freelancers[2].id,
        projectId: insertedProjects[4].id,
        lastMessageAt: new Date(Date.now() - 3600000 * 8),
      },
      {
        participantOneId: clients[4].id,
        participantTwoId: freelancers[5].id,
        projectId: insertedProjects[2].id,
        lastMessageAt: new Date(Date.now() - 3600000 * 14),
      },
    ])
    .returning();

  await db.insert(messages).values([
    {
      conversationId: convs[0].id,
      senderId: clients[0].id,
      body: 'Hi Aarav! Excited to kick off the Ingredient Glossary microsite. I shared the 25 botanical descriptions in the project brief.',
      isRead: true,
    },
    {
      conversationId: convs[0].id,
      senderId: freelancers[0].id,
      body: 'Thanks Priya! I have structured the category filters and mobile detail drawer. Will share a preview link by Thursday evening.',
      isRead: false,
    },
    {
      conversationId: convs[1].id,
      senderId: freelancers[3].id,
      body: 'Hi Sneha, I just uploaded v1 of all 4 speaker teaser reels in the project workspace. Let me know if the caption pacing feels right!',
      isRead: false,
    },
    {
      conversationId: convs[2].id,
      senderId: clients[3].id,
      body: 'Rohan, the audit report is super thorough. I requested one small revision on the mobile table typography.',
      isRead: true,
    },
    {
      conversationId: convs[2].id,
      senderId: freelancers[2].id,
      body: 'Got it Devansh! Switching those figures to tabular numerals at 15px and adding the CSV export action — uploading v2 tonight.',
      isRead: false,
    },
    {
      conversationId: convs[3].id,
      senderId: clients[4].id,
      body: 'Hi Meera, I approved the ceramic lookbook shots and sent ₹4,500 via UPI. Please confirm receipt in the workspace to complete the project.',
      isRead: false,
    },
  ]);

  // 17. Sample Complaints
  await db.insert(complaints).values([
    {
      reporterId: clients[2].id,
      targetUserId: freelancers[3].id,
      projectId: insertedProjects[3].id,
      category: 'Project dispute',
      subject: 'Clarification needed on raw music license files',
      description: 'Requesting confirmation that the background soundtrack stems used in Reel #3 include commercial social media usage rights.',
      status: 'Open',
    },
    {
      reporterId: freelancers[4].id,
      targetUserId: clients[3].id,
      category: 'Payment issue',
      subject: 'Question on direct payment confirmation window',
      description: 'Seeking guidance from platform support on expected confirmation timeline when clients pay via direct bank transfer.',
      status: 'Under Review',
      resolutionNotes: 'Assigned to finance moderation queue — reviewing with both parties.',
    },
    {
      reporterId: clients[1].id,
      category: 'Fraudulent profile',
      subject: 'Duplicate listing check on student directory',
      description: 'Flagged a suspected duplicate listing from an earlier campus drive for admin review.',
      status: 'Resolved',
      resolutionNotes: 'Reviewed verification records and confirmed only verified single accounts remain active.',
      resolvedBy: admin.id,
    },
  ]);

  // 18. Notifications
  await db.insert(notifications).values([
    {
      userId: freelancers[0].id,
      type: 'proposal_accepted',
      title: 'Proposal Accepted',
      message: 'Priya Menon accepted your proposal for Ingredient Glossary Microsite (₹6,800).',
      linkPath: `/projects/${insertedProjects[5].id}`,
    },
    {
      userId: freelancers[1].id,
      type: 'new_request',
      title: 'New Project Request',
      message: 'Priya Menon sent a service request for Kora Summer Tea Packaging Refresh.',
      linkPath: '/freelancer/requests',
    },
    {
      userId: freelancers[5].id,
      type: 'payment_sent',
      title: 'Direct Payment Marked Sent',
      message: 'Ritika Joshi marked ₹4,500 as sent for Studio Arbor Lookbook Shoot. Please confirm receipt.',
      linkPath: `/projects/${insertedProjects[2].id}`,
    },
    {
      userId: clients[2].id,
      type: 'work_submitted',
      title: 'Work Submitted for Review',
      message: 'Diya Sharma submitted v1 deliverables for Verve Summit Speaker Teaser Reels.',
      linkPath: `/projects/${insertedProjects[3].id}`,
    },
    {
      userId: clients[1].id,
      type: 'request_counter',
      title: 'Revised Terms Proposed',
      message: 'Rohan Kulkarni proposed revised terms (₹7,800) for NexaLabs Mobile Analytics Dashboard.',
      linkPath: '/client/requests',
    },
    {
      userId: admin.id,
      type: 'verification_pending',
      title: '2 Student Verifications Pending',
      message: 'Siddharth Rao (BITS Pilani) and Ishita Banerjee (Jadavpur University) uploaded student IDs for review.',
      linkPath: '/admin/verifications',
    },
  ]);
}
