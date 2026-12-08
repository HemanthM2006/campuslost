import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { AuditLog } from '../models/AuditLog.js';
import { Claim } from '../models/Claim.js';
import { Counter } from '../models/Counter.js';
import { Flag } from '../models/Flag.js';
import { Item } from '../models/Item.js';
import { Match } from '../models/Match.js';
import { Notification } from '../models/Notification.js';
import { User } from '../models/User.js';
import { ensureAdminUser } from '../services/adminBootstrap.js';
import { findMatchesFor } from '../services/matchService.js';
import { generateRefCode } from '../utils/refCode.js';

const daysAgo = (n, hour = 11) => {
  const d = new Date();
  d.setDate(d.getDate() - n);
  d.setHours(hour, 0, 0, 0);
  return d;
};

async function seed() {
  if (env.IS_PROD && !process.argv.includes('--force')) {
    console.error('Refusing to run seed in production (NODE_ENV=production). Pass --force to override.');
    process.exit(1);
  }

  await mongoose.connect(env.MONGO_URI);
  console.log('Connected to MongoDB for seeding');

  await Promise.all([
    User.deleteMany({}),
    Item.deleteMany({}),
    Match.deleteMany({}),
    Claim.deleteMany({}),
    Flag.deleteMany({}),
    Notification.deleteMany({}),
    AuditLog.deleteMany({}),
    Counter.deleteMany({}),
  ]);

  const studentPassword = 'StudentPassword123!';
  const studentHash = await bcrypt.hash(studentPassword, 10);

  const users = await User.insertMany([
    {
      name: 'Ananya Rao',
      email: 'ananya@campus.edu',
      passwordHash: studentHash,
      role: 'student',
      usn: '1AT23CS014',
      phone: '9800000002',
      acceptedTermsAt: new Date(),
    },
    {
      name: 'Rohan Kulkarni',
      email: 'rohan@campus.edu',
      passwordHash: studentHash,
      role: 'student',
      usn: '1AT23EC042',
      phone: '9800000003',
      acceptedTermsAt: new Date(),
    },
    {
      name: 'Kavya Nair',
      email: 'kavya@campus.edu',
      passwordHash: studentHash,
      role: 'student',
      usn: '1AT24IS029',
      phone: '9800000004',
      acceptedTermsAt: new Date(),
    },
    {
      name: 'Vikram Shetty',
      email: 'vikram@campus.edu',
      passwordHash: studentHash,
      role: 'student',
      usn: '1AT22ME018',
      phone: '9800000005',
      acceptedTermsAt: new Date(),
    },
  ]);

  const adminUser = await ensureAdminUser();
  const [ananya, rohan, kavya, vikram] = users;

  const rawItems = [
    // Demo Pair 1: Same zone and same floor (Library 3rd floor)
    {
      key: 'demo1-lost',
      type: 'lost',
      title: 'Blue Milton steel water bottle',
      category: 'water-bottle',
      description: 'Left my insulated blue Milton flask near the quiet reading tables on the 3rd floor.',
      color: 'Blue',
      brand: 'Milton',
      zone: 'library',
      floor: '3',
      date: daysAgo(2, 11),
      reporter: ananya._id,
      isDemo: true,
    },
    {
      key: 'demo1-found',
      type: 'found',
      title: 'Blue Milton flask near reading desk',
      category: 'water-bottle',
      description: 'Found a blue insulated Milton bottle under a chair on Library 3rd floor.',
      color: 'Blue',
      brand: 'Milton',
      zone: 'library',
      floor: '3',
      hiddenDetail: 'Has a small scratch near the cap and an anime sticker at the bottom.',
      heldAt: 'with-finder',
      date: daysAgo(2, 15),
      reporter: rohan._id,
      isDemo: true,
    },

    // Demo Pair 2: Same zone, different floor (Atria University building 5th vs 4th floor)
    {
      key: 'demo2-lost',
      type: 'lost',
      title: 'Spiral DBMS notebook with lab sheets',
      category: 'books-notes',
      description: 'Forgot my Classmate spiral DBMS notebook after the morning lecture in Atria University building.',
      color: 'Yellow',
      brand: 'Classmate',
      zone: 'university-building',
      floor: '5',
      date: daysAgo(3, 12),
      reporter: kavya._id,
      isDemo: true,
    },
    {
      key: 'demo2-found',
      type: 'found',
      title: 'Classmate spiral notebook DBMS notes',
      category: 'books-notes',
      description: 'Picked up a yellow Classmate spiral notebook with DBMS lab sheets near the 4th floor stairs.',
      color: 'Yellow',
      brand: 'Classmate',
      zone: 'university-building',
      floor: '4',
      hiddenDetail: 'First page has roll number 29 written in blue gel pen.',
      heldAt: 'with-finder',
      date: daysAgo(3, 16),
      reporter: vikram._id,
      isDemo: true,
    },

    // Demo Pair 3: Adjacent zones (Front gate vs 2 wheeler parking)
    {
      key: 'demo3-lost',
      type: 'lost',
      title: 'Black folding Decathlon umbrella',
      category: 'umbrella',
      description: 'Dropped my compact black Decathlon umbrella while rushing out past the front gate.',
      color: 'Black',
      brand: 'Decathlon',
      zone: 'front-gate',
      date: daysAgo(1, 17),
      reporter: rohan._id,
      isDemo: true,
    },
    {
      key: 'demo3-found',
      type: 'found',
      title: 'Black Decathlon compact umbrella',
      category: 'umbrella',
      description: 'Found a black Decathlon folding umbrella lying beside the scooter row in 2 wheeler parking.',
      color: 'Black',
      brand: 'Decathlon',
      zone: 'two-wheeler-parking',
      hiddenDetail: 'Velcro strap has a frayed edge and a tiny silver keyring loop.',
      heldAt: 'with-finder',
      date: daysAgo(1, 18),
      reporter: ananya._id,
      isDemo: true,
    },

    // Synonym Pair: earbuds vs earphones (non-sensitive)
    {
      key: 'synonym-lost',
      type: 'lost',
      title: 'White Boat wireless earbuds case',
      category: 'earphones',
      description: 'Left my white Boat earbuds on a bench in the quadrangle after lunch.',
      color: 'White',
      brand: 'Boat',
      zone: 'quadrangle',
      date: daysAgo(4, 13),
      reporter: vikram._id,
      isDemo: false,
    },
    {
      key: 'synonym-found',
      type: 'found',
      title: 'White Boat wireless earphones',
      category: 'earphones',
      description: 'Found white Boat earphones on the quadrangle bench right after lunch break.',
      color: 'White',
      brand: 'Boat',
      zone: 'quadrangle',
      hiddenDetail: 'Left bud has a tiny ink smudge on the stem.',
      heldAt: 'with-finder',
      date: daysAgo(4, 14),
      reporter: kavya._id,
      isDemo: false,
    },

    // Near Miss Pair 1 (category bag, must NOT reach threshold)
    {
      key: 'nearmiss1-lost',
      type: 'lost',
      title: 'Navy Wildcraft canvas backpack',
      category: 'bag',
      description: 'Lost my navy Wildcraft rucksack near the cricket ground bleachers after practice.',
      color: 'Navy',
      brand: 'Wildcraft',
      zone: 'cricket-ground',
      date: daysAgo(22, 17),
      reporter: ananya._id,
      isDemo: false,
    },
    {
      key: 'nearmiss1-found',
      type: 'found',
      title: 'Grey padded laptop pouch',
      category: 'bag',
      description: 'Someone left a grey zip pouch near the canteen billing counter.',
      color: 'Grey',
      brand: 'American Tourister',
      zone: 'canteen',
      floor: 'ground',
      hiddenDetail: 'Contains two spare USB cables inside the front zip.',
      heldAt: 'with-finder',
      date: daysAgo(5, 12),
      reporter: rohan._id,
      isDemo: false,
    },

    // Near Miss Pair 2 (category charger, must NOT reach threshold)
    {
      key: 'nearmiss2-lost',
      type: 'lost',
      title: 'Lenovo ThinkPad 65W power brick',
      category: 'charger',
      description: 'Forgot my black Lenovo Type-C laptop brick in the exam section waiting corridor.',
      color: 'Black',
      brand: 'Lenovo',
      zone: 'exam-section',
      floor: '1',
      date: daysAgo(20, 10),
      reporter: kavya._id,
      isDemo: false,
    },
    {
      key: 'nearmiss2-found',
      type: 'found',
      title: 'White Apple Lightning cable',
      category: 'charger',
      description: 'Found a short white iPhone cable plugged in at the hostel mess dining hall.',
      color: 'White',
      brand: 'Apple',
      zone: 'hostel-mess',
      floor: 'ground',
      hiddenDetail: 'Tape wrapped near the connector end.',
      heldAt: 'with-finder',
      date: daysAgo(4, 20),
      reporter: vikram._id,
      isDemo: false,
    },

    // 2 Sensitive Found Items held at-desk (ID card & Wallet)
    {
      key: 'sensitive-id',
      type: 'found',
      title: 'Atria student ID card',
      category: 'id-card',
      description: 'Found a student ID card with a blue lanyard near the lift near Admin building.',
      color: 'Blue',
      brand: 'Atria',
      zone: 'lift-admin',
      floor: 'ground',
      hiddenDetail: 'Name on card starts with S and USN ends in 047.',
      heldAt: 'at-desk',
      date: daysAgo(1, 11),
      reporter: rohan._id,
      isDemo: false,
    },
    {
      key: 'sensitive-wallet',
      type: 'found',
      title: 'Brown leather bi-fold wallet',
      category: 'wallet',
      description: 'Picked up a brown leather wallet left near the seminar hall stage steps.',
      color: 'Brown',
      brand: 'Woodland',
      zone: 'seminar-hall',
      floor: 'ground',
      hiddenDetail: 'Contains a metro card and two passport-size photos.',
      heldAt: 'at-desk',
      date: daysAgo(2, 16),
      reporter: ananya._id,
      isDemo: false,
    },

    // Additional campus items across diverse categories & zones (incl. 'other')
    {
      key: 'extra-calc',
      type: 'lost',
      title: 'Casio fx-991EX scientific calculator',
      category: 'calculator',
      description: 'Left my Casio scientific calculator on the desk after internals in Admin building.',
      color: 'Black',
      brand: 'Casio',
      zone: 'admin-building',
      floor: '2',
      date: daysAgo(3, 14),
      reporter: vikram._id,
      isDemo: false,
    },
    {
      key: 'extra-watch',
      type: 'found',
      title: 'Silver Titan analog wristwatch',
      category: 'watch-jewellery',
      description: 'Found a silver metal-strap watch near the football turf sideline bench.',
      color: 'Silver',
      brand: 'Titan',
      zone: 'football-turf',
      hiddenDetail: 'Back case has an engraving date from 2024.',
      heldAt: 'with-finder',
      date: daysAgo(5, 18),
      reporter: kavya._id,
      isDemo: false,
    },
    {
      key: 'extra-spectacles',
      type: 'lost',
      title: 'Tortoiseshell Lenskart spectacles',
      category: 'spectacles',
      description: 'Dropped my eyeglasses case while walking by the lift near Seminar hall.',
      color: 'Brown',
      brand: 'Lenskart',
      zone: 'lift-seminar',
      floor: '1',
      date: daysAgo(6, 15),
      reporter: ananya._id,
      isDemo: false,
    },
    {
      key: 'extra-other-zone',
      type: 'found',
      title: 'Grey Adidas zip-up hoodie',
      category: 'clothing',
      description: 'Found a grey Adidas hoodie draped over the stone wall beside the bus bay.',
      color: 'Grey',
      brand: 'Adidas',
      zone: 'other',
      locationDetail: 'Near the college bus bay behind the basketball pole',
      hiddenDetail: 'Size M tag inside collar with a small safety pin.',
      heldAt: 'with-finder',
      date: daysAgo(2, 9),
      reporter: rohan._id,
      isDemo: false,
    },
  ];

  const createdByKey = new Map();
  for (const data of rawItems) {
    const { key, ...itemFields } = data;
    const refCode = await generateRefCode(itemFields.date);
    const created = await Item.create({
      ...itemFields,
      refCode,
    });
    createdByKey.set(key, created);
  }

  for (const item of createdByKey.values()) {
    await findMatchesFor(item);
  }

  const allMatches = await Match.find()
    .populate('lostItem', 'title refCode')
    .populate('foundItem', 'title refCode')
    .sort({ score: -1 });

  console.log('\nSeeded users (login credentials):');
  console.log(
    `  Admin:   ${adminUser ? `${adminUser.email} (password from ADMIN_PASSWORD in server/.env)` : 'Not configured (set ADMIN_EMAIL and ADMIN_PASSWORD in server/.env)'}`
  );
  console.log(`  Student: ananya@campus.edu / ${studentPassword}`);
  console.log(`  Student: rohan@campus.edu / ${studentPassword}`);
  console.log(`  Student: kavya@campus.edu / ${studentPassword}`);
  console.log(`  Student: vikram@campus.edu / ${studentPassword}`);

  console.log(`\nSeeded ${createdByKey.size} items and generated ${allMatches.length} match(es):`);
  for (const m of allMatches) {
    console.log(
      `  [${m.score}%] ${m.lostItem.refCode} "${m.lostItem.title}" <-> ${m.foundItem.refCode} "${m.foundItem.title}" (shared: ${m.sharedWords.join(', ')})`
    );
  }

  await mongoose.disconnect();
}

seed().catch(async (err) => {
  console.error('Seed failed:', err);
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
