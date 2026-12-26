export type Programme = 'BIT' | 'BCM' | 'EDU';
export type MarkField = 'cat' | 'exam';

export interface Mark {
  cat: number | null;
  exam: number | null;
}

export interface Student {
  reg: string;
  name: string;
  programme: Programme;
  marks: Record<string, Mark>;
}

export const UNITS: Readonly<Record<string, string>> = {
  'BIT 201': 'Database Systems',
  'BIT 204': 'Web Programming',
  'CSC 203': 'Data Structures',
  'MAT 201': 'Calculus III',
  'STA 202': 'Statistics II',
  'BCM 210': 'Financial Accounting',
  'ECO 201': 'Microeconomics',
  'EDU 205': 'Educational Psychology',
};

export const PROGRAMMES: Readonly<Record<Programme, { name: string; units: readonly string[] }>> = {
  BIT: { name: 'BSc Information Technology', units: ['BIT 201', 'BIT 204', 'CSC 203', 'MAT 201'] },
  BCM: { name: 'BCom Management', units: ['BCM 210', 'ECO 201', 'STA 202'] },
  EDU: { name: 'BEd Arts', units: ['EDU 205', 'ECO 201', 'BCM 210'] },
};

export const FIELD_RULES: Readonly<Record<MarkField, { label: string; max: number }>> = {
  cat: { label: 'CAT', max: 30 },
  exam: { label: 'Exam', max: 70 },
};

export const OFFICERS = [
  { name: 'Wanjiru Kamau', role: 'Exam Officer' },
  { name: 'Peter Odhiambo', role: 'Senior Exam Officer' },
] as const;

export const SEMESTER = 'Semester I 2026/2027';

const NAMES = [
  'Achieng Otieno', 'Brian Kiprop', 'Cynthia Akinyi', 'David Wekesa', 'Esther Mutua', 'Felix Odhiambo',
  'Grace Chebet', 'Hassan Ali', 'Irene Atieno', 'Joseph Kamau', 'Kevin Mwangi', 'Lilian Nyaboke',
  'Mercy Wanjiru', 'Nelson Owino', 'Olive Chepkoech', 'Patrick Ochieng', 'Queen Adhiambo', 'Rose Mumbi',
  'Samuel Kipchoge', 'Tabitha Wairimu', 'Urbanus Maina', 'Vivian Akoth', 'Walter Njoroge', 'Yvonne Awino',
  'Zakayo Kiplagat', 'Agnes Wambui', 'Benson Omondi', 'Caroline Jepkorir', 'Daniel Biwott', 'Eunice Auma',
  'Francis Kariuki', 'Gladys Anyango', 'Hillary Rotich', 'Ivy Mukami', 'Jackson Oloo', 'Keziah Njeri',
  'Lawrence Juma', 'Miriam Chelangat',
];

const ORDER: Programme[] = ['BIT', 'BCM', 'EDU'];

function mulberry32(seed: number): () => number {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Deterministic fake results: about 12% of CATs and 10% of exams are blank. */
export function buildStudents(seed = 20261): Student[] {
  const rnd = mulberry32(seed);
  return NAMES.map((name, i) => {
    const programme = ORDER[i % 3];
    const reg = `MSU/${programme}/21/${String(i + 1).padStart(3, '0')}`;
    const marks: Record<string, Mark> = {};
    for (const unit of PROGRAMMES[programme].units) {
      marks[unit] = {
        cat: rnd() < 0.12 ? null : Math.round(8 + rnd() * 22),
        exam: rnd() < 0.1 ? null : Math.round(20 + rnd() * 50),
      };
    }
    return { reg, name, programme, marks };
  });
}
