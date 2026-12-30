// The six habits behind the 36 test explanations, and what each explanation is.
export const HABITS = {
  side: 'Say the likely side first',
  often: 'Say how often, not how much',
  doubt: 'Leave room for surprise',
  words: 'Use words from her day',
  place: 'Say which place and which time',
  signs: 'Keep early showers apart'
};
/** In the order the Tests page lists them: the habit each one teaches, a short name, and what the advisor does in it. */
export const TESTS = {
  'simple-confusing-1': ['side', 'The report, word for word', 'The advisor just reads the forecast aloud and explains nothing.'],
  'simple-clear-1': ['often', 'Ten seasons', 'The advisor counts seasons instead of using a percentage.'],
  'simple-confusing-2': ['often', 'Chance becomes amount', 'The advisor turns a 30% chance into 30% more rain.'],
  'simple-clear-2': ['side', 'Main message first', 'The advisor says the likely side first, then the smaller chance.'],
  'simple-confusing-3': ['side', 'Only half the story', 'The advisor mentions more rain but not that the chance is small.'],
  'simple-clear-3': ['doubt', 'No numbers at all', 'The advisor uses a bet to show both the direction and the doubt.'],
  'simple-confusing-4': ['words', 'Expert words', 'The advisor uses technical words that a farmer has no reason to know.'],
  'simple-clear-4': ['often', 'A bag of stones', 'The advisor turns the chance into something you can picture.'],
  'simple-confusing-5': ['doubt', 'A promise', 'The advisor makes a likely result sound certain.'],
  'simple-clear-5': ['side', 'Both percentages', 'The advisor gives both sides and then says what they mean.'],
  'simple-confusing-6': ['side', 'A coin flip', 'The advisor is so careful that the likely side disappears.'],
  'simple-clear-6': ['side', 'Short and complete', 'The advisor gives the direction and the doubt in two short sentences.'],
  'real-confusing-1': ['words', 'Wording from a real study', 'The advisor uses wording that misled many farmers in a published study.'],
  'real-clear-1': ['doubt', 'One short line', 'The advisor fits the direction and the doubt into one sentence.'],
  'real-confusing-2': ['often', 'Chance becomes land', 'The advisor thinks 30% means a share of the farms.'],
  'real-clear-2': ['often', 'Fixing the 30% mix-up', 'The advisor corrects a common mistake before it happens.'],
  'real-confusing-3': ['side', 'Hiding behind “normal”', 'The advisor softens the forecast until it sounds like nothing will change.'],
  'real-clear-3': ['words', 'Seasons she remembers', "The advisor explains the chance through Grace's own past seasons."],
  'real-confusing-4': ['place', 'Too many limits', 'The advisor talks so much about local differences that no message is left.'],
  'real-clear-4': ['place', 'Honest about place', 'The advisor admits the local limits and still gives the message.'],
  'real-confusing-5': ['doubt', '“It is settled”', 'The advisor drops the chance and presents the forecast as fact.'],
  'real-clear-5': ['side', 'Linked to a job', 'The advisor connects the forecast to something Grace can do.'],
  'real-confusing-6': ['side', 'Good news first', 'The advisor starts with hope, so the less likely side sounds like the forecast.'],
  'real-clear-6': ['words', 'Inside small talk', 'The advisor puts the message in the middle of a friendly chat.'],
  'field-confusing-1': ['place', 'Country, not district', 'The advisor uses national news in place of the local forecast.'],
  'field-clear-1': ['place', 'Radio against district', 'The advisor separates the national news from the local forecast.'],
  'field-confusing-2': ['doubt', 'Plant early', 'The advisor passes on a hopeful message that the forecast does not support.'],
  'field-clear-2': ['signs', 'Ignore early showers', 'The advisor explains that rain this week does not show how the season will go.'],
  'field-confusing-3': ['signs', 'Fooled by early rain', 'The advisor lets two rainy days cancel the forecast.'],
  'field-clear-3': ['doubt', 'Not a promise', 'The advisor says plainly that a forecast can be wrong.'],
  'field-confusing-4': ['place', 'Which period?', 'The advisor does not know if it covers the month or the season.'],
  'field-clear-4': ['place', 'Season, not week', 'The advisor makes clear which period the forecast covers.'],
  'field-confusing-5': ['place', 'Which place?', 'The advisor could not find the right place on the map.'],
  'field-clear-5': ['place', 'Our own area', 'The advisor makes clear which place the forecast covers.'],
  'field-confusing-6': ['words', 'Dashboard language', 'The advisor repeats the words on the screen without explaining them.'],
  'field-clear-6': ['doubt', 'Two small words', 'Only “most likely” tells Grace that it is not certain.']
};
export const habitOf = (id) => TESTS[id][0];
/** Mix clear and confusing ones in a fixed order, so the answer can't be guessed from the position. */
export const inOrder = (cases) => cases.map((c, i) => [(i * 23 + 7) % 37, c]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
