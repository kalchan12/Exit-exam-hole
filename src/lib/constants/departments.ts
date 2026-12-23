export const DEFAULT_COURSES = [
  'Fundamentals of Programming',
  'Data Structures & Algorithms',
  'Object Oriented Programming',
  'Database Systems',
  'Fundamentals of Software Engineering',
  'Microcomputer & Interfacing',
  'Operating Systems',
  'Digital Logic Design',
  'Computer Architecture & Organization',
  'Data Communication and Computer Networks',
  'Computer Systems Security',
  'Distributed Systems',
  'Compiler Design',
  'Introduction to Artificial Intelligence',
];

export const DEPARTMENT_SOURCES: Record<string, string[]> = {
  'Accounting And Finance': [
    'Accounting And Finance 2015',
    'Accounting And Finance 2016',
    'Accounting And Finance 2017',
  ],
  'Adult Education And Community Development': [
    'Adult Education And Community Development 2015',
  ],
  'Afaan Oromo And Literature Exit Exam': [
    'Afaan Oromo And Literature Exit Exam 2015',
    'Afaan Oromo And Literature Exit Exam 2016',
  ],
  'Agricultural Economics': [
    'Agricultural Economics 2015',
    'Agricultural Economics 2016',
  ],
  'Amharic Language And Literature': [
    'Amharic Language And Literature 2015',
    'Amharic Language And Literature 2016',
  ],
  'Animal And Range Science': [
    'Animal And Range Science 2015',
    'Animal And Range Science 2016',
  ],
  Architecture: ['Architecture 2015', 'Architecture 2016'],
  Biology: ['Biology 2015', 'Biology 2016'],
  'Chemical Engineering': ['Chemical Engineering 2016'],
  Chemistry: ['Chemistry 2015', 'Chemistry 2016'],
  'Civil Engineering': ['Civil Engineering 2015', 'Civil Engineering 2016'],
  'Computer Science': [
    'Computer Science 2015',
    'Computer Science 2016',
  ],
  'Computer Science and Engineering': [
    'Archived Exams',
    'Exit Exam 2015',
    'Exit Exam 2016 (Jan)',
    'Exit Exam 2017',
    'Exit Exam 2017 (Jan)',
    'Exit Exam 2018 (mid semester)',
  ],
  'Construction Technology And Management': [
    'Construction Technology And Management 2015',
    'Construction Technology And Management 2016',
  ],
  'Cooperative Business Management': ['Cooperative Business Management 2015'],
  'Developmental Economics': [
    'Developmental Economics 2015',
    'Developmental Economics 2016',
  ],
  Economics: ['Economics 2015', 'Economics 2016'],
  'Economics And Management': ['Economics And Management 2016'],
  'Educational Planning And Management': ['Educational Planning And Management 2016'],
  'Electrical And Computer Engineering': [
    'Electrical And Computer Engineering 2015',
    'Electrical And Computer Engineering 2016',
  ],
  English: ['English 2015', 'English 2016'],
  'Environmental Science': ['Environmental Science 2015', 'Environmental Science 2016'],
  Forestry: ['Forestry 2015', 'Forestry 2016'],
  'Geography And Environmental': [
    'Geography And Environmental 2015',
    'Geography And Environmental 2016',
  ],
  History: ['History 2016'],
  'Information Science': ['Information Science 2015', 'Information Science 2016'],
  'Information Systems': ['Information Systems 2015', 'Information Systems 2016'],
  'Information Technology': [
    'Information Technology 2015 Model',
    'Information Technology 2015',
    'Information Technology 2016 Model',
    'Information Technology 2016',
  ],
  Journalism: ['Journalism 2015', 'Journalism 2016'],
  Law: ['Law 2015', 'Law 2016'],
  'Life Long Learning And Community Development': [
    'Life Long Learning And Community Development 2015',
  ],
  Management: ['Management 2015', 'Management 2016'],
  'Manufacturing Engineering': [
    'Manufacturing Engineering 2015',
    'Manufacturing Engineering 2016',
    'Manufacturing Engineering 2017',
  ],
  'Marketing Management': ['Marketing Management 2015', 'Marketing Management 2016'],
  Mathematics: ['Mathematics 2015', 'Mathematics 2016'],
  'Mechanical Engineering': ['Mechanical Engineering 2015', 'Mechanical Engineering 2016'],
  'Natural Resource Management': [
    'Natural Resource Management 2015',
    'Natural Resource Management 2016',
  ],
  Nursing: ['Nursing 2015 Model', 'Nursing 2016 Model', 'Nursing 2016'],
  Pharmacy: ['Pharmacy 2015', 'Pharmacy 2016'],
  Physics: ['Physics 2015', 'Physics 2016'],
  'Plant Science': ['Plant Science 2015', 'Plant Science 2016'],
  Psychology: ['Psychology 2015', 'Psychology 2016'],
  'Public Health Officer': ['Public Health Officer 2015', 'Public Health Officer 2016'],
  Sociology: ['Sociology 2015', 'Sociology 2016'],
  'Software Engineering': [
    'Software Engineering 2015 Model',
    'Software Engineering 2015',
    'Software Engineering 2016 Model',
  ],
  'Sport Science': ['Sport Science 2015', 'Sport Science 2016'],
  Statistics: ['Statistics 2015', 'Statistics 2016'],
  'Tourism And Hotel Management': [
    'Tourism And Hotel Management 2015',
    'Tourism And Hotel Management 2016',
  ],
  'Veterinary Medicine': ['Veterinary Medicine 2015', 'Veterinary Medicine 2016'],
  'Water Resource And Irrigation Engineering': [
    'Water Resource And Irrigation Engineering 2015',
  ],
};

export function getDepartmentFromSource(source: string): string {
  for (const [dept, sources] of Object.entries(DEPARTMENT_SOURCES)) {
    if (sources.includes(source)) return dept;
  }
  return 'Other';
}
