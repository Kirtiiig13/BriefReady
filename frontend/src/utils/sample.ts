// These fixtures are never derived from user text or sent to the API.
export const sample =
  'I need a modern e-commerce website quickly with product pages, payment options and an admin panel. Make it simple and user-friendly.'
export const categories = ['Confirmed', 'Unclear', 'Missing'] as const
export const observations = [
  {
    label: 'Product pages',
    quote: 'product pages',
    group: 0,
    note: 'The client explicitly asks for product pages.',
  },
  {
    label: 'Payment options',
    quote: 'payment options',
    group: 0,
    note: 'Payments are in scope. The provider is still open.',
  },
  {
    label: 'Admin panel',
    quote: 'an admin panel',
    group: 0,
    note: 'A panel is requested. Its tools still need agreement.',
  },
  { label: 'Launch window', quote: 'quickly', group: 1, note: 'What date is the store needed by?' },
  {
    label: 'Visual direction',
    quote: 'modern',
    group: 1,
    note: 'Which stores show the look you have in mind?',
  },
  {
    label: 'Budget',
    quote: '',
    group: 2,
    note: 'No budget is stated. Ask for a range before estimating.',
  },
  {
    label: 'Delivery zones',
    quote: '',
    group: 2,
    note: 'Shipping is unspecified. Ask whether products need delivery.',
  },
]
export const questions = [
  'When must the store go live, and what budget is available?',
  'Which payment methods and delivery zones are required?',
  'Who will use the admin panel, and what can each role do?',
  'Which existing stores match the look you want?',
]
