// The six habits behind all 36 test explanations, and which habit each one teaches.
export const HABITS = {
  side: ['Say the likely side first', 'Start with the kind of season that is most likely. People remember what they hear first.'],
  often: ['Say how often, not how much', 'A percent chance counts seasons. It is not an amount of rain, and not a share of the farms.'],
  doubt: ['Leave room for surprise', 'Likely is not a promise. Say that it could still turn out differently.'],
  words: ['Use words from her day', 'Swap “median” or “probability” for “a usual season” and “3 times out of 10”.'],
  place: ['Say which place and which time', 'Is it for our area or the whole country? The whole season or this month? Check before you share.'],
  signs: ['Keep early showers apart', 'Rain this week does not tell you how the whole season will be.']
};
export const TEACHES = {
  'simple-clear-1': 'often', 'simple-clear-2': 'side', 'simple-clear-3': 'doubt', 'simple-clear-4': 'often', 'simple-clear-5': 'side', 'simple-clear-6': 'side',
  'simple-confusing-1': 'side', 'simple-confusing-2': 'often', 'simple-confusing-3': 'side', 'simple-confusing-4': 'words', 'simple-confusing-5': 'doubt', 'simple-confusing-6': 'side',
  'real-clear-1': 'doubt', 'real-clear-2': 'often', 'real-clear-3': 'words', 'real-clear-4': 'place', 'real-clear-5': 'side', 'real-clear-6': 'words',
  'real-confusing-1': 'words', 'real-confusing-2': 'often', 'real-confusing-3': 'side', 'real-confusing-4': 'place', 'real-confusing-5': 'doubt', 'real-confusing-6': 'side',
  'field-clear-1': 'place', 'field-clear-2': 'signs', 'field-clear-3': 'doubt', 'field-clear-4': 'place', 'field-clear-5': 'place', 'field-clear-6': 'doubt',
  'field-confusing-1': 'place', 'field-confusing-2': 'doubt', 'field-confusing-3': 'signs', 'field-confusing-4': 'place', 'field-confusing-5': 'place', 'field-confusing-6': 'words'
};
/** Mix clear and confusing ones in a fixed order, so the answer can't be guessed from the position. */
export const inOrder = (cases) => cases.map((c, i) => [(i * 23 + 7) % 37, c]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
